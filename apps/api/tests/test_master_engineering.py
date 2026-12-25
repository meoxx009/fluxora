"""Regression tests for Master Engineering fixes (CORS X-Request-ID, health telemetry, 15x5 Radar intelligence)."""

from __future__ import annotations

from fastapi.testclient import TestClient
import pytest

from core.business_foundation import get_business_foundation
from core.config import Settings
from main import create_app
from routers import radar as radar_router_mod
from services.radar_intelligence import evaluate_market_intelligence
from services.radar_providers import TrendsFetchResult, TrendsSeriesData
from services.radar_scoring import SupplierSummary


def _settings() -> Settings:
    return Settings(
        _env_file=None,
        env="test",
        allowed_origins="https://fluxora-web-three.vercel.app",
    )


def test_cors_preflight_allows_x_request_id() -> None:
    with TestClient(create_app(_settings(), enforce_config=False)) as client:
        res = client.options(
            "/api/v1/ai/analyze",
            headers={
                "Origin": "https://fluxora-web-three.vercel.app",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "authorization,content-type,x-request-id",
            },
        )
    assert res.status_code == 200
    allow_headers = (res.headers.get("access-control-allow-headers") or "").lower()
    assert "x-request-id" in allow_headers
    assert res.headers.get("access-control-allow-origin") == "https://fluxora-web-three.vercel.app"


def test_health_exposes_latency_and_circuit_state_without_secrets() -> None:
    with TestClient(create_app(_settings(), enforce_config=False)) as client:
        res = client.get("/health/telemetry")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert "latency_p50_ms" in body
    assert "latency_p95_ms" in body
    assert "sample_count" in body
    assert body["gemini_circuit_state"] in {"closed", "open", "half_open"}


def test_market_intelligence_covers_all_15_categories_and_5_cities() -> None:
    foundation = get_business_foundation()
    assert len(foundation.categories) == 15
    assert len(foundation.cities) == 5

    empty_trends = TrendsFetchResult(
        status="unavailable",
        fetched_at=None,
        stale=False,
        by_keyword={},
        note="No cached Trends data.",
    )
    for cat in foundation.categories:
        for city in foundation.cities:
            intel = evaluate_market_intelligence(
                category_id=cat.id,
                city_id=city.id,
                budget_inr=200000,
                suppliers=[],
                supplier_cities_by_id={},
                trends_result=empty_trends,
            )
            assert intel.category_id == cat.id
            assert intel.city_id == city.id
            # Honest refusal to fabricate a score when evidence is below threshold.
            assert intel.opportunity_score is None
            assert intel.status_label == "Insufficient verified market data"
            assert intel.confidence == "none"


def test_market_intelligence_separates_city_local_suppliers_and_scores_honestly() -> None:
    sup_bhopal = SupplierSummary(
        id="s1",
        category="food",
        state="Madhya Pradesh",
        product="Restaurant kitchen equipment and spices",
    )
    sup_indore = SupplierSummary(
        id="s2",
        category="food",
        state="Madhya Pradesh",
        product="Restaurant packaging and spices",
    )
    cached_trends = TrendsFetchResult(
        status="cached",
        fetched_at="2026-12-25T10:00:00Z",
        stale=False,
        by_keyword={
            "restaurant": TrendsSeriesData(keyword="restaurant", points=[55, 60, 68], score=70)
        },
        note="Cached Trends",
    )
    intel = evaluate_market_intelligence(
        category_id="food_restaurants",
        city_id="bhopal",
        budget_inr=500000,
        suppliers=[sup_bhopal, sup_indore],
        supplier_cities_by_id={"s1": "Bhopal", "s2": "Indore"},
        trends_result=cached_trends,
    )
    sup_sig = next(s for s in intel.signals if s.key == "supplier_availability")
    assert sup_sig.local_count == 1
    assert sup_sig.total_matched_count == 2
    assert sup_sig.status == "live"


def test_radar_intelligence_endpoint_caches_per_category_and_city(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    radar_router_mod._intelligence_cache.clear()
    with TestClient(create_app(_settings(), enforce_config=False)) as client:
        r1 = client.get("/api/v1/radar/intelligence?category_id=food_restaurants&city_id=bhopal")
        r2 = client.get("/api/v1/radar/intelligence?category_id=food_restaurants&city_id=bhopal")
        r3 = client.get("/api/v1/radar/intelligence?category_id=clothing_fashion&city_id=indore")
    assert r1.status_code == 200
    assert r1.headers.get("X-Cache") == "MISS"
    assert r2.status_code == 200
    assert r2.headers.get("X-Cache") == "HIT"
    assert r3.status_code == 200
    assert r3.headers.get("X-Cache") == "MISS"
    assert r3.json()["city_id"] == "indore"
    assert r3.json()["category_id"] == "clothing_fashion"


def test_bundled_foundation_json_matches_canonical_package_json() -> None:
    from pathlib import Path

    repo_root = Path(__file__).resolve().parents[3]
    canonical = (repo_root / "packages" / "types" / "business-foundation.json").read_bytes()
    bundled = (repo_root / "apps" / "api" / "data" / "business-foundation.json").read_bytes()
    assert bundled == canonical
