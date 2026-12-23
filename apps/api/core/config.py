from functools import lru_cache
from typing import Literal

from pydantic import SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    env: Literal["development", "test", "staging", "production"] = "development"
    service_name: str = "fluxora-api"
    api_v1_prefix: str = "/api/v1"
    allowed_origins: str = "http://localhost:3000"

    # Supabase (server-side; required when protected endpoints are wired in later phases)
    supabase_url: str | None = None
    supabase_jwt_secret: SecretStr | None = None
    supabase_jwks_url: str | None = None
    supabase_service_role_key: SecretStr | None = None

    # AI (server-side only; explanation layer)
    gemini_api_key: SecretStr | None = None
    gemini_model: str | None = None

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()]

    @model_validator(mode="after")
    def validate_cors_origins(self) -> "Settings":
        if self.env in {"staging", "production"} and "*" in self.cors_origins:
            raise ValueError("Wildcard CORS origin '*' is not allowed outside development/test.")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
