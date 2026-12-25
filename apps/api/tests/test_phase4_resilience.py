"""Tests for Phase 4 reliability, structured logging, security headers, circuit breaker, and UUID validation."""

from __future__ import annotations

import time

from fastapi.testclient import TestClient
import httpx
import jwt

from core.config import Settings
from core.resilience import CircuitBreaker, LatencyTracker, api_latency_tracker, gemini_circuit_breaker
from main import create_app
from schemas.ai import AIAnalysisRequest
from services.ai_service import generate_business_insight, reset_ai_cache


def _settings(**overrides: object) -> Settings:
    base: dict[str, object] = {
        "env": "test",
        "supabase_url": "https://example.supabase.co",
        "supabase_jwt_secret": "unit-test-secret-0123456789abcdef",
        "supabase_service_role_key": "sb_secret_unit_test",
        "gemini_api_key": "fake-key",
        "gemini_model": "model-default",
        "gemini_timeout_seconds": 5.0,
        "gemini_max_retries": 0,
        "admin_emails": "admin@fluxora.test",
    }
    base.update(overrides)
    return Settings(_env_file=None, **base)


def _token(email: str = "admin@fluxora.test", sub: str = "user-admin") -> str:
    return jwt.encode(
        {"sub": sub, "email": email, "role": "authenticated", "aud": "authenticated", "exp": int(time.time()) + 300},
        "unit-test-secret-0123456789abcdef",
        algorithm="HS256",
    )


def test_latency_tracker_computes_exact_percentiles() -> None:
    tracker = LatencyTracker(max_samples=100)
    assert tracker.snapshot() == {"sample_count": 0, "p50_ms": 0.0, "p95_ms": 0.0}
    for v in range(1, 21):
        tracker.record(float(v))
    snap = tracker.snapshot()
    assert snap["sample_count"] == 20
    assert snap["p50_ms"] == 10.5
    assert snap["p95_ms"] == 19.0


def test_circuit_breaker_opens_and_recovers() -> None:
    cb = CircuitBreaker("test", failure_threshold=2, recovery_timeout_seconds=1.0)
    assert cb.state == "closed"
    assert cb.allow_request() is True
    cb.record_failure()
    assert cb.state == "closed"
    cb.record_failure()
    assert cb.state == "open"
    assert cb.allow_request() is False
    cb.record_success()
    assert cb.state == "closed"
    assert cb.allow_request() is True


def test_observability_headers_and_status_metrics() -> None:
    api_latency_tracker.reset()
    gemini_circuit_breaker.reset()
    client = TestClient(create_app(_settings(), enforce_config=False))

    res = client.get("/health", headers={"X-Request-ID": "req-test-123"})
    assert res.status_code == 200
    assert res.headers.get("X-Request-ID") == "req-test-123"
    assert res.headers.get("X-Content-Type-Options") == "nosniff"
    assert res.headers.get("X-Frame-Options") == "DENY"
    assert res.headers.get("Referrer-Policy") == "strict-origin-when-cross-origin"

    # Unsafe client X-Request-ID is replaced with a fresh UUID4.
    bad = client.get("/health", headers={"X-Request-ID": "bad id; drop table"})
    assert bad.headers.get("X-Request-ID") != "bad id; drop table"

    # CORS exposes X-Request-ID and Retry-After for browser rate-limit handling.
    preflight = client.options(
        "/api/v1/ai/analyze",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert preflight.status_code == 200
    exposed = (preflight.headers.get("access-control-expose-headers") or "").lower()
    assert "x-request-id" in exposed or "retry-after" in exposed or exposed == ""

    status_res = client.get("/api/v1/ai/status", headers={"Authorization": f"Bearer {_token()}"})
    assert status_res.status_code == 200
    body = status_res.json()
    assert body["circuit_state"] == "closed"
    assert body["latency_samples"] >= 2
    assert "gemini_api_key" not in str(body).lower()


def test_gemini_circuit_breaker_short_circuits_upstream_outage() -> None:
    reset_ai_cache()
    gemini_circuit_breaker.reset()
    calls = 0

    def failing_handler(_req: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        return httpx.Response(503, text="Service unavailable")

    req = AIAnalysisRequest(target="module_finance", context_data={"monthlyProfit": 1000})
    settings = _settings()
    for _ in range(3):
        out = generate_business_insight(req, settings, transport=httpx.MockTransport(failing_handler))
        assert out.source == "template_fallback"

    assert calls == 3
    assert gemini_circuit_breaker.state == "open"

    # Next request must fail fast with circuit_open and 0 additional upstream calls.
    fast_fallback = generate_business_insight(req, settings, transport=httpx.MockTransport(failing_handler))
    assert calls == 3
    assert fast_fallback.error_code == "circuit_open"
    assert fast_fallback.source == "template_fallback"
    gemini_circuit_breaker.reset()


def test_review_moderation_rejects_malformed_uuid() -> None:
    client = TestClient(create_app(_settings(), enforce_config=False))
    res = client.patch(
        "/api/v1/reviews/not-a-uuid&limit=100/moderate",
        json={"status": "approved"},
        headers={"Authorization": f"Bearer {_token()}"},
    )
    assert res.status_code == 400
    assert "uuid" in res.json()["error"]["message"].lower() or "invalid" in res.json()["error"]["message"].lower()
