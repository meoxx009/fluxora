from fastapi import HTTPException
from fastapi.testclient import TestClient
from pydantic import ValidationError
import pytest

from core.config import Settings
from main import create_app


def test_health_endpoint_unversioned(client: TestClient) -> None:
    response = client.get("/health")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["service"] == "fluxora-api"
    assert body["env"] == "test"
    assert body["config_loaded"] is False
    assert "api_v1_prefix" not in body
    assert "supabase_service_role_key" not in body
    assert "gemini_api_key" not in body


def test_health_not_under_api_v1_prefix(client: TestClient) -> None:
    response = client.get("/api/v1/health")

    assert response.status_code == 404
    body = response.json()
    assert body["error"]["code"] == "http_error"
    assert isinstance(body["error"]["message"], str)


def test_cors_allows_configured_origin(client: TestClient) -> None:
    response = client.options(
        "/health",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "GET",
        },
    )

    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://localhost:3000"


def test_cors_rejects_disallowed_origin(client: TestClient) -> None:
    response = client.options(
        "/health",
        headers={
            "Origin": "https://evil.example",
            "Access-Control-Request-Method": "GET",
        },
    )

    assert "access-control-allow-origin" not in response.headers


def test_settings_parse_allowed_origins_list() -> None:
    settings = Settings(
        env="production",
        allowed_origins=" https://app.fluxora.in , https://www.fluxora.in, ",
    )

    assert settings.cors_origins == [
        "https://app.fluxora.in",
        "https://www.fluxora.in",
    ]


def test_settings_reject_wildcard_origin_in_production() -> None:
    with pytest.raises(ValidationError):
        Settings(env="production", allowed_origins="*")


def test_http_exception_returns_structured_error(test_settings: Settings) -> None:
    app = create_app(test_settings)

    @app.get("/_test/forbidden")
    def forbidden_route() -> None:
        raise HTTPException(status_code=403, detail="Forbidden resource")

    with TestClient(app, raise_server_exceptions=False) as local_client:
        response = local_client.get("/_test/forbidden")

    assert response.status_code == 403
    assert response.json() == {
        "error": {
            "code": "http_error",
            "message": "Forbidden resource",
        }
    }


def test_validation_error_returns_structured_error(test_settings: Settings) -> None:
    app = create_app(test_settings)

    @app.get("/_test/item/{item_id}")
    def get_item(item_id: int) -> dict[str, int]:
        return {"item_id": item_id}

    with TestClient(app, raise_server_exceptions=False) as local_client:
        response = local_client.get("/_test/item/not-an-int")

    assert response.status_code == 422
    body = response.json()
    assert body["error"]["code"] == "validation_error"
    assert isinstance(body["error"]["message"], str)


def test_unhandled_exception_does_not_leak_internals(test_settings: Settings) -> None:
    app = create_app(test_settings)

    @app.get("/_test/boom")
    def boom_route() -> None:
        raise RuntimeError("secret-db-password-leak")

    with TestClient(app, raise_server_exceptions=False) as local_client:
        response = local_client.get("/_test/boom")

    assert response.status_code == 500
    body = response.json()
    assert body == {
        "error": {
            "code": "internal_error",
            "message": "An unexpected error occurred.",
        }
    }
    assert "secret-db-password-leak" not in response.text
