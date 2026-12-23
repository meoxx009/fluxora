from datetime import datetime, timedelta, timezone

from fastapi import Depends
from fastapi.testclient import TestClient
import jwt
import pytest

from core.auth import AuthenticatedUser, get_current_user, verify_supabase_jwt
from core.config import Settings
from main import create_app

TEST_SECRET = "unit-test-hs256-secret-0123456789abcdef"


def _settings() -> Settings:
    return Settings(
        _env_file=None,
        env="test",
        supabase_url="https://example.supabase.co",
        supabase_jwt_secret=TEST_SECRET,
        supabase_jwks_url=None,
    )


def _mint_token(sub: str = "user-123", *, exp_delta: timedelta = timedelta(hours=1)) -> str:
    return jwt.encode(
        {
            "sub": sub,
            "email": "founder@example.invalid",
            "role": "authenticated",
            "aud": "authenticated",
            "exp": datetime.now(tz=timezone.utc) + exp_delta,
        },
        TEST_SECRET,
        algorithm="HS256",
    )


def test_verify_valid_hs256_token() -> None:
    user = verify_supabase_jwt(_mint_token("abc-456"), _settings())
    assert user.id == "abc-456"
    assert user.email == "founder@example.invalid"


def test_verify_rejects_tampered_and_expired_tokens() -> None:
    valid = _mint_token()
    parts = valid.split(".")
    tampered = ".".join([parts[0], parts[1], ("A" if parts[2][0] != "A" else "B") + parts[2][1:]])

    with pytest.raises(Exception):
        verify_supabase_jwt(tampered, _settings())

    expired = _mint_token(exp_delta=timedelta(minutes=-5))
    with pytest.raises(Exception):
        verify_supabase_jwt(expired, _settings())


def test_dependency_returns_401_without_bearer() -> None:
    app = create_app(_settings())

    @app.get("/_test/protected")
    def protected(user: AuthenticatedUser = Depends(get_current_user)) -> dict[str, str]:
        return {"id": user.id}

    with TestClient(app) as client:
        assert client.get("/_test/protected").status_code == 401
        ok = client.get(
            "/_test/protected",
            headers={"Authorization": f"Bearer {_mint_token('u-99')}"},
        )
        assert ok.status_code == 200
        assert ok.json() == {"id": "u-99"}
