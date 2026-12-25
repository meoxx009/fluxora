"""Tests for user-scoped AI cache, invalidation, 2-user isolation, and malformed fallback."""

from __future__ import annotations

import json

import httpx
import pytest

from core.config import Settings
from schemas.ai import AIAnalysisRequest
from services.ai_service import (
    _build_cache_key,
    _compact_context,
    _get_cached_insight,
    _store_cached_insight,
    generate_business_insight,
    reset_ai_cache,
)


def _settings(**overrides: object) -> Settings:
    base: dict[str, object] = {
        "env": "test",
        "supabase_url": "https://example.supabase.co",
        "supabase_jwt_secret": "unit-test-secret-0123456789abcdef",
        "supabase_service_role_key": "sb_secret_unit_test",
        "gemini_api_key": "fake-key",
        "gemini_model": "model-default",
        "gemini_model_general": "model-general",
        "gemini_timeout_seconds": 8.0,
        "gemini_max_retries": 0,
        "gemini_max_output_tokens": 4096,
        "gemini_cache_ttl_seconds": 600,
    }
    base.update(overrides)
    return Settings(_env_file=None, **base)


def _ok_json(summary: str = "Grounded summary.") -> dict[str, object]:
    return {
        "candidates": [
            {
                "content": {
                    "parts": [
                        {
                            "text": json.dumps(
                                {
                                    "structured": {
                                        "business_summary": summary,
                                        "current_situation": "Saved inputs only.",
                                        "key_findings": ["Grounded finding."],
                                        "opportunities": ["Validate locally."],
                                        "risks": ["Estimates only."],
                                        "recommended_actions": ["Review numbers."],
                                        "expected_impact": "No guaranteed profit.",
                                        "next_steps": ["Check assumptions."],
                                    }
                                }
                            )
                        }
                    ]
                }
            }
        ],
        "usageMetadata": {"promptTokenCount": 50, "candidatesTokenCount": 40, "totalTokenCount": 90},
    }


@pytest.fixture(autouse=True)
def _clean_cache() -> None:
    reset_ai_cache()


def test_compact_context_strips_null_and_empty_values() -> None:
    assert _compact_context({"a": 1, "b": None, "c": "", "d": 0}) == {"a": 1, "d": 0}


def test_cache_keys_isolate_users_and_invalidate_on_input_change() -> None:
    req_a = AIAnalysisRequest(
        target="module_finance",
        idea_id="idea-1",
        category_id="snacks_cafes",
        city_id="bhopal",
        context_data={"monthlyProfit": 10000},
    )
    req_changed = AIAnalysisRequest(
        target="module_finance",
        idea_id="idea-1",
        category_id="snacks_cafes",
        city_id="bhopal",
        context_data={"monthlyProfit": 25000},
    )

    k_user_a = _build_cache_key(req_a, "user-a", ["model-general", "model-default"])
    k_user_b = _build_cache_key(req_a, "user-b", ["model-general", "model-default"])
    k_changed = _build_cache_key(req_changed, "user-a", ["model-general", "model-default"])
    k_no_user = _build_cache_key(req_a, None, ["model-general", "model-default"])

    assert k_user_a is not None
    assert k_user_b is not None
    assert k_user_a != k_user_b  # strict two-user isolation
    assert k_user_a != k_changed  # automatic invalidation on input change
    assert k_no_user is None  # never cache unscoped requests

    # Store and retrieve cache hit for user A only
    res = generate_business_insight(
        req_a,
        _settings(),
        user_id="user-a",
        transport=httpx.MockTransport(lambda _r: httpx.Response(200, json=_ok_json())),
    )
    assert res.source == "gemini"
    _store_cached_insight(k_user_a, res, 600)

    hit_a = _get_cached_insight(k_user_a, 600)
    assert hit_a is not None
    assert hit_a.cache_hit is True
    assert hit_a.usage.cache_hit is True
    assert _get_cached_insight(k_user_b, 600) is None
    assert _get_cached_insight(k_changed, 600) is None


def test_malformed_json_falls_back_to_next_configured_model() -> None:
    seen: list[str] = []

    def handler(req: httpx.Request) -> httpx.Response:
        url = str(req.url)
        if "model-general" in url:
            seen.append("model-general")
            return httpx.Response(
                200,
                json={"candidates": [{"content": {"parts": [{"text": "{truncated-json"}]}}]},
            )
        seen.append("model-default")
        return httpx.Response(200, json=_ok_json("Recovered from truncated primary JSON."))

    req = AIAnalysisRequest(target="module_finance", context_data={"monthlyProfit": 5000})
    res = generate_business_insight(req, _settings(), transport=httpx.MockTransport(handler))

    assert seen == ["model-general", "model-default"]
    assert res.source == "gemini"
    assert res.model == "model-default"
