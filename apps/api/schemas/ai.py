"""Pydantic v2 schemas for auth account endpoints and contextual Gemini AI intelligence."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

AnalysisTarget = Literal[
    "stage_idea",
    "stage_planning",
    "stage_ongoing",
    "module_radar",
    "module_finance",
    "module_simulator",
    "module_legal",
    "module_suppliers",
    "module_blueprint",
]
AnalysisTier = Literal["complex", "general", "fast"]
AIProvenance = Literal["gemini", "template_fallback"]
BusinessStage = Literal["idea", "planning", "ongoing"]
IdeaRecommendation = Literal["Go", "Caution", "Reconsider"]


class MeResponse(BaseModel):
    id: str
    email: str | None


class DeleteAccountRequest(BaseModel):
    confirmation: str = Field(..., min_length=1, max_length=32)


class DeleteAccountResponse(BaseModel):
    deleted: bool
    user_id: str


class GeminiSmokeResponse(BaseModel):
    ok: bool
    model: str
    latency_ms: int
    error: str | None = None
    available_models: list[str] | None = None


class StructuredBusinessInsight(BaseModel):
    """Canonical 8-section structured business intelligence output."""

    business_summary: str = Field(min_length=1)
    current_situation: str = Field(min_length=1)
    key_findings: list[str] = Field(default_factory=list)
    opportunities: list[str] = Field(default_factory=list)
    risks: list[str] = Field(default_factory=list)
    recommended_actions: list[str] = Field(default_factory=list)
    expected_impact: str = Field(min_length=1)
    next_steps: list[str] = Field(default_factory=list)


class IdeaValidationDetails(BaseModel):
    """Structured stage details for IDEA-stage validation."""

    idea_explanation: str = ""
    market_opportunity: str = ""
    target_audience: str = ""
    demand_signals: str = ""
    competition_analysis: str = ""
    investment_feasibility: str = ""
    estimated_cost_structure: str = ""
    major_risks: list[str] = Field(default_factory=list)
    revenue_assumptions: str = ""
    recommendation: IdeaRecommendation = "Caution"
    next_steps: list[str] = Field(default_factory=list)


class PlanningAnalysisDetails(BaseModel):
    """Structured stage details for PLANNING-stage launch prep."""

    launch_readiness: str = ""
    startup_budget: str = ""
    location_suitability: str = ""
    supplier_planning: str = ""
    pricing_strategy: str = ""
    initial_marketing: str = ""
    break_even_scenarios: str = ""
    launch_timeline: str = ""
    risk_reduction: list[str] = Field(default_factory=list)


class OngoingAnalysisDetails(BaseModel):
    """Structured stage details for ONGOING business review."""

    revenue_trends: str = ""
    expense_analysis: str = ""
    profitability: str = ""
    growth_opportunities: str = ""
    cost_optimization: str = ""
    customer_retention: str = ""
    marketing_efficiency: str = ""
    inventory_planning: str = ""
    loss_recovery: str = ""
    profit_improvement: str = ""


class AIUsageMetrics(BaseModel):
    """Non-sensitive token & execution metrics for observability."""

    prompt_tokens: int = 0
    output_tokens: int = 0
    total_tokens: int = 0
    latency_ms: int = 0
    gemini_ms: int = 0
    attempts: int = 0
    fallback_used: bool = False
    cache_hit: bool = False
    prompt_version: str = "v2.0"


class AIAnalysisRequest(BaseModel):
    """Contextual AI request — never a chatbot prompt, always tied to a module or stage."""

    target: AnalysisTarget
    idea_id: str | None = Field(default=None, max_length=100)
    category_id: str | None = Field(default=None, max_length=64)
    city_id: str | None = Field(default=None, max_length=64)
    business_stage: BusinessStage | None = None
    context_data: dict[str, Any] = Field(default_factory=dict)


class AIAnalysisResponse(BaseModel):
    """Grounded structured insight (or clearly labelled honest fallback)."""

    target: AnalysisTarget
    tier: AnalysisTier
    source: AIProvenance
    label: str
    model: str | None = None
    structured: StructuredBusinessInsight
    stage_details: dict[str, Any] | None = None
    missing_fields: list[str] = Field(default_factory=list)
    sourced_vs_assumed: list[str] = Field(default_factory=list)
    rejection_reason: str | None = None
    error_code: str | None = None
    retryable: bool = False
    cache_hit: bool = False
    usage: AIUsageMetrics = Field(default_factory=AIUsageMetrics)
    generated_at: str


class AIStatusResponse(BaseModel):
    """Safe runtime status (never exposes keys or secret values)."""

    configured: bool
    has_default_model: bool
    routing_slots: dict[AnalysisTier, bool]
    timeout_seconds: float
    max_retries: int
    max_output_tokens: int
    requests_total: int
    gemini_successes: int
    fallback_count: int
    total_tokens_used: int
    circuit_state: str = "closed"
    latency_p50_ms: float = 0.0
    latency_p95_ms: float = 0.0
    latency_samples: int = 0
