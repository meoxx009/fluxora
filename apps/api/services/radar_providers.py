"""External & stubbed signal providers for Opportunity Radar.

- Search interest: SerpApi Google Trends ONLY (key SERPAPI_KEY, API-only).
  Zero direct or undocumented Google Trends endpoints.
  One shared-scale request per category (max 5 keywords), cached for 7 days in public.cache.
- Competition gap: unavailable stub behind a clean interface (no Places/OSM calls).
- Price headroom & Social buzz: unavailable stubs (no scraping, no AI invention).
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
import hashlib
import json
from typing import Any, Protocol

import httpx

SERPAPI_SEARCH_URL = "https://serpapi.com/search"
TRENDS_CACHE_TTL_DAYS = 7
MAX_TRENDS_KEYWORDS = 5


@dataclass(frozen=True)
class TrendsSeriesData:
    keyword: str
    points: list[int]
    score: int


@dataclass(frozen=True)
class TrendsFetchResult:
    status: str  # "live" | "cached" | "unavailable"
    fetched_at: str | None
    stale: bool
    by_keyword: dict[str, TrendsSeriesData]
    note: str


class CompetitionGapProvider(Protocol):
    """Drop-in interface so Google Places or another compliant source can be added later."""

    def get_score(self, niche_title: str, city: str) -> tuple[str, int | None, str]:
        ...


class UnavailableCompetitionGapProvider:
    """Approved PROMPT 8B stub: no Places or OSM calls."""

    def get_score(self, _niche_title: str, _city: str) -> tuple[str, int | None, str]:
        return (
            "unavailable",
            None,
            "Competition gap disabled for now (no compliant live source configured).",
        )


def build_trends_cache_key(keywords: list[str], *, geo: str = "IN", date_range: str = "today 12-m") -> str:
    """Stable cache key derived from sorted, normalized keyword set."""
    normalized = sorted({k.strip().lower() for k in keywords if k.strip()})
    payload = json.dumps({"geo": geo, "date": date_range, "keywords": normalized}, separators=(",", ":"))
    digest = hashlib.sha256(payload.encode("utf-8")).hexdigest()[:32]
    return f"radar:trends:v1:{digest}"


def compute_trends_signal_score(points: list[int]) -> int:
    """Convert a 0-100 weekly relative-interest series into a 0-100 signal score.

    Formula (approved in 8A):
      - level = mean of last 12 points
      - prev  = mean of prior 12 points (falls back to earlier mean if shorter)
      - slope = clamp(((level - prev) / max(prev, 10)) * 50 + 50, 0, 100)
      - score = round(0.6 * level + 0.4 * slope)
    """
    if not points:
        return 0
    recent = points[-12:]
    prior = points[-24:-12] if len(points) > 12 else points[: max(1, len(points) // 2)]
    level = sum(recent) / len(recent)
    prev = sum(prior) / len(prior) if prior else level
    slope = max(0.0, min(100.0, ((level - prev) / max(prev, 10.0)) * 50.0 + 50.0))
    return int(round(max(0.0, min(100.0, 0.6 * level + 0.4 * slope))))


def parse_serpapi_trends_response(
    data: dict[str, Any],
    keywords: list[str],
) -> dict[str, TrendsSeriesData]:
    """Parse SerpApi engine=google_trends TIMESERIES JSON response (shared scale)."""
    timeline = data.get("interest_over_time", {}).get("timeline_data", [])
    if not isinstance(timeline, list) or not timeline:
        return {}

    series_by_kw: dict[str, list[int]] = {kw.strip().lower(): [] for kw in keywords if kw.strip()}

    for entry in timeline:
        values = entry.get("values", [])
        if not isinstance(values, list):
            continue
        for item in values:
            query = str(item.get("query", "")).strip().lower()
            if query not in series_by_kw:
                continue
            raw_val = item.get("extracted_value")
            if raw_val is None:
                raw_text = str(item.get("value", "")).strip()
                if raw_text.startswith("<"):
                    raw_val = 0
                else:
                    try:
                        raw_val = int(raw_text)
                    except ValueError:
                        continue
            try:
                series_by_kw[query].append(int(raw_val))
            except (TypeError, ValueError):
                continue

    result: dict[str, TrendsSeriesData] = {}
    for kw_norm, pts in series_by_kw.items():
        if pts:
            result[kw_norm] = TrendsSeriesData(
                keyword=kw_norm,
                points=pts,
                score=compute_trends_signal_score(pts),
            )
    return result


def _parse_iso_utc(raw: str | None) -> datetime | None:
    if not raw:
        return None
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError:
        return None


def _is_cache_fresh(fetched_at_iso: str | None, now: datetime) -> bool:
    dt = _parse_iso_utc(fetched_at_iso)
    if dt is None:
        return False
    return (now - dt) < timedelta(days=TRENDS_CACHE_TTL_DAYS)


def _deserialize_cache_value(value: dict[str, Any]) -> tuple[str | None, dict[str, TrendsSeriesData]]:
    fetched_at = value.get("fetched_at")
    raw_by_kw = value.get("by_keyword", {})
    parsed: dict[str, TrendsSeriesData] = {}
    if isinstance(raw_by_kw, dict):
        for kw, item in raw_by_kw.items():
            if not isinstance(item, dict):
                continue
            pts = item.get("points", [])
            if isinstance(pts, list) and pts:
                int_pts = [int(p) for p in pts]
                parsed[kw.strip().lower()] = TrendsSeriesData(
                    keyword=kw.strip().lower(),
                    points=int_pts,
                    score=int(item.get("score", compute_trends_signal_score(int_pts))),
                )
    return (str(fetched_at) if fetched_at else None), parsed


def fetch_serpapi_trends_shared_scale(
    keywords: list[str],
    *,
    api_key: str | None,
    cached_value: dict[str, Any] | None = None,
    allow_live_fetch: bool = True,
    timeout_seconds: float = 10.0,
    transport: httpx.BaseTransport | None = None,
    now: datetime | None = None,
) -> tuple[TrendsFetchResult, dict[str, Any] | None]:
    """Fetch shared-scale Trends for one category's keywords (max 5) in ONE SerpApi call.

    Returns (TrendsFetchResult, new_cache_payload_to_persist_or_None).
    """
    current_time = now or datetime.now(tz=timezone.utc)
    unique_keywords = list(dict.fromkeys(k.strip() for k in keywords if k.strip()))
    if not unique_keywords:
        return (
            TrendsFetchResult(
                status="unavailable",
                fetched_at=None,
                stale=False,
                by_keyword={},
                note="No niche keywords available for Trends lookup.",
            ),
            None,
        )

    if len(unique_keywords) > MAX_TRENDS_KEYWORDS:
        raise ValueError(f"At most {MAX_TRENDS_KEYWORDS} keywords may be compared in one Trends request.")

    # 1. Serve fresh (< 7 days) cached response if available.
    cached_fetched_at: str | None = None
    cached_by_kw: dict[str, TrendsSeriesData] = {}
    if cached_value:
        cached_fetched_at, cached_by_kw = _deserialize_cache_value(cached_value)
        if cached_by_kw and _is_cache_fresh(cached_fetched_at, current_time):
            return (
                TrendsFetchResult(
                    status="cached",
                    fetched_at=cached_fetched_at,
                    stale=False,
                    by_keyword=cached_by_kw,
                    note="Cached shared-scale relative interest (<= 7 days old).",
                ),
                None,
            )

    def _stale_fallback_or_unavailable(reason: str) -> tuple[TrendsFetchResult, dict[str, Any] | None]:
        if cached_by_kw and cached_fetched_at:
            return (
                TrendsFetchResult(
                    status="cached",
                    fetched_at=cached_fetched_at,
                    stale=True,
                    by_keyword=cached_by_kw,
                    note=f"{reason} Showing older cached data from {cached_fetched_at[:10]}.",
                ),
                None,
            )
        return (
            TrendsFetchResult(
                status="unavailable",
                fetched_at=None,
                stale=False,
                by_keyword={},
                note=reason,
            ),
            None,
        )

    # 2. Guest /demo mode must NEVER trigger a paid/quota call.
    if not allow_live_fetch:
        return _stale_fallback_or_unavailable(
            "Guest demo never calls paid APIs. No cached Trends data yet."
        )

    # 3. Missing API key -> dated cache or unavailable.
    cleaned_key = (api_key or "").strip()
    if not cleaned_key:
        return _stale_fallback_or_unavailable("SERPAPI_KEY is not configured on the API server.")

    # 4. Single SerpApi request comparing all keywords together on one shared scale.
    query = ",".join(unique_keywords)
    try:
        with httpx.Client(timeout=timeout_seconds, transport=transport) as client:
            resp = client.get(
                SERPAPI_SEARCH_URL,
                params={
                    "engine": "google_trends",
                    "q": query,
                    "geo": "IN",
                    "date": "today 12-m",
                    "data_type": "TIMESERIES",
                    "api_key": cleaned_key,
                },
            )
    except httpx.TimeoutException:
        return _stale_fallback_or_unavailable("SerpApi request timed out.")
    except httpx.HTTPError:
        return _stale_fallback_or_unavailable("SerpApi request failed due to a network error.")

    if resp.status_code == 429:
        return _stale_fallback_or_unavailable("SerpApi quota or rate limit reached (HTTP 429).")
    if resp.status_code != 200:
        return _stale_fallback_or_unavailable(f"SerpApi returned HTTP {resp.status_code}.")

    try:
        payload = resp.json()
    except ValueError:
        return _stale_fallback_or_unavailable("SerpApi returned invalid JSON.")

    if isinstance(payload, dict) and payload.get("error"):
        return _stale_fallback_or_unavailable("SerpApi returned an API error (check quota/key).")

    parsed = parse_serpapi_trends_response(payload, unique_keywords)
    if not parsed:
        return _stale_fallback_or_unavailable("SerpApi returned no timeline series for these keywords.")

    fetched_iso = current_time.replace(microsecond=0).isoformat()
    cache_payload = {
        "fetched_at": fetched_iso,
        "geo": "IN",
        "date": "today 12-m",
        "keywords": unique_keywords,
        "by_keyword": {
            kw: {"keyword": item.keyword, "points": item.points, "score": item.score}
            for kw, item in parsed.items()
        },
    }
    return (
        TrendsFetchResult(
            status="live",
            fetched_at=fetched_iso,
            stale=False,
            by_keyword=parsed,
            note="Live shared-scale relative interest from SerpApi Google Trends (not exact demand).",
        ),
        cache_payload,
    )
