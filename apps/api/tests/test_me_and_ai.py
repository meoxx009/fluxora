from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient
import jwt

from core.config import Settings
from main import create_app

TEST_SECRET = "unit-test-hs256-secret-0123456789abcdef"


def _settings(**overrides: object) -> Settings:
    base: dict[str, object] = {
        "env": "test",
        "allowed_origins": "http://localhost:3000",
        "supabase_url": "https://example.supabase.co",
        "supabase_jwt_secret": TEST_SECRET,
        "supabase_jwks_url": None,
        "gemini_api_key": None,
        "gemini_model": None,
    }
    base.update(overrides)
    return Settings(_env_file=None, **base)


def _token() -> str:
    return jwt.encode(
        {
            "sub": "user-smoke-1",
            "email": "smoke@example.invalid",
            "aud": "authenticated",
            "role": "authenticated",
            "exp": datetime.now(tz=timezone.utc) + timedelta(hours=1),
        },
        TEST_SECRET,
        algorithm="HS256",
    )


def test_me_requires_auth_and_returns_id_and_email_only() -> None:
    with TestClient(create_app(_settings())) as client:
        assert client.get("/api/v1/me").status_code == 401
        res = client.get("/api/v1/me", headers={"Authorization": f"Bearer {_token()}"})
        assert res.status_code == 200
        assert res.json() == {"id": "user-smoke-1", "email": "smoke@example.invalid"}


def test_ai_smoke_requires_auth_and_reports_missing_env() -> None:
    with TestClient(create_app(_settings())) as client:
        assert client.post("/api/v1/ai/smoke").status_code == 401
        res = client.post("/api/v1/ai/smoke", headers={"Authorization": f"Bearer {_token()}"})
        assert res.status_code == 200
        body = res.json()
        assert body["ok"] is False
        assert body["model"] == "(unset)"
        assert body["latency_ms"] == 0
