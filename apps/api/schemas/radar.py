"""Pydantic v2 schemas for Opportunity Radar (/api/v1/radar)."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

RadarCategory = Literal["cosmetics", "apparel", "food"]
RadarSignalKey = Literal[
    "search_interest",
    "competition_gap",
    "budget_fit",
    "supplier_availability",
    "price_headroom",
    "social_buzz",
]
SignalStatus = Literal["live", "cached", "assumption", "unavailable"]
ConfidenceLevel = Literal["high", "medium", "low", "none"]


class RadarRunRequest(BaseModel):
    idea_id: str = Field(min_length=1, max_length=100)
    category: RadarCategory | None = None


class RadarSignalResult(BaseModel):
    key: RadarSignalKey
    label: str
    weight: int
    status: SignalStatus
    score: int | None = None
    included_in_ranking: bool = False
    fetched_at: str | None = None
    stale: bool = False
    note: str
    matched_suppliers_count: int | None = None


class NicheRadarResult(BaseModel):
    slug: str
    title: str
    category: RadarCategory
    trends_keyword: str
    supplier_keywords: list[str]
    min_viable_budget_inr: int
    recommended_budget_inr: int
    rationale: str
    risks: list[str]
    validation_steps: list[str]
    rank: int | None = None
    opportunity_score: int | None = None
    confidence: ConfidenceLevel = "none"
    ranking_weight_coverage_pct: int = 0
    signals: list[RadarSignalResult]


class RadarRunResponse(BaseModel):
    id: str | None = None
    idea_id: str | None = None
    category: RadarCategory
    budget_inr: int | None = None
    city: str | None = None
    comparability_note: str
    disclaimer: str
    trends_fetched_at: str | None = None
    trends_source_status: SignalStatus = "unavailable"
    trends_stale: bool = False
    ranking_signals: list[RadarSignalKey] = Field(default_factory=list)
    ranking_weight_coverage_pct: int = 0
    score_available: bool = False
    score_unavailable_reason: str | None = None
    niches: list[NicheRadarResult] = Field(default_factory=list)
    empty_reason: str | None = None
    created_at: str | None = None
