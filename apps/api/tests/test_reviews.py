"""Tests for moderated customer reviews API (privacy, spam, duplicates, rate limit, moderation)."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient
import httpx
import jwt
import pytest

from core.config import Settings
from main import create_app
from routers import reviews as reviews_router_mod

TEST_SECRET = "unit-test-reviews-jwt-secret-0123456789abcdef"


def _settings(**overrides: object) -> Settings:
    base: dict[str, object] = {
        "env": "test",
        "allowed_origins": "http://localhost:3000",
        "supabase_url": "https://example.supabase.co",
        "supabase_jwt_secret": TEST_SECRET,
        "supabase_service_role_key": "sb_secret_unit_test",
        "admin_emails": "admin@fluxora.example",
    }
    base.update(overrides)
    return Settings(_env_file=None, **base)


def _token(email: str, sub: str = "user-1") -> str:
    return jwt.encode(
        {
            "sub": sub,
            "email": email,
            "aud": "authenticated",
            "role": "authenticated",
            "exp": datetime.now(tz=timezone.utc) + timedelta(hours=1),
        },
        TEST_SECRET,
        algorithm="HS256",
    )


@pytest.fixture(autouse=True)
def _reset_limiter() -> None:
    reviews_router_mod._submit_rate_limiter.reset()


def test_public_get_excludes_email_addresses(monkeypatch: pytest.MonkeyPatch) -> None:
    orig_client = reviews_router_mod.httpx.Client

    def mock_client(*_args, **_kwargs):
        return orig_client(
            transport=httpx.MockTransport(
                lambda _req: httpx.Response(
                    200,
                    json=[
                        {
                            "id": "rev-1",
                            "full_name": "Asha Verma",
                            "email": "secret-should-not-leak@example.in",
                            "rating": 5,
                            "review_text": "Super clear simulator for my cafe planning.",
                            "created_at": "2026-12-25T10:00:00+00:00",
                        }
                    ],
                )
            )
        )

    monkeypatch.setattr(reviews_router_mod.httpx, "Client", mock_client)
    with TestClient(create_app(_settings(), enforce_config=False)) as client:
        res = client.get("/api/v1/reviews")
    assert res.status_code == 200
    body = res.json()
    assert body["total_returned"] == 1
    assert "email" not in body["items"][0]
    assert "secret-should-not-leak@example.in" not in res.text


def test_submission_sanitizes_blocks_spam_and_auto_publishes(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from core.cache import approved_reviews_cache

    approved_reviews_cache.set("approved_reviews:6:0", "stale-sentinel")
    captured_payloads: list[str] = []
    orig_client = reviews_router_mod.httpx.Client

    def mock_client(*_args, **_kwargs):
        def handler(req: httpx.Request) -> httpx.Response:
            captured_payloads.append(req.content.decode("utf-8"))
            return httpx.Response(
                201,
                json=[{"id": "00000000-0000-0000-0000-000000000088", "created_at": "2026-12-26T00:00:00Z"}],
            )

        return orig_client(transport=httpx.MockTransport(handler))

    monkeypatch.setattr(reviews_router_mod.httpx, "Client", mock_client)
    with TestClient(create_app(_settings(), enforce_config=False)) as client:
        # Honeypot catches bot
        bot = client.post(
            "/api/v1/reviews",
            json={
                "full_name": "Bot User",
                "email": "bot@example.in",
                "rating": 5,
                "review_text": "Spammy promotional text inside review.",
                "website": "https://spam.invalid",
            },
        )
        assert bot.status_code == 400

        # Valid submission sanitized, ignores client-sent status, auto-publishes as approved
        ok = client.post(
            "/api/v1/reviews",
            json={
                "full_name": "<b>Ravi</b> Sharma",
                "email": "ravi@example.in",
                "rating": 4,
                "review_text": "<script>alert(1)</script>Very helpful break-even planner for small shops.",
                "website": "",
                "status": "rejected",
            },
        )
        assert ok.status_code == 201
        body = ok.json()
        assert body["status"] == "approved"
        assert body["message"] == "Your review has been published successfully!"
        assert body["review"]["full_name"] == "Ravi Sharma"
        assert "email" not in body["review"]
        assert "ravi@example.in" not in ok.text
        assert "<b>" not in captured_payloads[0]
        assert "<script>" not in captured_payloads[0]
        assert '"status": "approved"' in captured_payloads[0] or '"status":"approved"' in captured_payloads[0]
        assert "moderated_at" in captured_payloads[0]
        assert approved_reviews_cache.get("approved_reviews:6:0") is None


def test_duplicate_conflict_and_rate_limit(monkeypatch: pytest.MonkeyPatch) -> None:
    orig_client = reviews_router_mod.httpx.Client

    def conflict_client(*_args, **_kwargs):
        return orig_client(
            transport=httpx.MockTransport(lambda _req: httpx.Response(409, json={"code": "23505"}))
        )

    monkeypatch.setattr(reviews_router_mod.httpx, "Client", conflict_client)
    valid_body = {
        "full_name": "Meera Patel",
        "email": "meera@example.in",
        "rating": 5,
        "review_text": "Helpful tool for planning our Indore kirana store.",
    }
    with TestClient(create_app(_settings(), enforce_config=False)) as client:
        dup = client.post("/api/v1/reviews", json=valid_body)
        assert dup.status_code == 409

        # Consume remaining 4 hits (total 5/hour)
        for _ in range(4):
            client.post("/api/v1/reviews", json=valid_body)
        limited = client.post("/api/v1/reviews", json=valid_body)
        assert limited.status_code == 429


def test_moderation_requires_admin_email_and_fails_closed(monkeypatch: pytest.MonkeyPatch) -> None:
    review_uuid = "00000000-0000-0000-0000-000000000001"
    orig_client = reviews_router_mod.httpx.Client

    def patch_client(*_args, **_kwargs):
        return orig_client(
            transport=httpx.MockTransport(
                lambda _req: httpx.Response(200, json=[{"id": review_uuid}])
            )
        )

    monkeypatch.setattr(reviews_router_mod.httpx, "Client", patch_client)
    with TestClient(create_app(_settings(), enforce_config=False)) as client:
        # Unauthenticated blocked
        assert (
            client.patch(
                f"/api/v1/reviews/{review_uuid}/moderate", json={"status": "approved"}
            ).status_code
            == 401
        )
        # Non-admin blocked
        non_admin = client.patch(
            f"/api/v1/reviews/{review_uuid}/moderate",
            headers={"Authorization": f"Bearer {_token('user@other.example')}"},
            json={"status": "approved"},
        )
        assert non_admin.status_code == 403

        # Admin allowed
        admin_ok = client.patch(
            f"/api/v1/reviews/{review_uuid}/moderate",
            headers={"Authorization": f"Bearer {_token('admin@fluxora.example')}"},
            json={"status": "approved"},
        )
        assert admin_ok.status_code == 200
        assert admin_ok.json()["status"] == "approved"


def test_public_get_returns_approved_aggregate_summary_without_email(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from core.cache import approved_reviews_cache

    approved_reviews_cache.clear()
    seen_selects: list[str | None] = []
    orig_client = reviews_router_mod.httpx.Client

    def handler(req: httpx.Request) -> httpx.Response:
        seen_selects.append(req.url.params.get("select"))
        return httpx.Response(
            200,
            headers={"content-range": "0-1/2"},
            json=[
                {
                    "id": "00000000-0000-0000-0000-000000000010",
                    "full_name": "Asha Verma",
                    "rating": 5,
                    "review_text": "Honest deterministic projections.",
                    "created_at": "2026-12-25T10:00:00Z",
                },
                {
                    "id": "00000000-0000-0000-0000-000000000011",
                    "full_name": "Rohan Jain",
                    "rating": 4,
                    "review_text": "Clear break-even calculation before spending.",
                    "created_at": "2026-12-24T10:00:00Z",
                },
            ],
        )

    monkeypatch.setattr(
        reviews_router_mod.httpx,
        "Client",
        lambda *_a, **_k: orig_client(transport=httpx.MockTransport(handler)),
    )
    with TestClient(create_app(_settings(), enforce_config=False)) as client:
        res = client.get("/api/v1/reviews?limit=6&offset=0")
    assert res.status_code == 200
    body = res.json()
    assert body["total_approved"] == 2
    assert body["average_rating"] == 4.5
    assert "email" not in res.text
    for sel in seen_selects:
        assert sel is None or "email" not in sel


def test_admin_list_enforces_auth_admin_emails_and_no_store(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    review_uuid = "00000000-0000-0000-0000-000000000042"
    orig_client = reviews_router_mod.httpx.Client

    def handler(req: httpx.Request) -> httpx.Response:
        assert req.url.params.get("status") == "eq.pending"
        return httpx.Response(
            200,
            headers={"content-range": "0-0/1"},
            json=[
                {
                    "id": review_uuid,
                    "full_name": "Pending Founder",
                    "email": "private-pending@example.in",
                    "rating": 5,
                    "review_text": "Waiting for explicit admin approval.",
                    "status": "pending",
                    "created_at": "2026-12-25T12:00:00Z",
                    "moderated_at": None,
                }
            ],
        )

    monkeypatch.setattr(
        reviews_router_mod.httpx,
        "Client",
        lambda *_a, **_k: orig_client(transport=httpx.MockTransport(handler)),
    )

    # 1. Missing ADMIN_EMAILS fails closed (403) even for a valid JWT.
    with TestClient(create_app(_settings(admin_emails=""), enforce_config=False)) as client:
        res_empty = client.get(
            "/api/v1/reviews/admin?status=pending",
            headers={"Authorization": f"Bearer {_token('admin@fluxora.example')}"},
        )
        assert res_empty.status_code == 403

    with TestClient(create_app(_settings(), enforce_config=False)) as client:
        # 2. Unauthenticated rejected (401)
        assert client.get("/api/v1/reviews/admin").status_code == 401
        # 3. Invalid JWT rejected (401)
        assert (
            client.get(
                "/api/v1/reviews/admin",
                headers={"Authorization": "Bearer not-a-valid-jwt"},
            ).status_code
            == 401
        )
        # 4. Non-admin rejected (403)
        assert (
            client.get(
                "/api/v1/reviews/admin",
                headers={"Authorization": f"Bearer {_token('user@other.example')}"},
            ).status_code
            == 403
        )
        # 5. Authorized admin receives pending rows + private email + Cache-Control: no-store
        ok = client.get(
            "/api/v1/reviews/admin?status=pending&limit=20&offset=0",
            headers={"Authorization": f"Bearer {_token('admin@fluxora.example')}"},
        )
        assert ok.status_code == 200
        assert ok.headers.get("Cache-Control") == "no-store"
        body = ok.json()
        assert body["status"] == "pending"
        assert body["total_count"] == 1
        assert body["items"][0]["email"] == "private-pending@example.in"
        assert body["items"][0]["status"] == "pending"


def test_moderation_reject_keeps_review_hidden_and_invalidates_cache(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from core.cache import approved_reviews_cache

    review_uuid = "00000000-0000-0000-0000-000000000055"
    approved_reviews_cache.set("approved_reviews:6:0", "stale-sentinel")
    captured_payloads: list[str] = []
    orig_client = reviews_router_mod.httpx.Client

    def handler(req: httpx.Request) -> httpx.Response:
        captured_payloads.append(req.content.decode("utf-8"))
        return httpx.Response(200, json=[{"id": review_uuid}])

    monkeypatch.setattr(
        reviews_router_mod.httpx,
        "Client",
        lambda *_a, **_k: orig_client(transport=httpx.MockTransport(handler)),
    )
    with TestClient(create_app(_settings(), enforce_config=False)) as client:
        res = client.patch(
            f"/api/v1/reviews/{review_uuid}/moderate",
            headers={"Authorization": f"Bearer {_token('admin@fluxora.example')}"},
            json={"status": "rejected"},
        )
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "rejected"
    assert body["moderated_at"]
    assert '"status": "rejected"' in captured_payloads[0] or '"status":"rejected"' in captured_payloads[0]
    assert approved_reviews_cache.get("approved_reviews:6:0") is None
