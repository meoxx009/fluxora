"""Tests for BoundedTTLCache, public reviews caching/invalidation, and static foundation cache."""

from __future__ import annotations

import time

from fastapi.testclient import TestClient
import httpx
import jwt
import pytest

from core.business_foundation import get_business_foundation
from core.cache import BoundedTTLCache, approved_reviews_cache
from core.config import Settings
from main import create_app
import routers.reviews as reviews_router_mod


def _settings() -> Settings:
    return Settings(
        _env_file=None,
        env="test",
        supabase_url="https://example.supabase.co",
        supabase_jwt_secret="unit-test-secret-0123456789abcdef",
        supabase_service_role_key="sb_secret_unit_test",
        admin_emails="admin@fluxora.test",
    )


def _admin_token() -> str:
    return jwt.encode(
        {
            "sub": "user-admin",
            "email": "admin@fluxora.test",
            "role": "authenticated",
            "aud": "authenticated",
            "exp": int(time.time()) + 300,
        },
        "unit-test-secret-0123456789abcdef",
        algorithm="HS256",
    )


def test_bounded_ttl_cache_hit_miss_expiry_eviction_and_prefix_invalidation() -> None:
    cache: BoundedTTLCache[str] = BoundedTTLCache(max_entries=2, default_ttl_seconds=0.05)
    assert cache.get("a") is None
    cache.set("pub:1", "one")
    cache.set("pub:2", "two")
    assert cache.get("pub:1") == "one"

    # Evicts oldest entry when full
    cache.set("other:3", "three")
    assert cache.stats()["entries"] == 2

    # Prefix invalidation clears matching keys only
    removed = cache.invalidate_prefix("pub:")
    assert removed == 1
    assert cache.get("other:3") == "three"

    # TTL expiration
    cache.set("short", "val", ttl_seconds=0.02)
    assert cache.get("short") == "val"
    time.sleep(0.03)
    assert cache.get("short") is None


def test_static_business_foundation_is_cached_singleton() -> None:
    first = get_business_foundation()
    second = get_business_foundation()
    assert first is second
    assert len(first.categories) == 15
    assert len(first.cities) == 5


def test_approved_reviews_cache_hit_and_invalidation_on_moderation(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    approved_reviews_cache.clear()
    review_uuid = "00000000-0000-0000-0000-000000000009"
    upstream_get_calls = 0
    orig_client = reviews_router_mod.httpx.Client

    def handler(req: httpx.Request) -> httpx.Response:
        nonlocal upstream_get_calls
        if req.method == "GET":
            upstream_get_calls += 1
            return httpx.Response(
                200,
                json=[
                    {
                        "id": review_uuid,
                        "full_name": "Aarav",
                        "rating": 5,
                        "review_text": "Clean deterministic profit estimates.",
                        "created_at": "2026-12-25T10:00:00Z",
                    }
                ],
            )
        return httpx.Response(200, json=[{"id": review_uuid}])

    def patched_client(*_args, **_kwargs):
        return orig_client(transport=httpx.MockTransport(handler))

    monkeypatch.setattr(reviews_router_mod.httpx, "Client", patched_client)
    client = TestClient(create_app(_settings(), enforce_config=False))

    # 1st GET -> MISS (hits upstream)
    r1 = client.get("/api/v1/reviews?limit=12&offset=0")
    assert r1.status_code == 200
    assert r1.headers.get("X-Cache") == "MISS"
    assert "public" in (r1.headers.get("Cache-Control") or "")
    assert upstream_get_calls == 1

    # 2nd GET -> HIT (0 upstream DB calls!)
    r2 = client.get("/api/v1/reviews?limit=12&offset=0")
    assert r2.status_code == 200
    assert r2.headers.get("X-Cache") == "HIT"
    assert upstream_get_calls == 1

    # Admin moderation immediately invalidates cache
    mod = client.patch(
        f"/api/v1/reviews/{review_uuid}/moderate",
        headers={"Authorization": f"Bearer {_admin_token()}"},
        json={"status": "rejected"},
    )
    assert mod.status_code == 200

    # 3rd GET -> MISS (refreshes fresh data)
    r3 = client.get("/api/v1/reviews?limit=12&offset=0")
    assert r3.status_code == 200
    assert r3.headers.get("X-Cache") == "MISS"
    assert upstream_get_calls == 2
