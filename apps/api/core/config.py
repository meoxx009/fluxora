from functools import lru_cache
from typing import Literal

from pydantic import SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class ConfigError(RuntimeError):
    """Raised when required backend environment variables are missing or invalid."""


class Settings(BaseSettings):
    """Application settings loaded from environment variables (ARCHITECTURE.md §10)."""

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

    # Supabase (server-side; provide SUPABASE_JWT_SECRET or SUPABASE_JWKS_URL)
    supabase_url: str | None = None
    supabase_jwt_secret: SecretStr | None = None
    supabase_jwks_url: str | None = None
    supabase_service_role_key: SecretStr | None = None

    # AI (server-side only; explanation layer; no hardcoded default model)
    gemini_api_key: SecretStr | None = None
    gemini_model: str | None = None
    # Optional tier-specific model overrides (each falls back to GEMINI_MODEL when unset)
    gemini_model_complex: str | None = None
    gemini_model_general: str | None = None
    gemini_model_fast: str | None = None
    # Serverless-safe defaults: keep below Vercel's function limit so CORS headers are preserved.
    gemini_timeout_seconds: float = 8.0
    gemini_max_retries: int = 0
    gemini_max_output_tokens: int = 4096
    gemini_cache_ttl_seconds: int = 600

    # Radar Trends via SerpApi (server-side only; optional — missing key marks signal unavailable)
    serpapi_key: SecretStr | None = None

    # Comma-separated admin emails allowed to moderate reviews (fails closed when empty)
    admin_emails: str = ""

    @property
    def admin_email_set(self) -> set[str]:
        return {e.strip().lower() for e in self.admin_emails.split(",") if e.strip()}

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()]

    @property
    def missing_required_vars(self) -> list[str]:
        """Return names (never values) of missing required runtime env vars."""
        missing: list[str] = []
        if not _has_text(self.supabase_url):
            missing.append("SUPABASE_URL")
        if not _has_secret(self.supabase_service_role_key):
            missing.append("SUPABASE_SERVICE_ROLE_KEY")
        if not _has_secret(self.supabase_jwt_secret) and not _has_text(self.supabase_jwks_url):
            missing.append("SUPABASE_JWT_SECRET or SUPABASE_JWKS_URL")
        if not _has_secret(self.gemini_api_key):
            missing.append("GEMINI_API_KEY")
        if not _has_text(self.gemini_model):
            missing.append("GEMINI_MODEL")
        return missing

    @property
    def config_loaded(self) -> bool:
        return len(self.missing_required_vars) == 0

    @model_validator(mode="after")
    def validate_cors_origins(self) -> "Settings":
        if self.env in {"staging", "production"} and "*" in self.cors_origins:
            raise ValueError("Wildcard CORS origin '*' is not allowed outside development/test.")
        return self


def _has_text(value: str | None) -> bool:
    return value is not None and value.strip() != ""


def _has_secret(value: SecretStr | None) -> bool:
    return value is not None and value.get_secret_value().strip() != ""


def validate_startup_settings(settings: Settings) -> None:
    """Fail fast naming missing variable names without ever printing values."""
    missing = settings.missing_required_vars
    if missing:
        raise ConfigError(
            "Missing required API environment variables: "
            + ", ".join(missing)
            + ". See apps/api/.env.example."
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()
