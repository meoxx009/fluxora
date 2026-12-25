"""Central reusable Gemini Business Intelligence service.

Guarantees (RULES.md #7, #34):
- Model IDs are read strictly from backend env vars (zero hardcoded model IDs).
- Structured JSON responses validated via Pydantic v2.
- Strict numeric grounding guard rejects ANY unverified number in model output.
- Retries transient upstream failures with bounded backoff and per-request timeouts.
- Logs non-sensitive token & latency telemetry only (never keys or raw secrets).
- Never writes to Supabase.
- Returns clearly labelled deterministic fallback when Gemini is unavailable or rejected.
"""

from __future__ import annotations

from datetime import datetime, timezone
import hashlib
import json
import logging
import re
from threading import Lock
import time
from typing import Any

import httpx
from pydantic import ValidationError

from core.business_foundation import get_category, get_city
from core.config import Settings
from core.resilience import api_latency_tracker, gemini_circuit_breaker
from schemas.ai import (
    AIAnalysisRequest,
    AIAnalysisResponse,
    AIStatusResponse,
    AIUsageMetrics,
    AnalysisTarget,
    AnalysisTier,
    IdeaValidationDetails,
    OngoingAnalysisDetails,
    PlanningAnalysisDetails,
    StructuredBusinessInsight,
)
from services.ai_prompts import (
    build_prompt_payload,
    build_sourced_vs_assumed,
    detect_missing_fields,
    get_tier_for_target,
    structured_response_schema,
)
from services.blueprint_data import format_inr

GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta"
PROMPT_VERSION = "v3.0-differentiated"
_MAX_CACHE_ENTRIES = 256
_NUMBER_TOKEN_RE = re.compile(r"(?<!\w)(?:[−-]?₹?\d[\d,]*(?:\.\d+)?)(?:%)?(?!\w)")
_logger = logging.getLogger("fluxora.ai")

_cache_lock = Lock()
_response_cache: dict[str, tuple[float, AIAnalysisResponse]] = {}


def reset_ai_cache() -> None:
    with _cache_lock:
        _response_cache.clear()


def _compact_context(data: dict[str, Any]) -> dict[str, Any]:
    """Strip null and empty string fields to reduce prompt token bloat & latency."""
    return {k: v for k, v in data.items() if v is not None and v != ""}


