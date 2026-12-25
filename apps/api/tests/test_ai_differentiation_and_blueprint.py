"""Regression tests for differentiated AI intelligence and 13-section Blueprint summaries."""

from __future__ import annotations

import httpx

from schemas.ai import AIAnalysisRequest
from schemas.blueprint import (
    BlueprintFinanceSection,
    BlueprintIdeaSection,
    BlueprintLegalSection,
    BlueprintRadarSection,
    BlueprintSimulationItem,
    BlueprintSimulationSection,
    BlueprintSnapshot,
    BlueprintSuppliersSection,
)
from services.ai_prompts import build_prompt_payload
from services.ai_service import PROMPT_VERSION, build_template_insight
from services.blueprint_ai import build_template_explanation, generate_blueprint_explanation


def _make_snapshot(*, out_of_date: bool = False) -> BlueprintSnapshot:
    return BlueprintSnapshot(
        generated_at="2026-12-26T00:00:00+00:00",
        idea=BlueprintIdeaSection(
            id="idea-13",
            title="Sagar Millet Cafe",
            business_type="cafe",
            city="Sagar",
            budget_inr=250000,
        ),
        finance=BlueprintFinanceSection(
            done=True,
            updated_at="2026-12-25T10:00:00+00:00",
            inputs={"sellingPriceP": 250, "unitCostC": 100},
            outputs={
                "contributionMargin": 120,
                "monthlyProfit": -4500,
                "breakEvenOrders": 310,
                "paybackMonths": None,
                "initialInvestmentI": 180000,
            },
        ),
        simulation=BlueprintSimulationSection(
            done=True,
            out_of_date=out_of_date,
            latest=BlueprintSimulationItem(
                id="sim-1",
                name="Base",
                created_at="2026-12-25T11:00:00+00:00",
                assumptions={},
                result={
                    "p10Profit": -18000,
                    "p50Profit": -4500,
                    "p90Profit": 14000,
                    "probProfitPositive": 0.38,
                },
            ),
        ),
        radar=BlueprintRadarSection(done=False),
        legal=BlueprintLegalSection(done=True, rules_total=5, rules_done=2),
        suppliers=BlueprintSuppliersSection(done=False),
    )


def test_ai_modules_produce_distinct_summaries_and_actions() -> None:
    assert PROMPT_VERSION == "v3.0-differentiated"
    targets = [
        "module_radar",
        "stage_idea",
        "module_finance",
        "module_simulator",
        "stage_ongoing",
        "module_legal",
        "module_suppliers",
        "module_blueprint",
    ]
    summaries: set[str] = set()
    situations: set[str] = set()
    for target in targets:
        req = AIAnalysisRequest(
            target=target,  # type: ignore[arg-type]
            category_id="cafe",
            city_id="sagar",
            business_stage="ongoing" if target == "stage_ongoing" else "idea",
            context_data={"title": "Test Cafe", "budget_inr": 250000},
        )
        res = build_template_insight(
            req,
            reason_label="Deterministic fallback",
            error_code="quota_exhausted",
            retryable=True,
        )
        summaries.add(res.structured.business_summary)
        situations.add(res.structured.current_situation)

    assert len(summaries) == len(targets)
    assert len(situations) == len(targets)


def test_mature_business_simulator_prompt_and_fallback_differ_from_startup() -> None:
    _, startup_prompt = build_prompt_payload(
        target="module_simulator",
        category_id="food_restaurant",
        city_id="indore",
        business_stage="idea",
        context_data={"title": "New Diner"},
        missing_fields=[],
    )
    _, mature_prompt = build_prompt_payload(
        target="module_simulator",
        category_id="food_restaurant",
        city_id="indore",
        business_stage="ongoing",
        context_data={"title": "Established Diner", "business_duration_months": 36},
        missing_fields=[],
    )
    assert "IDEA EXPLORATION" in startup_prompt
    assert "MATURE BUSINESS (>=24 months operating)" in mature_prompt
    assert "Do NOT give startup launch" in mature_prompt

    mature_fb = build_template_insight(
        AIAnalysisRequest(
            target="module_simulator",
            category_id="food_restaurant",
            city_id="indore",
            business_stage="ongoing",
            context_data={"title": "Established Diner", "business_duration_months": 36},
        ),
        reason_label="Fallback",
        error_code="quota_exhausted",
        retryable=True,
    )
    startup_fb = build_template_insight(
        AIAnalysisRequest(
            target="module_simulator",
            category_id="food_restaurant",
            city_id="indore",
            business_stage="idea",
            context_data={"title": "New Diner"},
        ),
        reason_label="Fallback",
        error_code="quota_exhausted",
        retryable=True,
    )
    assert "Mature operating stress-test" in mature_fb.structured.business_summary
    assert "Mature operating stress-test" not in startup_fb.structured.business_summary


def test_blueprint_deterministic_summary_has_all_13_sections_even_on_quota_limit() -> None:
    snap = _make_snapshot(out_of_date=True)
    direct = build_template_explanation(snap)

    expected_headings = [
        "1. Business Overview",
        "2. Opportunity Radar",
        "3. Finance Planner",
        "4. Decision Simulator",
        "5. Legal & Compliance",
        "6. Supplier Shortlist",
        "7. Completed Tasks",
        "8. Pending Tasks",
        "9. Financial Position",
        "10. Major Risks",
        "11. Recommended Improvements",
        "12. Next Steps",
        "13. Launch Readiness",
    ]
    for heading in expected_headings:
        assert heading in direct.text

    assert direct.source == "template_fallback"
    assert "out of date" in direct.text.lower()
    assert "AI enhancement optional" in direct.label

    def quota_handler(_req: httpx.Request) -> httpx.Response:
        return httpx.Response(429, json={"error": {"message": "quota exceeded"}})

    quota_res = generate_blueprint_explanation(
        snap,
        api_key="test-key",
        model="test-model",
        transport=httpx.MockTransport(quota_handler),
    )
    assert quota_res.source == "template_fallback"
    assert "quota" in quota_res.label.lower()
    assert "13. Launch Readiness" in quota_res.text
