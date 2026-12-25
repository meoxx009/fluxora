"""V10 regression tests for SerpApi Google Maps competition provider & 15x5 intelligence."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient
import httpx

from core.config import Settings
from main import create_app
from services.radar_intelligence import evaluate_market_intelligence
from services.radar_providers import (
    TrendsFetchResult,
    TrendsSeriesData,
    build_competition_cache_key,
    compute_competition_gap_score,
    fetch_serpapi_competition_maps,
    parse_serpapi_maps_results,
)
from services.radar_scoring import SupplierSummary


def _settings() -> Settings:
    return Settings(
        _env_file=None,
        env="test",
        allowed_origins="https://fluxora-web-three.vercel.app",
        supabase_jwt_secret="unit-test-v10-secret-0123456789abcdef",
    )


def test_maps_deduplication_and_avg_rating() -> None:
    payload = {
        "local_results": [
            {"place_id": "p1", "title": "Cafe One", "address": "MP Nagar", "rating": 4.4},
            {"place_id": "p1", "title": "Cafe One Dup", "address": "MP Nagar", "rating": 4.4},
            {"title": "Cafe Two", "address": "Arera Colony", "rating": 4.0},
            {"title": "cafe two", "address": "arera colony", "rating": 4.0},
            {"title": "Cafe Three", "address": "New Market"},
        ]
    }
    count, avg_rating, names = parse_serpapi_maps_results(payload)
    assert count == 3
    assert avg_rating == 4.2
    assert names == ["Cafe One", "Cafe Two", "Cafe Three"]
    assert compute_competition_gap_score(3) == 80


def test_competition_provider_respects_cache_guest_mode_and_outage() -> None:
    now = datetime(2026, 12, 26, 1, 0, tzinfo=timezone.utc)
    # 1. Guest mode never calls live API
    res_guest, new_cache = fetch_serpapi_competition_maps(
        category_id="food_restaurants",
        category_name="Food & Restaurants",
        city_id="bhopal",
        city_name="Bhopal",
        state="Madhya Pradesh",
        api_key="should-not-be-used",
        allow_live_fetch=False,
        now=now,
    )
    assert res_guest.status == "unavailable"
    assert new_cache is None

    # 2. Fresh cache (<7d) returns cached without HTTP call
    fresh_cache = {
        "fetched_at": (now - timedelta(days=2)).isoformat(),
        "competitor_count": 8,
        "avg_rating": 4.3,
        "sample_names": ["Place A", "Place B"],
    }
    res_cached, new_cache2 = fetch_serpapi_competition_maps(
        category_id="food_restaurants",
        category_name="Food & Restaurants",
        city_id="bhopal",
        city_name="Bhopal",
        state="Madhya Pradesh",
        api_key="fake-key",
        cached_value=fresh_cache,
        allow_live_fetch=True,
        now=now,
    )
    assert res_cached.status == "cached"
    assert res_cached.competitor_count == 8
    assert res_cached.score == 54
    assert new_cache2 is None

    # 3. Live fetch succeeds and returns cache payload
    transport = httpx.MockTransport(
        lambda _req: httpx.Response(
            200,
            json={
                "local_results": [
                    {"place_id": "a1", "title": "Bhopal Spice", "address": "MP Nagar", "rating": 4.5},
                    {"place_id": "a2", "title": "Lake Cafe", "address": "VIP Road", "rating": 4.1},
                ]
            },
        )
    )
    res_live, cache_to_save = fetch_serpapi_competition_maps(
        category_id="food_restaurants",
        category_name="Food & Restaurants",
        city_id="bhopal",
        city_name="Bhopal",
        state="Madhya Pradesh",
        api_key="fake-key",
        allow_live_fetch=True,
        transport=transport,
        now=now,
    )
    assert res_live.status == "live"
    assert res_live.competitor_count == 2
    assert res_live.avg_rating == 4.3
    assert cache_to_save is not None
    assert build_competition_cache_key("food_restaurants", "bhopal").startswith("radar:competition:v1:")


def test_intelligence_publishes_score_only_when_evidence_meets_threshold() -> None:
    now = datetime(2026, 12, 26, 1, 0, tzinfo=timezone.utc)
    trends = TrendsFetchResult(
        status="cached",
        fetched_at=now.isoformat(),
        stale=False,
        by_keyword={"restaurant": TrendsSeriesData(keyword="restaurant", points=[60, 70], score=68)},
        note="Cached Trends",
    )
    comp, _ = fetch_serpapi_competition_maps(
        category_id="food_restaurants",
        category_name="Food & Restaurants",
        city_id="bhopal",
        city_name="Bhopal",
        state="Madhya Pradesh",
        api_key=None,
        cached_value={
            "fetched_at": now.isoformat(),
            "competitor_count": 10,
            "avg_rating": 4.1,
            "sample_names": ["Alpha Kitchen"],
        },
        allow_live_fetch=False,
        now=now,
    )
    sup = SupplierSummary(
        id="s1",
        category="food",
        state="Madhya Pradesh",
        product="Restaurant kitchen equipment and spices",
    )
    intel = evaluate_market_intelligence(
        category_id="food_restaurants",
        city_id="bhopal",
        budget_inr=400000,
        suppliers=[sup],
        supplier_cities_by_id={"s1": "Bhopal"},
        trends_result=trends,
        competition_result=comp,
        now=now,
    )
    # Search (25) + Competition (25) + Suppliers (15) = 65% weight coverage
    assert intel.signal_coverage_pct == 65
    assert intel.opportunity_score is not None
    assert 0 <= intel.opportunity_score <= 100
    assert intel.confidence == "medium"
    assert intel.market_size.status == "unavailable"
    assert "Reliable local market-size data unavailable." in intel.market_size.message
    unavail = {s.key for s in intel.signals if s.status == "unavailable"}
    assert "price_headroom" in unavail
    assert "social_buzz" in unavail


def test_intelligence_refresh_requires_auth() -> None:
    with TestClient(create_app(_settings(), enforce_config=False)) as client:
        res = client.post(
            "/api/v1/radar/intelligence/refresh",
            json={"category_id": "food_restaurants", "city_id": "bhopal"},
        )
    assert res.status_code == 401
