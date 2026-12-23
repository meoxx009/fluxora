from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient

from core.config import Settings
from main import create_app


@pytest.fixture
def test_settings() -> Settings:
    return Settings(
        env="test",
        allowed_origins="http://localhost:3000,https://fluxora.example",
        supabase_url=None,
        supabase_jwt_secret=None,
        supabase_jwks_url=None,
        supabase_service_role_key=None,
        gemini_api_key=None,
        gemini_model=None,
    )


@pytest.fixture
def client(test_settings: Settings) -> Generator[TestClient, None, None]:
    app = create_app(test_settings)
    with TestClient(app, raise_server_exceptions=False) as test_client:
        yield test_client
