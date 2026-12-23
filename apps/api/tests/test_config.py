from fastapi.testclient import TestClient
from pydantic import SecretStr
import pytest

from core.config import ConfigError, Settings, validate_startup_settings
from main import create_app


def _complete_settings(**overrides: object) -> Settings:
    base: dict[str, object] = {
        "env": "development",
        "allowed_origins": "http://localhost:3000",
        "supabase_url": "https://example.supabase.co",
        "supabase_jwt_secret": SecretStr("jwt-placeholder-secret"),
        "supabase_service_role_key": SecretStr("service-role-placeholder"),
        "gemini_api_key": SecretStr("gemini-placeholder-key"),
        "gemini_model": "gemini-placeholder-model",
    }
    base.update(overrides)
    return Settings(_env_file=None, **base)


def test_complete_settings_pass_validation() -> None:
    settings = _complete_settings()

    assert settings.missing_required_vars == []
    assert settings.config_loaded is True
    validate_startup_settings(settings)


def test_jwks_url_satisfies_jwt_verification_requirement() -> None:
    settings = _complete_settings(
        supabase_jwt_secret=None,
        supabase_jwks_url="https://example.supabase.co/auth/v1/.well-known/jwks.json",
    )

    assert settings.missing_required_vars == []
    assert settings.config_loaded is True


def test_gemini_model_has_no_hardcoded_default() -> None:
    settings = Settings(_env_file=None)
    assert settings.gemini_model is None


@pytest.mark.parametrize(
    ("field", "expected_name"),
    [
        ("supabase_url", "SUPABASE_URL"),
        ("supabase_service_role_key", "SUPABASE_SERVICE_ROLE_KEY"),
        ("gemini_api_key", "GEMINI_API_KEY"),
        ("gemini_model", "GEMINI_MODEL"),
    ],
)
def test_missing_required_var_raises_clear_error_without_leaking_values(
    field: str,
    expected_name: str,
) -> None:
    settings = _complete_settings(**{field: None})

    assert settings.config_loaded is False
    with pytest.raises(ConfigError) as exc_info:
        validate_startup_settings(settings)

    message = str(exc_info.value)
    assert expected_name in message
    assert "service-role-placeholder" not in message
    assert "gemini-placeholder-key" not in message
    assert "jwt-placeholder-secret" not in message


def test_missing_both_jwt_secret_and_jwks_url_reports_requirement() -> None:
    settings = _complete_settings(supabase_jwt_secret=None, supabase_jwks_url=None)

    with pytest.raises(ConfigError, match="SUPABASE_JWT_SECRET or SUPABASE_JWKS_URL"):
        validate_startup_settings(settings)


def test_health_reports_config_loaded_without_leaking_values() -> None:
    incomplete = Settings(_env_file=None, env="test")
    with TestClient(create_app(incomplete, enforce_config=False)) as client:
        res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {
        "status": "ok",
        "service": "fluxora-api",
        "env": "test",
        "config_loaded": False,
    }

    complete = _complete_settings(env="test")
    with TestClient(create_app(complete, enforce_config=True)) as client:
        res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["config_loaded"] is True
    assert "service-role-placeholder" not in res.text
    assert "gemini-placeholder-key" not in res.text
    assert "jwt-placeholder-secret" not in res.text


def test_startup_fails_fast_when_enforce_config_enabled() -> None:
    incomplete = Settings(_env_file=None, env="production")
    app = create_app(incomplete, enforce_config=True)

    with pytest.raises(ConfigError, match="SUPABASE_URL"):
        with TestClient(app):
            pass
