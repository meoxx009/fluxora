"""Unit tests for Opportunity Radar (synthetic fixtures in tests only)."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import sys

from fastapi.testclient import TestClient
import httpx
import jwt

API_ROOT = Path(__file__).resolve().parents[1]
if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))

from core.config import Settings  # noqa: E402
from core.rate_limit import SlidingWindowRateLimiter  # noqa: E402
from main import create_app  # noqa: E402
from routers import radar as radar_router_mod  # noqa: E402
from scripts.validate_niches import NicheEntry, load_and_validate_niches  # noqa: E402
from services.radar_providers import (  # noqa: E402
    TrendsFetchResult,
    TrendsSeriesData,
    build_trends_cache_key,
    compute_trends_signal_score,
    fetch_serpapi_trends_shared_scale,
    parse_serpapi_trends_response,
)
from services.radar_scoring import (  # noqa: E402
    SupplierSummary,
    compute_budget_fit,
    compute_supplier_availability,
    evaluate_category_radar,
)


def _sample_niche(
    slug: str,
    kw: str,
    supplier_keywords: list[str] | None = None,
    min_b: int = 80000,
    rec_b: int = 180000,
) -> NicheEntry:
    return NicheEntry(
        slug=slug,
        category="cosmetics",
        title=slug.replace("-", " ").title(),
        trends_keyword=kw,
        supplier_keywords=supplier_keywords or ["glass bottle"],
        min_viable_budget_inr=min_b,
        recommended_budget_inr=rec_b,
        rationale="Synthetic unit-test niche.",
        risks=["Synthetic risk"],
        validation_steps=["Step 1", "Step 2", "Step 3"],
    )


def test_niches_validator_accepts_empty_and_rejects_bad_entries(tmp_path: Path) -> None:
    repo_root = Path(__file__).resolve().parents[3]
    real_niches = repo_root / "apps" / "api" / "data" / "niches.json"
    real_report = load_and_validate_niches(real_niches)
    assert real_report.valid
    assert len(real_report.niches) == 0

    # > 5 niches in one category rejected
    too_many = {
        "niches": [
            {
                "slug": f"niche-{i}",
                "category": "cosmetics",
                "title": f"Niche {i}",
                "trends_keyword": f"kw {i}",
                "supplier_keywords": ["bottle"],
                "min_viable_budget_inr": 50000,
                "recommended_budget_inr": 100000,
                "rationale": "Test rationale",
                "risks": ["Risk 1"],
                "validation_steps": ["Step 1", "Step 2", "Step 3"],
            }
            for i in range(6)
        ]
    }
    p_many = tmp_path / "many.json"
    p_many.write_text(json.dumps(too_many), encoding="utf-8")
    r_many = load_and_validate_niches(p_many)
    assert not r_many.valid
    assert any("max 5" in err for err in r_many.errors)

    # Bad validation_steps length & recommended < min rejected
    bad = {
        "niches": [
            {
                "slug": "bad-one",
                "category": "food",
                "title": "Bad One",
                "trends_keyword": "bad",
                "supplier_keywords": ["spice"],
                "min_viable_budget_inr": 100000,
                "recommended_budget_inr": 50000,
                "rationale": "Test rationale",
                "risks": ["Risk 1"],
                "validation_steps": ["Only two", "Steps"],
            }
        ]
    }
    p_bad = tmp_path / "bad.json"
    p_bad.write_text(json.dumps(bad), encoding="utf-8")
    assert not load_and_validate_niches(p_bad).valid


def test_trends_cache_key_independent_of_order_and_single_request_shared_scale() -> None:
    k1 = build_trends_cache_key(["attar", "Perfume", "  edp "])
    k2 = build_trends_cache_key(["EDP", "perfume", "attar"])
    assert k1 == k2

    captured_params: list[dict[str, str]] = []
    mock_payload = {
        "interest_over_time": {
            "timeline_data": [
                {
                    "date": f"Week {i}",
                    "values": [
                        {"query": "perfume", "extracted_value": 60 + (i % 20)},
                        {"query": "attar", "extracted_value": 30 + (i % 15)},
                    ],
                }
                for i in range(24)
            ]
        }
    }

    def handler(request: httpx.Request) -> httpx.Response:
        captured_params.append(dict(request.url.params))
        return httpx.Response(200, json=mock_payload)

    now = datetime(2026, 12, 24, 12, 0, tzinfo=timezone.utc)
    res, cache_payload = fetch_serpapi_trends_shared_scale(
        ["perfume", "attar"],
        api_key="test-key-never-real",
        transport=httpx.MockTransport(handler),
        now=now,
    )
    # Exactly ONE SerpApi call comparing both keywords together!
    assert len(captured_params) == 1
    assert captured_params[0]["engine"] == "google_trends"
    assert captured_params[0]["q"] == "perfume,attar"
    assert captured_params[0]["geo"] == "IN"
    assert res.status == "live"
    assert res.stale is False
    assert res.fetched_at == now.replace(microsecond=0).isoformat()
    assert "perfume" in res.by_keyword and "attar" in res.by_keyword
    assert cache_payload is not None

    # Fresh cache hit (< 7 days) makes ZERO HTTP requests
    def fail_if_called(_req: httpx.Request) -> httpx.Response:
        raise AssertionError("Should not call SerpApi when cache is fresh!")

    cached_res, new_cache = fetch_serpapi_trends_shared_scale(
        ["perfume", "attar"],
        api_key="test-key-never-real",
        cached_value=cache_payload,
        transport=httpx.MockTransport(fail_if_called),
        now=now + timedelta(days=3),
    )
    assert cached_res.status == "cached"
    assert cached_res.stale is False
    assert new_cache is None

    # Expired cache + 429 quota error -> stale cached data preserved with date
    def quota_handler(_req: httpx.Request) -> httpx.Response:
        return httpx.Response(429, json={"error": "rate limit"})

    stale_res, _ = fetch_serpapi_trends_shared_scale(
        ["perfume", "attar"],
        api_key="test-key-never-real",
        cached_value=cache_payload,
        transport=httpx.MockTransport(quota_handler),
        now=now + timedelta(days=10),
    )
    assert stale_res.status == "cached"
    assert stale_res.stale is True
    assert stale_res.fetched_at == cache_payload["fetched_at"]

    # Missing key + no cache -> unavailable
    unavail, _ = fetch_serpapi_trends_shared_scale(["perfume"], api_key=None)
    assert unavail.status == "unavailable"
    assert unavail.by_keyword == {}

    # Guest /demo allow_live_fetch=False NEVER calls HTTP even when cache empty and key provided
    demo_res, _ = fetch_serpapi_trends_shared_scale(
        ["perfume"],
        api_key="should-not-be-used",
        allow_live_fetch=False,
        transport=httpx.MockTransport(fail_if_called),
    )
    assert demo_res.status == "unavailable"
    assert parse_serpapi_trends_response({}, ["perfume"]) == {}
    assert compute_trends_signal_score([50] * 24) == 50


def test_supplier_availability_matches_product_keywords_not_category_alone() -> None:
    # Empty suppliers table -> unavailable (NOT 0)
    status_empty, score_empty, _, _ = compute_supplier_availability(["glass bottle"], [], "Jaipur")
    assert status_empty == "unavailable"
    assert score_empty is None

    suppliers = [
        SupplierSummary(id="1", category="cosmetics", state="Rajasthan", product="Amber glass bottles"),
        SupplierSummary(id="2", category="cosmetics", state="Maharashtra", product="Lipstick tubes"),
    ]
    # Category matches 2 suppliers, BUT keyword "glass bottle" matches ONLY 1!
    status_hit, score_hit, _, count_hit = compute_supplier_availability(
        ["glass bottle"], suppliers, "Jaipur, Rajasthan"
    )
    assert status_hit == "assumption"
    assert count_hit == 1
    assert score_hit == 26  # 1/5 * 80 (=16) + 1/2 * 20 (=10)
    assert compute_budget_fit(100000, 80000, 180000)[1] == 66


def test_supplier_availability_exact_score() -> None:
    suppliers = [
        SupplierSummary(id="1", category="cosmetics", state="Rajasthan", product="Amber glass bottle"),
    ]
    _, score, _, count = compute_supplier_availability(
        ["glass bottle"], suppliers, "Jaipur, Rajasthan"
    )
    assert count == 1
    assert score == 26  # 16 (1/5*80) + 10 (1/2*20)


def test_fair_ranking_excludes_signals_missing_on_any_niche_and_threshold() -> None:
    n1 = _sample_niche("perfume-a", "perfume", supplier_keywords=["glass bottle"])
    n2 = _sample_niche("attar-b", "attar", supplier_keywords=[])
    # Wait: supplier_keywords must be non-empty on NicheEntry; simulate partial via Trends returning only 1 keyword!
    n2 = _sample_niche("attar-b", "attar", supplier_keywords=["glass bottle"])

    # Only "perfume" has search_interest -> search_interest is NOT available for ALL niches!
    partial_trends = TrendsFetchResult(
        status="live",
        fetched_at="2026-12-24T10:00:00+00:00",
        stale=False,
        by_keyword={"perfume": TrendsSeriesData(keyword="perfume", points=[80] * 24, score=78)},
        note="Live test",
    )
    # With suppliers empty, only budget_fit (20%) is common -> BELOW 40% threshold!
    resp_below = evaluate_category_radar(
        category="cosmetics",
        niches=[n1, n2],
        budget_inr=150000,
        city="Jaipur, Rajasthan",
        trends_result=partial_trends,
        suppliers=[],
    )
    assert resp_below.score_available is False
    assert resp_below.ranking_signals == ["budget_fit"]
    assert resp_below.ranking_weight_coverage_pct == 20
    # search_interest IS still shown on n1, marked excluded from ranking!
    n1_res = next(n for n in resp_below.niches if n.slug == "perfume-a")
    si_sig = next(s for s in n1_res.signals if s.key == "search_interest")
    assert si_sig.status == "live"
    assert si_sig.score == 78
    assert si_sig.included_in_ranking is False
    assert "excluded from ranking" in si_sig.note
    assert n1_res.opportunity_score is None
    assert n1_res.confidence == "none"

    # Now both niches have Trends (25%) + budget_fit (20%) = 45% >= 40% -> score shown, MEDIUM confidence
    full_trends = TrendsFetchResult(
        status="live",
        fetched_at="2026-12-24T10:00:00+00:00",
        stale=False,
        by_keyword={
            "perfume": TrendsSeriesData(keyword="perfume", points=[80] * 24, score=80),
            "attar": TrendsSeriesData(keyword="attar", points=[50] * 24, score=50),
        },
        note="Live test",
    )
    resp_ok = evaluate_category_radar(
        category="cosmetics",
        niches=[n1, n2],
        budget_inr=180000,
        city="Jaipur, Rajasthan",
        trends_result=full_trends,
        suppliers=[],
    )
    assert resp_ok.score_available is True
    assert resp_ok.ranking_signals == ["search_interest", "budget_fit"]
    assert resp_ok.ranking_weight_coverage_pct == 45
    assert resp_ok.niches[0].slug == "perfume-a"
    assert resp_ok.niches[0].rank == 1
    assert resp_ok.niches[0].confidence == "medium"
    assert resp_ok.niches[1].slug == "attar-b"
    assert resp_ok.niches[1].rank == 2


def test_rate_limiter_enforces_6_per_min() -> None:
    limiter = SlidingWindowRateLimiter(max_requests=6, window_seconds=60.0)
    for _ in range(6):
        allowed, _ = limiter.allow("user-1", now=100.0)
        assert allowed
    allowed, retry = limiter.allow("user-1", now=105.0)
    assert not allowed
    assert retry >= 1
    allowed_later, _ = limiter.allow("user-1", now=161.0)
    assert allowed_later


def test_radar_router_requires_auth_and_demo_cached_is_safe() -> None:
    secret = "unit-test-jwt-secret-0123456789abcdef"
    settings = Settings(
        _env_file=None,
        env="test",
        supabase_url="https://example.supabase.co",
        supabase_service_role_key="sb_secret_unit_test",
        supabase_jwt_secret=secret,
    )
    radar_router_mod._radar_rate_limiter.reset()
    app = create_app(settings=settings, enforce_config=False)

    with TestClient(app) as client:
        # Unauthenticated POST /api/v1/radar -> 401
        r_unauth = client.post("/api/v1/radar", json={"idea_id": "idea-1"})
        assert r_unauth.status_code == 401

        # Public cache-only GET /api/v1/radar/cached -> 200 honest empty state (no SerpApi call)
        r_demo = client.get("/api/v1/radar/cached?category=cosmetics")
        assert r_demo.status_code == 200
        body = r_demo.json()
        assert body["category"] == "cosmetics"
        assert body["niches"] == []
        assert body["empty_reason"] is not None

        # Valid JWT hits ownership check; monkeypatch httpx.Client to simulate not-owner (empty ideas list)
        token = jwt.encode(
            {
                "sub": "user-b",
                "aud": "authenticated",
                "exp": datetime.now(tz=timezone.utc) + timedelta(minutes=10),
            },
            secret,
            algorithm="HS256",
        )
        orig_client = radar_router_mod.httpx.Client

        def fake_client(*_args, **_kwargs):
            return orig_client(
                transport=httpx.MockTransport(lambda _req: httpx.Response(200, json=[]))
            )

        radar_router_mod.httpx.Client = fake_client  # type: ignore[misc]
        try:
            r_other = client.post(
                "/api/v1/radar",
                headers={"Authorization": f"Bearer {token}"},
                json={"idea_id": "idea-owned-by-a"},
            )
            assert r_other.status_code == 404
        finally:
            radar_router_mod.httpx.Client = orig_client  # type: ignore[misc]