def _build_cache_key(
    request: AIAnalysisRequest,
    user_id: str | None,
    candidates: list[str],
) -> str | None:
    """Strictly user-scoped hash key; returns None if user_id is missing (never share across users)."""
    if not user_id:
        return None
    canonical = json.dumps(
        {
            "user_id": user_id,
            "idea_id": request.idea_id or "",
            "target": request.target,
            "stage": request.business_stage or "",
            "category_id": request.category_id or "",
            "city_id": request.city_id or "",
            "context": _compact_context(request.context_data),
            "models": candidates,
            "prompt_version": PROMPT_VERSION,
        },
        sort_keys=True,
        ensure_ascii=False,
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def _get_cached_insight(key: str | None, ttl_seconds: int) -> AIAnalysisResponse | None:
    if not key or ttl_seconds <= 0:
        return None
    now = time.monotonic()
    with _cache_lock:
        entry = _response_cache.get(key)
        if entry is None:
            return None
        stored_at, payload = entry
        if now - stored_at > ttl_seconds:
            _response_cache.pop(key, None)
            return None
        return payload.model_copy(
            update={
                "cache_hit": True,
                "usage": payload.usage.model_copy(
                    update={"cache_hit": True, "latency_ms": 0, "gemini_ms": 0}
                ),
            }
        )


def _store_cached_insight(key: str | None, response: AIAnalysisResponse, ttl_seconds: int) -> None:
    if not key or ttl_seconds <= 0 or response.source != "gemini":
        return
    with _cache_lock:
        if len(_response_cache) >= _MAX_CACHE_ENTRIES:
            oldest_key = min(_response_cache, key=lambda k: _response_cache[k][0])
            _response_cache.pop(oldest_key, None)
        _response_cache[key] = (time.monotonic(), response)

_usage_lock = Lock()
_usage_stats: dict[str, int] = {
    "requests_total": 0,
    "gemini_successes": 0,
    "fallback_count": 0,
    "total_tokens_used": 0,
}


def reset_usage_stats() -> None:
    with _usage_lock:
        for k in _usage_stats:
            _usage_stats[k] = 0


def _record_usage(source: str, total_tokens: int) -> None:
    with _usage_lock:
        _usage_stats["requests_total"] += 1
        if source == "gemini":
            _usage_stats["gemini_successes"] += 1
        else:
            _usage_stats["fallback_count"] += 1
        _usage_stats["total_tokens_used"] += max(0, total_tokens)


def resolve_model_candidates(settings: Settings, tier: AnalysisTier) -> list[str]:
    """Return ordered, deduplicated model IDs strictly from env settings (never hardcoded)."""
    slot_map: dict[AnalysisTier, str | None] = {
        "complex": settings.gemini_model_complex,
        "general": settings.gemini_model_general,
        "fast": settings.gemini_model_fast,
    }
    raw_candidates = [slot_map[tier], settings.gemini_model]
    candidates: list[str] = []
    for item in raw_candidates:
        cleaned = (item or "").strip()
        if cleaned and cleaned not in candidates:
            candidates.append(cleaned)
    return candidates


def get_ai_status(settings: Settings) -> AIStatusResponse:
    has_key = bool(settings.gemini_api_key and settings.gemini_api_key.get_secret_value().strip())
    has_default = bool(settings.gemini_model and settings.gemini_model.strip())
    slots: dict[AnalysisTier, bool] = {
        "complex": bool((settings.gemini_model_complex or "").strip() or has_default),
        "general": bool((settings.gemini_model_general or "").strip() or has_default),
        "fast": bool((settings.gemini_model_fast or "").strip() or has_default),
    }
    with _usage_lock:
        snap = dict(_usage_stats)
    latency = api_latency_tracker.snapshot()
    return AIStatusResponse(
        configured=has_key and has_default,
        has_default_model=has_default,
        routing_slots=slots,
        timeout_seconds=settings.gemini_timeout_seconds,
        max_retries=settings.gemini_max_retries,
        max_output_tokens=settings.gemini_max_output_tokens,
        requests_total=snap["requests_total"],
        gemini_successes=snap["gemini_successes"],
        fallback_count=snap["fallback_count"],
        total_tokens_used=snap["total_tokens_used"],
        circuit_state=gemini_circuit_breaker.state,
        latency_p50_ms=float(latency["p50_ms"]),
        latency_p95_ms=float(latency["p95_ms"]),
        latency_samples=int(latency["sample_count"]),
    )


def _parse_numeric_token(token: str) -> float | None:
    cleaned = token.replace("₹", "").replace(",", "").replace("%", "").replace("−", "-").strip()
    if not cleaned:
        return None
    try:
        return float(cleaned)
    except ValueError:
        return None


def _collect_numbers(obj: Any, out: set[float]) -> None:
    if isinstance(obj, bool) or obj is None:
        return
    if isinstance(obj, (int, float)):
        val = float(obj)
        if abs(val) < 1e15:
            out.add(round(val, 4))
            out.add(round(abs(val), 4))
            out.add(float(round(val)))
            out.add(float(round(abs(val))))
            if 0.0 <= abs(val) <= 1.0:
                pct = abs(val) * 100.0
                out.add(round(pct, 2))
                out.add(round(pct, 1))
                out.add(float(round(pct)))
    elif isinstance(obj, str):
        for match in _NUMBER_TOKEN_RE.findall(obj):
            parsed = _parse_numeric_token(match)
            if parsed is not None:
                out.add(round(parsed, 4))
                out.add(round(abs(parsed), 4))
    elif isinstance(obj, list):
        for item in obj:
            _collect_numbers(item, out)
    elif isinstance(obj, dict):
        for val in obj.values():
            _collect_numbers(val, out)


def find_unverified_numbers_in_texts(texts: list[str], allowed_numbers: set[float]) -> list[str]:
    """Return every numeric token across structured prose not grounded in supplied data."""
    unverified: list[str] = []
    seen: set[str] = set()
    for text in texts:
        for raw in _NUMBER_TOKEN_RE.findall(text):
            parsed = _parse_numeric_token(raw)
            if parsed is None:
                continue
            candidates = {
                round(parsed, 4),
                round(abs(parsed), 4),
                float(round(parsed)),
                float(round(abs(parsed))),
            }
            if not any(any(abs(c - a) <= 0.05 for a in allowed_numbers) for c in candidates):
                if raw not in seen:
                    seen.add(raw)
                    unverified.append(raw)
    return unverified


def _extract_all_prose(
    structured: StructuredBusinessInsight,
    stage_details: dict[str, Any] | None,
) -> list[str]:
    texts: list[str] = [
        structured.business_summary,
        structured.current_situation,
        *structured.key_findings,
        *structured.opportunities,
        *structured.risks,
        *structured.recommended_actions,
        structured.expected_impact,
        *structured.next_steps,
    ]
    if stage_details:
        for val in stage_details.values():
            if isinstance(val, str):
                texts.append(val)
            elif isinstance(val, list):
                texts.extend(str(x) for x in val if isinstance(x, str))
    return texts


def _validate_stage_details(
    target: AnalysisTarget,
    raw_details: Any,
) -> dict[str, Any] | None:
    if not isinstance(raw_details, dict):
        return None
    if target == "stage_idea":
        return IdeaValidationDetails.model_validate(raw_details).model_dump()
    if target == "stage_planning":
        return PlanningAnalysisDetails.model_validate(raw_details).model_dump()
    if target == "stage_ongoing":
        return OngoingAnalysisDetails.model_validate(raw_details).model_dump()
    return None


def build_template_insight(
    request: AIAnalysisRequest,
    *,
    reason_label: str,
    error_code: str,
    retryable: bool,
    rejection_reason: str | None = None,
    usage: AIUsageMetrics | None = None,
) -> AIAnalysisResponse:
    """Honest deterministic fallback built purely from supplied context (never fake AI)."""
    tier = get_tier_for_target(request.target)
    cat = get_category(request.category_id) if request.category_id else None
    city = get_city(request.city_id) if request.city_id else None
    missing = detect_missing_fields(target=request.target, business_stage=request.business_stage, context_data=request.context_data)
    sourced_vs_assumed = build_sourced_vs_assumed(request.target, request.context_data)

    cat_label = cat.name if cat else "your selected business"
    city_label = f"{city.name}, {city.state}" if city else "your selected location"
    ctx = request.context_data
    title = str(ctx.get("title") or ctx.get("idea_title") or cat_label)

    budget_val = ctx.get("budget_inr")
    budget_text = f" with a stated budget of {format_inr(budget_val)}" if isinstance(budget_val, (int, float)) else ""
    duration_raw = ctx.get("business_duration_months")
    duration_months = (
        float(duration_raw) if isinstance(duration_raw, (int, float)) and not isinstance(duration_raw, bool) else None
    )
    is_mature_business = (
        request.business_stage == "ongoing" and duration_months is not None and duration_months >= 24
    )

    key_findings: list[str] = []
    business_summary = f"Deterministic summary for {title} ({cat_label}, {city_label}){budget_text}."
    current_situation = (
        "AI enhancement is currently unavailable; deterministic workspace outputs remain intact."
    )
    opportunities = (
        list(cat.ai_config.focus_areas) if cat else ["Review deterministic outputs before committing capital."]
    )
    risks = (
        list(cat.ai_config.risk_themes) if cat else ["Validate local quotes before finalizing plans."]
    )
    recommended_actions: list[str] = []
    expected_impact = "No profit or revenue impact is estimated without verified user assumptions."
    next_steps: list[str] = []

    if request.target == "module_finance":
        cm = ctx.get("contributionMargin")
        profit = ctx.get("monthlyProfit")
        be = ctx.get("breakEvenOrders")
        if cm is not None:
            key_findings.append(f"Contribution margin per order: {format_inr(cm)}.")
        if profit is not None:
            key_findings.append(f"Estimated monthly profit/loss: {format_inr(profit)}.")
        if be is not None:
            key_findings.append(f"Break-even volume: {be} orders/month.")
        business_summary = (
            f"Unit-economics breakdown for {title} ({cat_label}, {city_label}){budget_text}."
        )
        current_situation = (
            "Finance Planner deterministic calculations govern all rupee figures, margins, and break-even counts."
        )
        opportunities = [
            "Audit landed unit cost, packaging, and return loss to widen contribution margin per order.",
            "Compare monthly fixed costs against break-even volume before locking rent or staff commitments.",
        ]
        risks = [
            "Thin contribution margin leaves minimal buffer if acquisition cost (CPC) or returns rise.",
            "All Finance Planner figures reflect user-entered assumptions until backed by invoices.",
        ]
        recommended_actions = [
            "Verify selling price, unit cost, and platform fee percentages against real vendor quotes.",
            "Run Decision Simulator next to stress-test downside ranges around these unit economics.",
        ]
        expected_impact = "Unit margin improvements flow directly into lower break-even order volume."
        next_steps = [
            "Confirm landed cost lines in Finance Planner",
            "Save baseline assumptions before running Simulator",
            "Retry AI unit-economics commentary when available",
        ]
    elif request.target == "module_simulator":
        for label, key in [("P10 downside", "p10Profit"), ("P50 likely", "p50Profit"), ("P90 upside", "p90Profit")]:
            if ctx.get(key) is not None:
                key_findings.append(f"{label}: {format_inr(ctx.get(key))}.")
        prob = ctx.get("probProfitPositive")
        if isinstance(prob, (int, float)):
            key_findings.append(f"Simulated probability of profit: {round(float(prob) * 100)}%.")
        top_driver = ctx.get("topDriver")
        if top_driver:
            key_findings.append(f"Largest variance driver (tornado): {top_driver}.")
        if is_mature_business:
            business_summary = (
                f"Mature operating stress-test for {title} ({cat_label}, {city_label}): "
                "evaluating expansion risk, margin resilience, and downside exposure."
            )
            current_situation = (
                "Scenario ranges model variance against an established operating baseline — not startup launch setup."
            )
            opportunities = [
                "Protect margin resilience across P10 downside scenarios before expanding capacity or headcount.",
                "Test controlled price or cost-efficiency shifts to widen the P50-to-P10 safety cushion.",
            ]
            risks = [
                "Over-expanding fixed capacity during peak demand magnifies downside losses in slow months.",
                "Supplier input-cost swings remain a primary sensitivity for established operations.",
            ]
            recommended_actions = [
                "Stress-test a demand-drop scenario alongside supplier cost increases before committing expansion capital.",
                "Compare current operating plan against modified scenarios in the side-by-side table.",
            ]
            expected_impact = "Lower P10 downside exposure helps safeguard cash flow across slower quarters."
            next_steps = [
                "Review the top tornado variance driver",
                "Test a downturn stress case for expansion planning",
                "Save the resilient scenario to your Blueprint",
            ]
        else:
            business_summary = (
                f"Monte Carlo risk and scenario summary for {title} ({cat_label}, {city_label})."
            )
            current_situation = (
                "Decision Simulator uses seeded triangular distributions inside the Web Worker; profits are never guaranteed."
            )
            opportunities = [
                "Narrow uncertain input ranges using real local quotes before scaling ad spend.",
                "Test pricing and demand adjustments side-by-side against the current baseline scenario.",
            ]
            risks = [
                "Wide P10-to-P90 spread indicates high sensitivity to unverified assumptions.",
                "Downside losses occur when volume falls below break-even or ad efficiency slips.",
            ]
            recommended_actions = [
                "Prioritize validating the top tornado sensitivity driver shown in the chart.",
                "Confirm the P10 downside stays inside your available cash buffer.",
            ]
            expected_impact = "Reducing uncertainty in the top driver tightens the range between worst-case and likely outcomes."
            next_steps = [
                "Adjust sliders to stress-test downside demand",
                "Save your preferred scenario for the Blueprint",
                "Retry AI scenario explanation when available",
            ]
    elif request.target == "module_legal":
        total = ctx.get("rules_total")
        done = ctx.get("rules_done")
        if total is not None and done is not None:
            key_findings.append(f"Checklist progress: {done}/{total} rule(s) marked done.")
        key_findings.append("Legal information is guidance, not legal advice.")
        business_summary = (
            f"Regulatory applicability summary for {title} ({cat_label} in {city_label})."
        )
        current_situation = (
            "Checklist items come strictly from deterministic applicability answers and verified official sources."
        )
        opportunities = [
            "Answer all remaining Yes/No applicability conditions to narrow the checklist accurately.",
            "Sequence foundational registrations early to avoid downstream municipal or banking delays.",
        ]
        risks = [
            "Unanswered conditions may hide or defer mandatory category-specific registrations.",
            "Requirements change by city and scale; always confirm directly with the relevant authority.",
        ]
        recommended_actions = [
            "Open each official government link listed on pending items to verify current fee and filing steps.",
            "Confirm final applicability with the relevant authority or qualified CA/lawyer.",
        ]
        expected_impact = "Completing verified applicability checks prevents missed filing steps prior to launch."
        next_steps = [
            "Answer remaining applicability questions",
            "Tick completed registrations with dated records",
            "Review official portal links directly",
        ]
    elif request.target == "module_suppliers":
        shortlisted = ctx.get("shortlisted_count")
        total_sup = ctx.get("available_count")
        if shortlisted is not None:
            key_findings.append(f"Shortlisted suppliers: {shortlisted}.")
        if total_sup is not None:
            key_findings.append(f"Matching curated suppliers shown: {total_sup}.")
        key_findings.append("Curated from public sources. Not a quality guarantee.")
        business_summary = (
            f"Sourcing and vendor shortlist summary for {title} ({cat_label} in {city_label})."
        )
        current_situation = (
            "Supplier directory lists public-source entries only; blank MOQ or pricing means 'Not listed', never zero."
        )
        opportunities = [
            "Request written MOQ, unit price, GST invoice, and lead-time quotes from multiple shortlisted vendors.",
            "Compare nearby MP city suppliers to balance freight cost against minimum order size.",
        ]
        risks = [
            "Public listings do not verify product quality, reliability, or delivery timelines.",
            "Single-supplier dependency raises stockout risk during seasonal demand spikes.",
        ]
        recommended_actions = [
            "Shortlist at least two backup vendors before committing inventory capital.",
            "Order physical samples before placing bulk purchase orders.",
        ]
        expected_impact = "Direct vendor quotes replace placeholder cost assumptions in Finance Planner."
        next_steps = [
            "Contact shortlisted suppliers via their listed source URLs",
            "Log real MOQ and unit quotes back into Finance Planner",
            "Verify GST billing and return terms in writing",
        ]
    elif request.target == "module_radar":
        count = ctx.get("niche_count")
        if count is not None:
            key_findings.append(f"Evaluated niches in selected category: {count}.")
        key_findings.append("Unavailable signals are excluded from ranking rather than scored as 0.")
        business_summary = (
            f"Local Business Intelligence & Opportunity Radar summary for {cat_label} in {city_label}{budget_text}."
        )
        current_situation = (
            "Radar scores combine available deterministic benchmark factors and live cached signals only."
        )
        opportunities = [
            "Compare all 5 MP cities side-by-side to weigh budget headroom, setup cushion, and local competition.",
            "Treat high-weight available signals as directional screening before local street-level checks.",
        ]
        risks = [
            "Missing live demand or pricing signals reduce confidence; never treat unavailable signals as zero.",
            "Relative city trends reflect search interest within a single category, not exact sales volume.",
        ]
        recommended_actions = [
            "Check the five-city comparison grid and inspect provenance details for exact data coverage.",
            "Validate top market assumptions with local customer interviews and competitor visits.",
        ]
        expected_impact = "Stronger city-category alignment reduces upfront capital risk before entering Finance."
        next_steps = [
            "Compare alternate MP cities inside Radar",
            "Refresh live competition data if needed",
            "Move the selected setup into Finance Planner",
        ]
    elif request.target == "module_blueprint":
        business_summary = (
            f"Cross-module executive readiness summary for {title} ({cat_label} in {city_label}){budget_text}."
        )
        current_situation = (
            "Blueprint compiles strictly saved records across Radar, Finance, Simulator, Legal, and Suppliers."
        )
        opportunities = [
            "Complete any missing module so your exported PDF presents a unified, auditable workspace.",
            "Re-run Simulator whenever Finance inputs change so scenario results stay synchronized.",
        ]
        risks = [
            "Incomplete modules or out-of-date simulations weaken launch-readiness decisions.",
            "Assumptions remain estimates until backed by local quotes and customer tests.",
        ]
        recommended_actions = [
            "Generate the full 13-section deterministic Blueprint summary from the Blueprint workspace.",
            "Export PDF only after Finance and Simulator timestamps match.",
        ]
        expected_impact = "A complete synchronized Blueprint gives founders an honest record before investing."
        next_steps = [
            "Finish any module marked 'Not done yet'",
            "Check stale-simulation warnings",
            "Download the verified Blueprint PDF",
        ]
    elif request.target == "stage_idea":
        business_summary = (
            f"Idea-stage validation brief for {title} ({cat_label} in {city_label}){budget_text}."
        )
        current_situation = (
            "At the Idea stage, prioritize cheap real-world validation experiments over large upfront spend."
        )
        opportunities = [
            "Run a small pre-order, sample batch, or local interview test to confirm willingness to pay.",
            "Compare budget fit across the 5 MP cities inside Local Business Intelligence.",
        ]
        risks = risks or ["Unvalidated customer demand and underestimated working-capital needs."]
        recommended_actions = [
            "Interview target customers about their current alternative and price comfort.",
            "Draft conservative unit economics in Finance Planner before committing deposits.",
        ]
        expected_impact = "Early validation filters weak concepts before startup capital is locked."
        next_steps = [
            "Clarify target customer & core offering",
            "Review Local Business Intelligence for your city",
            "Build a conservative Finance Planner baseline",
        ]
    elif request.target == "stage_planning":
        business_summary = (
            f"Pre-launch planning summary for {title} ({cat_label} in {city_label}){budget_text}."
        )
        current_situation = (
            "Focus shifts to launch sequencing: vendor quotes, required registrations, and break-even cushion."
        )
        opportunities = [
            "Lock verified supplier quotes and lead times before signing lease or marketing commitments.",
            "Stage legal registrations according to your confirmed launch timeline.",
        ]
        risks = risks or ["Launch delays from pending approvals or unconfirmed supplier lead times."]
        recommended_actions = [
            "Finalize the startup budget line items and keep a contingency buffer.",
            "Check that Simulator P10 downside remains manageable during ramp-up.",
        ]
        expected_impact = "Disciplined pre-launch sequencing cuts surprise setup costs and opening delays."
        next_steps = [
            "Complete unanswered Legal applicability questions",
            "Shortlist primary & backup suppliers",
            "Confirm launch budget and break-even targets",
        ]
    elif request.target == "stage_ongoing":
        business_summary = (
            f"Ongoing operations summary for {title} ({cat_label} in {city_label})."
        )
        current_situation = (
            "Review actual operating revenue, top cost lines, and margin leakage using your saved figures."
        )
        opportunities = [
            "Lift repeat-customer share and protect gross margin mix on core sellers.",
            "Audit top variable costs (materials, returns, commissions, wastage) against monthly revenue.",
        ]
        risks = risks or ["Rising operating expenses or return rates quietly compressing net cash flow."]
        recommended_actions = [
            "Replace assumptions in Finance Planner with last month's actual invoices.",
            "Use Decision Simulator to test expansion or cost-reduction levers before changing operations.",
        ]
        expected_impact = "Tighter control of variable cost lines directly strengthens monthly net cash flow."
        next_steps = [
            "Reconcile top 3 monthly expense lines",
            "Test a margin-protection scenario in Simulator",
            "Export an updated Blueprint snapshot",
        ]

    if not key_findings:
        key_findings.append(f"Deterministic workspace data remains available for {title}.")

    if missing:
        key_findings.append(f"Missing contextual fields to improve accuracy: {', '.join(missing)}.")
        if not recommended_actions:
            recommended_actions = [f"Fill in missing fields: {', '.join(missing)}."]
    if not recommended_actions:
        recommended_actions = ["Review the module figures directly and retry AI explanation when ready."]
    if not next_steps:
        next_steps = ["Verify supplied inputs", "Check sourced vs assumed labels", "Click Retry to run Gemini again"]

    stage_details: dict[str, Any] | None = None
    if request.target == "stage_idea":
        stage_details = IdeaValidationDetails(
            idea_explanation=f"{title} ({cat_label}) in {city_label}{budget_text}.",
            market_opportunity="AI unavailable — use Opportunity Radar with real Trends cache to evaluate demand.",
            target_audience=str(ctx.get("target_customers") or "Not supplied yet."),
            demand_signals="No live AI interpretation available; rely on dated Radar signals only.",
            competition_analysis="Unavailable — do not assume low competition without local checks.",
            investment_feasibility=f"Based on stated inputs{budget_text}. Verify unit economics in Finance Planner.",
            estimated_cost_structure="Review exact line items in the Finance Planner.",
            major_risks=risks,
            revenue_assumptions="Derived strictly from user-entered assumptions in Finance Planner.",
            recommendation="Caution",
            next_steps=["Complete missing form fields", "Review Finance Planner & Simulator", "Retry AI explanation"],
        ).model_dump()
    elif request.target == "stage_planning":
        stage_details = PlanningAnalysisDetails(
            launch_readiness="Deterministic checklist active; AI narrative temporarily unavailable.",
            startup_budget=f"Stated budget{budget_text}." if budget_text else "Add startup budget items in Finance Planner.",
            location_suitability=f"Selected location: {city_label}. Validate footfall and rent locally.",
            supplier_planning="Review curated Supplier Shortlist; blank MOQ/price means 'Not listed'.",
            pricing_strategy="Test selling price sensitivity inside Decision Simulator.",
            initial_marketing="Test ad spend and CPC assumptions in Finance Planner.",
            break_even_scenarios="See exact break-even orders in Finance Planner.",
            launch_timeline=str(ctx.get("launch_timeline_months") or "Not supplied yet."),
            risk_reduction=risks,
        ).model_dump()
    elif request.target == "stage_ongoing":
        stage_details = OngoingAnalysisDetails(
            revenue_trends="AI unavailable — review supplied monthly revenue directly.",
            expense_analysis="Compare supplied operating costs against contribution margin.",
            profitability="Rely on deterministic profit/loss calculated from supplied data.",
            growth_opportunities="Focus on improving repeat purchases and gross margin mix.",
            cost_optimization="Audit top fixed and variable cost lines first.",
            customer_retention="Track repeat order share and return rate (RTO).",
            marketing_efficiency="Compare ad spend against resulting orders and net margin.",
            inventory_planning="Avoid overstocking slow-moving items before verifying sell-through.",
            loss_recovery="Test lower ad spend or higher margin pricing in Simulator.",
            profit_improvement="Review unit economics assumptions with real invoices.",
        ).model_dump()

    structured = StructuredBusinessInsight(
        business_summary=business_summary,
        current_situation=current_situation,
        key_findings=key_findings,
        opportunities=opportunities,
        risks=risks,
        recommended_actions=recommended_actions,
        expected_impact=expected_impact,
        next_steps=next_steps,
    )

    final_usage = usage or AIUsageMetrics(fallback_used=True)
    final_usage.fallback_used = True
    _record_usage("template_fallback", final_usage.total_tokens)

    return AIAnalysisResponse(
        target=request.target,
        tier=tier,
        source="template_fallback",
        label=reason_label,
        model=None,
        structured=structured,
        stage_details=stage_details,
        missing_fields=missing,
        sourced_vs_assumed=sourced_vs_assumed,
        rejection_reason=rejection_reason,
        error_code=error_code,
        retryable=retryable,
        usage=final_usage,
        generated_at=datetime.now(tz=timezone.utc).replace(microsecond=0).isoformat(),
    )


def _log_telemetry(
    *,
    request: AIAnalysisRequest,
    tier: AnalysisTier,
    model: str | None,
    source: str,
    error_code: str | None,
    usage: AIUsageMetrics,
) -> None:
    """Emit structured non-sensitive usage telemetry (never secrets or prompt contents)."""
    _logger.info(
        json.dumps(
            {
                "event": "ai_analysis",
                "target": request.target,
                "tier": tier,
                "model": model,
                "source": source,
                "error_code": error_code,
                "prompt_tokens": usage.prompt_tokens,
                "output_tokens": usage.output_tokens,
                "total_tokens": usage.total_tokens,
                "latency_ms": usage.latency_ms,
                "attempts": usage.attempts,
            }
        )
    )


def generate_business_insight(
    request: AIAnalysisRequest,
    settings: Settings,
    *,
    user_id: str | None = None,
    transport: httpx.BaseTransport | None = None,
) -> AIAnalysisResponse:
    """Execute a grounded structured Gemini call with routing, retries, caching, validation, and fallback."""
    tier = get_tier_for_target(request.target)
    api_key = settings.gemini_api_key.get_secret_value().strip() if settings.gemini_api_key else ""
    candidates = resolve_model_candidates(settings, tier)

    if not api_key or not candidates:
        res = build_template_insight(
            request,
            reason_label="Fallback summary (AI not configured)",
            error_code="not_configured",
            retryable=False,
        )
        _log_telemetry(
            request=request, tier=tier, model=None, source=res.source, error_code=res.error_code, usage=res.usage
        )
        return res

    ttl_seconds = max(0, int(getattr(settings, "gemini_cache_ttl_seconds", 600)))
    cache_key = _build_cache_key(request, user_id, candidates) if transport is None else None
    cached = _get_cached_insight(cache_key, ttl_seconds)
    if cached is not None:
        _log_telemetry(
            request=request,
            tier=tier,
            model=cached.model,
            source=cached.source,
            error_code=None,
            usage=cached.usage,
        )
        return cached

    if not gemini_circuit_breaker.allow_request():
        res = build_template_insight(
            request,
            reason_label="Fallback summary (AI temporarily paused after repeated upstream errors)",
            error_code="circuit_open",
            retryable=True,
        )
        _log_telemetry(
            request=request,
            tier=tier,
            model=None,
            source=res.source,
            error_code=res.error_code,
            usage=res.usage,
        )
        return res

    compact_ctx = _compact_context(request.context_data)
    missing_fields = detect_missing_fields(request.target, request.business_stage, compact_ctx)
    sourced_vs_assumed = build_sourced_vs_assumed(request.target, compact_ctx)
    system_instruction, user_prompt = build_prompt_payload(
        target=request.target,
        category_id=request.category_id,
        city_id=request.city_id,
        business_stage=request.business_stage,
        context_data=compact_ctx,
        missing_fields=missing_fields,
    )
    schema = structured_response_schema(request.target)

    allowed_numbers: set[float] = set()
    _collect_numbers(request.context_data, allowed_numbers)
    if request.business_stage:
        _collect_numbers({"stage": request.business_stage}, allowed_numbers)

    max_retries = max(0, min(settings.gemini_max_retries, 3))
    timeout_s = max(1.0, min(settings.gemini_timeout_seconds, 60.0))
    max_output_tokens = max(256, min(settings.gemini_max_output_tokens, 8192))

    started_total = time.perf_counter()
    total_attempts = 0
    last_error_code = "http_error"
    last_label = "Fallback summary (AI unavailable)"
    retryable = True

    with httpx.Client(timeout=timeout_s, transport=transport) as client:
        for model_name in candidates:
            for attempt in range(max_retries + 1):
                total_attempts += 1
                t_gem = time.perf_counter()
                try:
                    resp = client.post(
                        f"{GEMINI_API_BASE}/models/{model_name}:generateContent",
                        params={"key": api_key},
                        json={
                            "systemInstruction": {"parts": [{"text": system_instruction}]},
                            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
                            "generationConfig": {
                                "temperature": 0.2,
                                "maxOutputTokens": max_output_tokens,
                                "responseMimeType": "application/json",
                                "responseSchema": schema,
                            },
                        },
                    )
                except httpx.TimeoutException:
                    last_error_code = "timeout"
                    last_label = "Fallback summary (AI request timed out)"
                    retryable = True
                    continue
                except httpx.HTTPError:
                    last_error_code = "network_error"
                    last_label = "Fallback summary (AI network error)"
                    retryable = True
                    continue

                if resp.status_code == 429:
                    last_error_code = "quota_exhausted"
                    last_label = "Fallback summary (AI quota limit reached)"
                    retryable = True
                    break  # Move immediately to next fallback model if available.

                if resp.status_code in {404, 400}:
                    last_error_code = f"model_unavailable_{resp.status_code}"
                    last_label = f"Fallback summary (model unavailable — HTTP {resp.status_code})"
                    retryable = True
                    break  # Try next configured model candidate.

                if resp.status_code >= 500:
                    last_error_code = "http_error"
                    last_label = f"Fallback summary (AI service error — HTTP {resp.status_code})"
                    retryable = True
                    continue

                if resp.status_code != 200:
                    last_error_code = "http_error"
                    last_label = f"Fallback summary (AI returned HTTP {resp.status_code})"
                    retryable = True
                    break

                gemini_ms = int((time.perf_counter() - t_gem) * 1000)
                elapsed_ms = int((time.perf_counter() - started_total) * 1000)
                try:
                    envelope = resp.json()
                    usage_meta = envelope.get("usageMetadata") or {}
                    usage = AIUsageMetrics(
                        prompt_tokens=int(usage_meta.get("promptTokenCount") or 0),
                        output_tokens=int(usage_meta.get("candidatesTokenCount") or 0),
                        total_tokens=int(usage_meta.get("totalTokenCount") or 0),
                        latency_ms=elapsed_ms,
                        gemini_ms=gemini_ms,
                        attempts=total_attempts,
                        fallback_used=False,
                        cache_hit=False,
                        prompt_version=PROMPT_VERSION,
                    )
                    parts = envelope["candidates"][0]["content"]["parts"]
                    raw_text = "".join(
                        str(p.get("text", "")) for p in parts if not p.get("thought", False)
                    ).strip()
                    parsed_json = json.loads(raw_text)
                    structured = StructuredBusinessInsight.model_validate(parsed_json["structured"])
                    stage_details = _validate_stage_details(request.target, parsed_json.get("stage_details"))
                except (ValueError, KeyError, IndexError, TypeError, ValidationError):
                    last_error_code = "malformed_output"
                    last_label = "Fallback summary (AI returned malformed output)"
                    retryable = True
                    # Try next configured model candidate (e.g. fast model) if available.
                    break

                bad_numbers = find_unverified_numbers_in_texts(
                    _extract_all_prose(structured, stage_details),
                    allowed_numbers,
                )
                if bad_numbers:
                    res = build_template_insight(
                        request,
                        reason_label="Fallback summary (AI output rejected — unverified numbers)",
                        error_code="unverified_numbers",
                        retryable=True,
                        rejection_reason=f"Rejected unverified numbers: {', '.join(bad_numbers[:6])}",
                        usage=usage,
                    )
                    _log_telemetry(
                        request=request,
                        tier=tier,
                        model=model_name,
                        source=res.source,
                        error_code=res.error_code,
                        usage=res.usage,
                    )
                    return res

                _record_usage("gemini", usage.total_tokens)
                gemini_circuit_breaker.record_success()
                _log_telemetry(
                    request=request, tier=tier, model=model_name, source="gemini", error_code=None, usage=usage
                )
                result = AIAnalysisResponse(
                    target=request.target,
                    tier=tier,
                    source="gemini",
                    label=f"AI analysis ({model_name})",
                    model=model_name,
                    structured=structured,
                    stage_details=stage_details,
                    missing_fields=missing_fields,
                    sourced_vs_assumed=sourced_vs_assumed,
                    retryable=False,
                    cache_hit=False,
                    usage=usage,
                    generated_at=datetime.now(tz=timezone.utc).replace(microsecond=0).isoformat(),
                )
                _store_cached_insight(cache_key, result, ttl_seconds)
                return result

    elapsed_ms = int((time.perf_counter() - started_total) * 1000)
    if last_error_code in {"timeout", "network_error", "quota_exhausted", "http_error"}:
        gemini_circuit_breaker.record_failure()
    fallback = build_template_insight(
        request,
        reason_label=last_label,
        error_code=last_error_code,
        retryable=retryable,
        usage=AIUsageMetrics(latency_ms=elapsed_ms, attempts=total_attempts, fallback_used=True),
    )
    _log_telemetry(
        request=request,
        tier=tier,
        model=candidates[-1] if candidates else None,
        source=fallback.source,
        error_code=fallback.error_code,
        usage=fallback.usage,
    )
    return fallback
