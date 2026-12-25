"""Tests for stable API pagination (reviews & suppliers): first page, last page, empty, invalid params."""

from __future__ import annotations

from fastapi.testclient import TestClient
import httpx
import pytest

from core.cache import approved_reviews_cache
from core.config import Settings
from main import create_app
import routers.reviews as reviews_router_mod
import routers.suppliers as suppliers_router_mod


def _settings() -> Settings:
    return Settings(
        _env_file=None,
        env="test",
        supabase_url="https://example.supabase.co",
        supabase_jwt_secret="unit-test-secret-0123456789abcdef",
        supabase_service_role_key="sb_secret_unit_test",
    )


def _mock_reviews(n: int) -> list[dict[str, object]]:
    return [
        {
            "id": f"00000000-0000-0000-0000-00000000000{i}",
            "full_name": f"User {i}",
            "rating": 5,
            "review_text": "Honest deterministic projections.",
            "created_at": "2026-12-25T10:00:00Z",
        }
        for i in range(1, n + 1)
    ]


def _mock_suppliers(n: int) -> list[dict[str, object]]:
    return [
        {
            "id": f"10000000-0000-0000-0000-00000000000{i}",
            "name": f"Supplier {i}",
            "category": "food",
            "state": "Madhya Pradesh",
            "city": "Indore",
            "product": "Bulk supplies",
            "moq": None,
            "price_range": None,
            "website": None,
            "source_link": "https://example.in",
            "added_on": "2026-12-25",
        }
        for i in range(1, n + 1)
    ]


def test_reviews_pagination_ordering_has_more_empty_and_validation(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    approved_reviews_cache.clear()
    seen_urls: list[str] = []
    orig_client = reviews_router_mod.httpx.Client

    def handler(req: httpx.Request) -> httpx.Response:
        seen_urls.append(str(req.url))
        offset = req.url.params.get("offset")
        if offset == "0":
            return httpx.Response(200, json=_mock_reviews(3))  # limit=2 -> has_more=True
        if offset == "2":
            return httpx.Response(200, json=_mock_reviews(1))  # last page -> has_more=False
        return httpx.Response(200, json=[])

    monkeypatch.setattr(
        reviews_router_mod.httpx,
        "Client",
        lambda *_a, **_k: orig_client(transport=httpx.MockTransport(handler)),
    )
    client = TestClient(create_app(_settings(), enforce_config=False))

    # First page
    p1 = client.get("/api/v1/reviews?limit=2&offset=0")
    assert p1.status_code == 200
    b1 = p1.json()
    assert b1["total_returned"] == 2
    assert b1["has_more"] is True
    assert b1["next_offset"] == 2
    assert "order=created_at.desc%2Cid.desc" in seen_urls[0] or "order=created_at.desc,id.desc" in seen_urls[0]

    # Last page
    p2 = client.get("/api/v1/reviews?limit=2&offset=2")
    assert p2.status_code == 200
    b2 = p2.json()
    assert b2["total_returned"] == 1
    assert b2["has_more"] is False
    assert b2["next_offset"] is None

    # Empty page
    p3 = client.get("/api/v1/reviews?limit=2&offset=20")
    assert p3.status_code == 200
    assert p3.json()["items"] == []
    assert p3.json()["has_more"] is False

    # Invalid bounds rejected
    assert client.get("/api/v1/reviews?limit=0").status_code == 422
    assert client.get("/api/v1/reviews?limit=51").status_code == 422
    assert client.get("/api/v1/reviews?offset=-1").status_code == 422


def test_suppliers_pagination_filters_cache_and_validation(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    suppliers_router_mod.suppliers_directory_cache.clear()
    seen_urls: list[str] = []
    orig_client = suppliers_router_mod.httpx.Client

    def handler(req: httpx.Request) -> httpx.Response:
        seen_urls.append(str(req.url))
        offset = req.url.params.get("offset")
        if offset == "0":
            return httpx.Response(200, json=_mock_suppliers(3))
        if offset == "2":
            return httpx.Response(200, json=_mock_suppliers(1))
        return httpx.Response(200, json=[])

    monkeypatch.setattr(
        suppliers_router_mod.httpx,
        "Client",
        lambda *_a, **_k: orig_client(transport=httpx.MockTransport(handler)),
    )
    client = TestClient(create_app(_settings(), enforce_config=False))

    # First page (MISS)
    p1 = client.get("/api/v1/suppliers?category=food&city=Indore&limit=2&offset=0")
    assert p1.status_code == 200
    assert p1.headers.get("X-Cache") == "MISS"
    assert p1.json()["has_more"] is True
    assert p1.json()["next_offset"] == 2
    assert "category=eq.food" in seen_urls[0]
    assert "city=eq.Indore" in seen_urls[0]
    assert "order=category.asc,name.asc,id.asc" in seen_urls[0] or "order=category.asc%2Cname.asc%2Cid.asc" in seen_urls[0]

    # Repeated first page (HIT)
    p1_hit = client.get("/api/v1/suppliers?category=food&city=Indore&limit=2&offset=0")
    assert p1_hit.headers.get("X-Cache") == "HIT"
    assert len(seen_urls) == 1

    # Last page
    p2 = client.get("/api/v1/suppliers?category=food&city=Indore&limit=2&offset=2")
    assert p2.status_code == 200
    assert p2.json()["has_more"] is False
    assert p2.json()["next_offset"] is None

    # Empty page
    p3 = client.get("/api/v1/suppliers?category=food&city=Indore&limit=2&offset=100")
    assert p3.status_code == 200
    assert p3.json()["items"] == []

    # Invalid params
    assert client.get("/api/v1/suppliers?category=invalid").status_code == 400
    assert client.get("/api/v1/suppliers?limit=100").status_code == 422
    assert client.get("/api/v1/suppliers?offset=-5").status_code == 422
