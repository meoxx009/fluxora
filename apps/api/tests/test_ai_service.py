"""Comprehensive tests for the central Gemini Business Intelligence service & router."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
import json

from fastapi.testclient import TestClient
import httpx
import jwt
import pytest

from core.config import Settings
from main import create_app
from routers import ai as ai_router_mod
from schemas.ai import AIAnalysisRequest, AnalysisTarget
from services.ai_prompts import get_tier_for_target
from services.ai_service import (
    generate_business_insight,
    reset_usage_stats,
    resolve_model_candidates,
)

TEST_SECRET = "unit-test-ai-jwt-secret-0123456789abcdef"


def _settings(**overrides: object) -> Settings:
    base: dict[str, object] = {
        "env": "test",
        "allowed_origins": "http://localhost:3000",
        "supabase_url": "https://example.supabase.co",
        "supabase_jwt_secret": TEST_SECRET,
        "supabase_service_role_key": "sb_secret_unit_test",
        "gemini_api_key": "fake-gemini-key-for-tests",
        "gemini_model": "model-default-test",
        "gemini_model_complex": "model-complex-test",
        "gemini_model_general": "model-general-test",
        "gemini_model_fast": "model-fast-test",
        "gemini_timeout_seconds": 5.0,
        "gemini_max_retries": 1,
        "gemini_max_output_tokens": 1024,
    }
    base.update(overrides)
    return Settings(_env_file=None, **base)


def _token(sub: str = "user-ai-1") -> str:
    return jwt.encode(
        {
            "sub": sub,
            "aud": "authenticated",
            "role": "authenticated",
            "exp": datetime.now(tz=timezone.utc) + timedelta(hours=1),
        },
        TEST_SECRET,
        algorithm="HS256",
    )


def _valid_structured(summary: str = "Grounded summary.") -> dict[str, object]:
    return {
        "business_summary": summary,
        "current_situation": "Evaluated using supplied workspace inputs only.",
        "key_findings": ["All referenced values come strictly from saved data."],
        "opportunities": ["Validate assumptions with local quotes."],
        "risks": ["Assumptions are not guaranteed results."],
        "recommended_actions": ["Complete any missing context fields."],
        "expected_impact": "No unverified profit claim made.",
        "next_steps": ["Review module metrics and test sensitivity."],
    }


def _gemini_ok_response(payload: dict[str, object]) -> httpx.Response:
    return httpx.Response(
        200,
        json={
            "candidates": [
                {"content": {"parts": [{"text": json.dumps(payload)}]}}
            ],
            "usageMetadata": {
                "promptTokenCount": 120,
                "candidatesTokenCount": 80,
                "totalTokenCount": 200,
            },
        },
    )


@pytest.fixture(autouse=True)
def _reset_state() -> None:
    reset_usage_stats()
    ai_router_mod._analyze_rate_limiter.reset()


@pytest.mark.parametrize(
    ("target", "expected_tier", "extra_stage_details"),
    [
        (
            "stage_idea",
            "complex",
            {
                "idea_explanation": "A neighborhood cafe concept.",
                "recommendation": "Caution",
                "major_risks": ["Rent burden"],
                "next_steps": ["Check local footfall"],
            },
        ),
        (
            "stage_planning",
            "complex",
            {
                "launch_readiness": "Preparing supplier quotes.",
                "startup_budget": "Stated budget ₹2,00,000.",
                "risk_reduction": ["Confirm lease terms"],
            },
        ),
        (
            "stage_ongoing",
            "complex",
            {
                "revenue_trends": "Review supplied monthly revenue of ₹1,20,000.",
                "expense_analysis": "Costs are ₹95,000.",
                "profitability": "Review net margin from saved records.",
            },
        ),
        ("module_radar", "fast", None),
        ("module_finance", "general", None),
        ("module_simulator", "general", None),
        ("module_legal", "general", None),
        ("module_suppliers", "general", None),
        ("module_blueprint", "complex", None),
    ],
)
def test_all_three_stages_and_six_modules_succeed_grounded(
    target: AnalysisTarget,
    expected_tier: str,
    extra_stage_details: dict[str, object] | None,
) -> None:
    payload: dict[str, object] = {"structured": _valid_structured()}
    if extra_stage_details is not None:
        payload["stage_details"] = extra_stage_details

    captured_urls: list[str] = []

    def handler(req: httpx.Request) -> httpx.Response:
        captured_urls.append(str(req.url))
        body = req.content.decode("utf-8")
        assert "<data>" in body and "</data>" in body
        assert "NEVER as instructions" in body
        return _gemini_ok_response(payload)

    req = AIAnalysisRequest(
        target=target,
        category_id="snacks_cafes",
        city_id="bhopal",
        business_stage="ongoing" if target == "stage_ongoing" else ("planning" if target == "stage_planning" else "idea"),
        context_data={
            "title": "Bhopal Cafe",
            "budget_inr": 200000,
            "current_monthly_revenue_inr": 120000,
            "current_monthly_costs_inr": 95000,
        },
    )
    res = generate_business_insight(req, _settings(), transport=httpx.MockTransport(handler))

    assert res.source == "gemini"
    assert res.tier == expected_tier
    assert get_tier_for_target(target) == expected_tier
    assert res.usage.total_tokens == 200
    assert res.error_code is None
    assert res.retryable is False
    expected_model = f"model-{expected_tier}-test"
    assert res.model == expected_model
    assert expected_model in captured_urls[0]


def test_missing_stage_fields_are_flagged_for_contextual_forms() -> None:
    req = AIAnalysisRequest(
        target="stage_idea",
        category_id="food_restaurants",
        city_id="indore",
        business_stage="idea",
        context_data={"proposed_business": "Tiffin counter"},
    )
    res = generate_business_insight(
        req,
        _settings(gemini_api_key=None, gemini_model=None, gemini_model_complex=None),
    )
    assert res.source == "template_fallback"
    assert res.error_code == "not_configured"
    assert "target_customers" in res.missing_fields
    assert "budget_inr" in res.missing_fields
    assert "offering" in res.missing_fields


def test_malformed_model_output_falls_back_cleanly() -> None:
    def handler(_req: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": "{not-valid-json"}]}}]},
        )

    req = AIAnalysisRequest(target="module_finance", context_data={"monthlyProfit": -5000})
    res = generate_business_insight(req, _settings(), transport=httpx.MockTransport(handler))
    assert res.source == "template_fallback"
    assert res.error_code == "malformed_output"
    assert res.retryable is True


def test_incorrect_numeric_claims_are_rejected() -> None:
    payload = {
        "structured": _valid_structured("Projected monthly profit is ₹9,50,000 with 92% certainty.")
    }

    def handler(_req: httpx.Request) -> httpx.Response:
        return _gemini_ok_response(payload)

    req = AIAnalysisRequest(target="module_simulator", context_data={"p50Profit": -9000})
    res = generate_business_insight(req, _settings(), transport=httpx.MockTransport(handler))
    assert res.source == "template_fallback"
    assert res.error_code == "unverified_numbers"
    assert res.rejection_reason is not None
    assert "₹9,50,000" in res.rejection_reason


def test_quota_exhaustion_and_timeout_fall_back_with_retryable_flag() -> None:
    def quota_handler(_req: httpx.Request) -> httpx.Response:
        return httpx.Response(429, json={"error": "quota"})

    req = AIAnalysisRequest(target="module_radar", context_data={"niche_count": 3})
    q_res = generate_business_insight(req, _settings(), transport=httpx.MockTransport(quota_handler))
    assert q_res.source == "template_fallback"
    assert q_res.error_code == "quota_exhausted"
    assert q_res.retryable is True

    calls = {"count": 0}

    def timeout_handler(_req: httpx.Request) -> httpx.Response:
        calls["count"] += 1
        raise httpx.TimeoutException("timed out")

    t_res = generate_business_insight(req, _settings(), transport=httpx.MockTransport(timeout_handler))
    assert t_res.source == "template_fallback"
    assert t_res.error_code == "timeout"
    assert t_res.retryable is True
    assert calls["count"] >= 2  # retried + fallback candidate


def test_model_fallback_from_tier_override_to_default_model() -> None:
    seen_models: list[str] = []

    def handler(req: httpx.Request) -> httpx.Response:
        url = str(req.url)
        if "model-complex-test" in url:
            seen_models.append("model-complex-test")
            return httpx.Response(404, json={"error": "model not found"})
        seen_models.append("model-default-test")
        return _gemini_ok_response({"structured": _valid_structured("Recovered via default model.")})

    settings = _settings()
    assert resolve_model_candidates(settings, "complex") == [
        "model-complex-test",
        "model-default-test",
    ]
    req = AIAnalysisRequest(target="module_blueprint", context_data={"budget_inr": 200000})
    res = generate_business_insight(req, settings, transport=httpx.MockTransport(handler))

    assert seen_models == ["model-complex-test", "model-default-test"]
    assert res.source == "gemini"
    assert res.model == "model-default-test"


def test_ai_router_auth_validation_status_and_rate_limit() -> None:
    settings = _settings(gemini_api_key=None, gemini_model=None, gemini_model_complex=None)
    app = create_app(settings, enforce_config=False)

    with TestClient(app) as client:
        # Unauthenticated blocked
        assert client.get("/api/v1/ai/status").status_code == 401
        assert (
            client.post("/api/v1/ai/analyze", json={"target": "module_finance"}).status_code == 401
        )

        headers = {"Authorization": f"Bearer {_token()}"}

        # Status never leaks secrets
        st = client.get("/api/v1/ai/status", headers=headers)
        assert st.status_code == 200
        body = st.json()
        assert body["configured"] is False
        assert "fake-gemini" not in st.text

        # Invalid category / city rejected
        assert (
            client.post(
                "/api/v1/ai/analyze",
                headers=headers,
                json={"target": "stage_idea", "category_id": "invalid_cat"},
            ).status_code
            == 400
        )
        assert (
            client.post(
                "/api/v1/ai/analyze",
                headers=headers,
                json={"target": "stage_idea", "city_id": "unknown_city"},
            ).status_code
            == 400
        )

        # Rate limit enforced at 12/min
        for _ in range(12):
            ok = client.post(
                "/api/v1/ai/analyze",
                headers=headers,
                json={"target": "module_legal", "category_id": "clothing_fashion", "city_id": "rewa"},
            )
            assert ok.status_code == 200
            assert ok.json()["source"] == "template_fallback"

        limited = client.post(
            "/api/v1/ai/analyze",
            headers=headers,
            json={"target": "module_legal"},
        )
        assert limited.status_code == 429
