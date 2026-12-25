"""Opportunity Radar router (/api/v1/radar)."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
import httpx

from core.auth import AuthenticatedUser, get_current_user
from core.business_foundation import BusinessCategoryId, MpCityId, get_category, get_city
from core.cache import BoundedTTLCache
from core.config import Settings
from core.http_client import get_shared_http_client
from core.rate_limit import SlidingWindowRateLimiter
from pydantic import BaseModel, Field
from schemas.radar import RadarCategory, RadarRunRequest, RadarRunResponse
from scripts.validate_niches import load_and_validate_niches
from services.radar_intelligence import MarketIntelligenceResponse, evaluate_market_intelligence
from services.radar_providers import (
    TRENDS_CACHE_TTL_DAYS,
    build_competition_cache_key,
    build_trends_cache_key,
    fetch_serpapi_competition_maps,
    fetch_serpapi_trends_shared_scale,
)
from services.radar_scoring import (
    SupplierSummary,
    evaluate_category_radar,
    infer_radar_category,
)

radar_router = APIRouter(prefix="/radar", tags=["radar"])
_radar_rate_limiter = SlidingWindowRateLimiter(max_requests=6, window_seconds=60.0)
_intelligence_cache: BoundedTTLCache[object] = BoundedTTLCache(
    max_entries=128,
    default_ttl_seconds=60.0,
)
NICHES_PATH = Path(__file__).resolve().parents[1] / "data" / "niches.json"


def _svc_headers(service_key: str, *, prefer: str | None = None) -> dict[str, str]:
    hdrs = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
        "Content-Type": "application/json",
    }
    if prefer:
        hdrs["Prefer"] = prefer
    return hdrs


def _require_supabase_service(settings: Settings) -> tuple[str, str]:
    url = (settings.supabase_url or "").strip().rstrip("/")
    svc = (
        settings.supabase_service_role_key.get_secret_value().strip()
        if settings.supabase_service_role_key
        else ""
    )
    if not url or not svc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase server configuration is missing.",
        )
    return url, svc


def _read_cache_entry(client: httpx.Client, base: str, svc: str, key: str) -> dict[str, Any] | None:
    resp = client.get(
        f"{base}/rest/v1/cache?key=eq.{key}&select=value",
        headers=_svc_headers(svc),
    )
    if resp.status_code != 200:
        return None
    rows = resp.json()
    if not rows:
        return None
    val = rows[0].get("value")
    return val if isinstance(val, dict) else None


def _write_cache_entry(
    client: httpx.Client, base: str, svc: str, key: str, value: dict[str, Any]
) -> None:
    expires_at = (datetime.now(tz=timezone.utc) + timedelta(days=TRENDS_CACHE_TTL_DAYS)).isoformat()
    client.post(
        f"{base}/rest/v1/cache?on_conflict=key",
        headers=_svc_headers(svc, prefer="resolution=merge-duplicates,return=minimal"),
        json={"key": key, "value": value, "expires_at": expires_at},
    )


def _load_suppliers(client: httpx.Client, base: str, svc: str) -> list[SupplierSummary]:
    resp = client.get(
        f"{base}/rest/v1/suppliers?select=id,category,state,product",
        headers=_svc_headers(svc),
    )
    if resp.status_code != 200:
        return []
    return [
        SupplierSummary(
            id=str(row["id"]),
            category=str(row["category"]),
            state=row.get("state"),
            product=row.get("product"),
        )
        for row in resp.json()
    ]


class IntelligenceRefreshRequest(BaseModel):
    category_id: BusinessCategoryId
    city_id: MpCityId
    budget_inr: int | None = Field(default=None, gt=0, le=100_000_000)


def _compute_intelligence_response(
    *,
    settings: Settings,
    category_id: BusinessCategoryId,
    city_id: MpCityId,
    budget_inr: int | None,
    allow_live_fetch: bool,
) -> MarketIntelligenceResponse:
    cat = get_category(category_id)
    city = get_city(city_id)
    keywords = list(cat.radar_keywords[:5]) if cat else []
    trends_cache_key = build_trends_cache_key(keywords)
    comp_cache_key = build_competition_cache_key(category_id, city_id)
    serpapi_key = (
        settings.serpapi_key.get_secret_value().strip()
        if (allow_live_fetch and settings.serpapi_key)
        else None
    )

    suppliers: list[SupplierSummary] = []
    supplier_cities: dict[str, str] = {}
    cached_trends: dict[str, Any] | None = None
    cached_comp: dict[str, Any] | None = None

    url = (settings.supabase_url or "").strip().rstrip("/")
    svc = (
        settings.supabase_service_role_key.get_secret_value().strip()
        if settings.supabase_service_role_key
        else ""
    )
    if url and svc:
        try:
            client = get_shared_http_client()
            sup_resp = client.get(
                f"{url}/rest/v1/suppliers?select=id,category,state,city,product",
                headers=_svc_headers(svc),
            )
            if sup_resp.status_code == 200:
                for row in sup_resp.json():
                    sid = str(row["id"])
                    suppliers.append(
                        SupplierSummary(
                            id=sid,
                            category=str(row["category"]),
                            state=row.get("state"),
                            product=row.get("product"),
                        )
                    )
                    supplier_cities[sid] = str(row.get("city") or "")
            if keywords:
                cached_trends = _read_cache_entry(client, url, svc, trends_cache_key)
            cached_comp = _read_cache_entry(client, url, svc, comp_cache_key)
        except httpx.HTTPError:
            pass

    trends_result, new_trends_cache = fetch_serpapi_trends_shared_scale(
        keywords,
        api_key=serpapi_key,
        cached_value=cached_trends,
        allow_live_fetch=allow_live_fetch,
    )
    comp_result, new_comp_cache = fetch_serpapi_competition_maps(
        category_id=category_id,
        category_name=cat.name if cat else category_id,
        city_id=city_id,
        city_name=city.name if city else city_id,
        state=city.state if city else "Madhya Pradesh",
        api_key=serpapi_key,
        cached_value=cached_comp,
        allow_live_fetch=allow_live_fetch,
    )
    if url and svc:
        try:
            client = get_shared_http_client()
            if new_trends_cache is not None and keywords:
                _write_cache_entry(client, url, svc, trends_cache_key, new_trends_cache)
            if new_comp_cache is not None:
                _write_cache_entry(client, url, svc, comp_cache_key, new_comp_cache)
        except httpx.HTTPError:
            pass

    return evaluate_market_intelligence(
        category_id=category_id,
        city_id=city_id,
        budget_inr=budget_inr,
        suppliers=suppliers,
        supplier_cities_by_id=supplier_cities,
        trends_result=trends_result,
        competition_result=comp_result,
    )


@radar_router.get("/intelligence", response_model=MarketIntelligenceResponse)
def get_market_intelligence(
    request: Request,
    response: Response,
    category_id: BusinessCategoryId = Query(...),
    city_id: MpCityId = Query(...),
    budget_inr: int | None = Query(default=None, gt=0, le=100_000_000),
) -> MarketIntelligenceResponse:
    """Category-aware & 5-city honest Market Intelligence (cached, zero paid quota burn)."""
    cache_key = f"intel:{category_id}:{city_id}:{budget_inr or 'none'}"
    cached = _intelligence_cache.get(cache_key)
    if isinstance(cached, MarketIntelligenceResponse):
        response.headers["X-Cache"] = "HIT"
        response.headers["Cache-Control"] = "public, max-age=60, stale-while-revalidate=120"
        return cached

    settings: Settings = request.app.state.settings
    payload = _compute_intelligence_response(
        settings=settings,
        category_id=category_id,
        city_id=city_id,
        budget_inr=budget_inr,
        allow_live_fetch=False,
    )
    _intelligence_cache.set(cache_key, payload)
    response.headers["X-Cache"] = "MISS"
    response.headers["Cache-Control"] = "public, max-age=60, stale-while-revalidate=120"
    return payload


@radar_router.post("/intelligence/refresh", response_model=MarketIntelligenceResponse)
def refresh_market_intelligence(
    body: IntelligenceRefreshRequest,
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),
) -> MarketIntelligenceResponse:
    """Authenticated live signal refresh (Google Trends + Google Maps, 7-day cached, 6/min)."""
    allowed, retry_after = _radar_rate_limiter.allow(user.id)
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Rate limit exceeded (6 requests/min). Retry after {retry_after}s.",
            headers={"Retry-After": str(retry_after)},
        )

    settings: Settings = request.app.state.settings
    payload = _compute_intelligence_response(
        settings=settings,
        category_id=body.category_id,
        city_id=body.city_id,
        budget_inr=body.budget_inr,
        allow_live_fetch=True,
    )
    _intelligence_cache.invalidate_prefix(f"intel:{body.category_id}:{body.city_id}:")
    _intelligence_cache.set(
        f"intel:{body.category_id}:{body.city_id}:{body.budget_inr or 'none'}", payload
    )
    return payload


@radar_router.get("/cached", response_model=RadarRunResponse)
def get_cached_demo_radar(
    request: Request,
    category: RadarCategory = Query(default="cosmetics"),
    budget_inr: int | None = Query(default=200000, gt=0),
    city: str | None = Query(default="Jaipur, Rajasthan"),
) -> RadarRunResponse:
    """Guest /demo read-only endpoint: NEVER calls SerpApi or consumes quota."""
    settings: Settings = request.app.state.settings
    niches_report = load_and_validate_niches(NICHES_PATH)
    category_niches = [n for n in niches_report.niches if n.category == category]
    keywords = [n.trends_keyword for n in category_niches]
    cache_key = build_trends_cache_key(keywords)

    cached_value: dict[str, Any] | None = None
    suppliers: list[SupplierSummary] = []

    url = (settings.supabase_url or "").strip().rstrip("/")
    svc = (
        settings.supabase_service_role_key.get_secret_value().strip()
        if settings.supabase_service_role_key
        else ""
    )
    if url and svc and keywords:
        try:
            with httpx.Client(timeout=8.0) as client:
                cached_value = _read_cache_entry(client, url, svc, cache_key)
                suppliers = _load_suppliers(client, url, svc)
        except httpx.HTTPError:
            cached_value = None

    trends_result, _ = fetch_serpapi_trends_shared_scale(
        keywords,
        api_key=None,
        cached_value=cached_value,
        allow_live_fetch=False,
    )
    return evaluate_category_radar(
        category=category,
        niches=category_niches,
        budget_inr=budget_inr,
        city=city,
        trends_result=trends_result,
        suppliers=suppliers,
    )


@radar_router.post("", response_model=RadarRunResponse)
def run_radar(
    body: RadarRunRequest,
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),
) -> RadarRunResponse:
    """Run Opportunity Radar for an idea owned by the verified caller and save to radar_results."""
    allowed, retry_after = _radar_rate_limiter.allow(user.id)
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Rate limit exceeded (6 requests/min). Retry after {retry_after}s.",
            headers={"Retry-After": str(retry_after)},
        )

    settings: Settings = request.app.state.settings
    base, svc = _require_supabase_service(settings)
    serpapi_key = settings.serpapi_key.get_secret_value() if settings.serpapi_key else None

    with httpx.Client(timeout=15.0) as client:
        # Strict ownership check: caller must own the idea.
        idea_resp = client.get(
            f"{base}/rest/v1/ideas?id=eq.{body.idea_id}&user_id=eq.{user.id}&select=id,business_type,city,budget_inr",
            headers=_svc_headers(svc),
        )
        if idea_resp.status_code != 200 or not idea_resp.json():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Idea not found.",
            )
        idea = idea_resp.json()[0]
        category: RadarCategory = body.category or infer_radar_category(idea.get("business_type"))
        budget_inr = int(idea["budget_inr"])
        city = str(idea.get("city") or "")

        niches_report = load_and_validate_niches(NICHES_PATH)
        category_niches = [n for n in niches_report.niches if n.category == category]
        keywords = [n.trends_keyword for n in category_niches]
        cache_key = build_trends_cache_key(keywords)

        cached_value = _read_cache_entry(client, base, svc, cache_key) if keywords else None
        suppliers = _load_suppliers(client, base, svc)

        trends_result, new_cache_payload = fetch_serpapi_trends_shared_scale(
            keywords,
            api_key=serpapi_key,
            cached_value=cached_value,
            allow_live_fetch=True,
        )
        if new_cache_payload is not None and keywords:
            _write_cache_entry(client, base, svc, cache_key, new_cache_payload)

        result = evaluate_category_radar(
            category=category,
            niches=category_niches,
            budget_inr=budget_inr,
            city=city,
            trends_result=trends_result,
            suppliers=suppliers,
        )

        save_resp = client.post(
            f"{base}/rest/v1/radar_results",
            headers=_svc_headers(svc, prefer="return=representation"),
            json={
                "idea_id": idea["id"],
                "user_id": user.id,
                "results": result.model_dump(),
            },
        )
        if save_resp.status_code in {200, 201} and save_resp.json():
            saved_row = save_resp.json()[0]
            result.id = str(saved_row["id"])
            result.idea_id = str(saved_row["idea_id"])
            result.created_at = saved_row.get("created_at")

        return result
