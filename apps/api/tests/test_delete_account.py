from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from core.auth import AuthenticatedUser, get_current_user
from core.config import Settings
from main import create_app


def _make_app() -> tuple[TestClient, object]:
    settings = Settings(
        env="test",
        supabase_url="https://example.supabase.co",
        supabase_service_role_key="test-service-role-key",
        supabase_jwt_secret="test-secret-key-at-least-32-chars-long",
        gemini_api_key="test-gemini",
        gemini_model="test-model",
    )
    app = create_app(settings=settings, enforce_config=False)
    return TestClient(app), app


def test_delete_me_requires_auth() -> None:
    client, _ = _make_app()
    res = client.request("DELETE", "/api/v1/me", json={"confirmation": "DELETE"})
    assert res.status_code == 401


def test_delete_me_requires_exact_delete_confirmation() -> None:
    client, app = _make_app()
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        id="user-a-id", email="a@example.com", role="authenticated"
    )
    res = client.request("DELETE", "/api/v1/me", json={"confirmation": "delete"})
    assert res.status_code == 400


def test_delete_me_deletes_only_authenticated_user() -> None:
    client, app = _make_app()
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        id="user-a-id", email="a@example.com", role="authenticated"
    )
    mock_res = MagicMock()
    mock_res.status_code = 200
    with patch("routers.ai.httpx.Client.delete", return_value=mock_res) as mock_delete:
        # Even if a spoofed user_id is sent in the JSON body, only JWT sub ("user-a-id") is deleted.
        res = client.request(
            "DELETE",
            "/api/v1/me",
            json={"confirmation": "DELETE", "user_id": "user-b-id"},
        )
    assert res.status_code == 200
    assert res.json() == {"deleted": True, "user_id": "user-a-id"}
    called_url = mock_delete.call_args.args[0]
    assert called_url.endswith("/auth/v1/admin/users/user-a-id")
    assert "user-b-id" not in called_url


def test_delete_me_surfaces_upstream_failure() -> None:
    client, app = _make_app()
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        id="user-a-id", email="a@example.com", role="authenticated"
    )
    mock_res = MagicMock()
    mock_res.status_code = 500
    with patch("routers.ai.httpx.Client.delete", return_value=mock_res):
        res = client.request("DELETE", "/api/v1/me", json={"confirmation": "DELETE"})
    assert res.status_code == 502
