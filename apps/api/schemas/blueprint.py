"""Pydantic v2 schemas for Business Blueprint snapshot, AI summary, and PDF export."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

ExplanationSource = Literal["gemini", "template_fallback"]


class BlueprintIdeaSection(BaseModel):
    id: str
    title: str
    business_type: str
    city: str
    budget_inr: int
    created_at: str | None = None
    updated_at: str | None = None


class BlueprintFinanceSection(BaseModel):
    done: bool = False
    updated_at: str | None = None
    inputs: dict[str, Any] | None = None
    outputs: dict[str, Any] | None = None


class BlueprintSimulationItem(BaseModel):
    id: str
    name: str
    created_at: str | None = None
    assumptions: dict[str, Any]
    result: dict[str, Any]


class BlueprintSimulationSection(BaseModel):
    done: bool = False
    out_of_date: bool = False
    out_of_date_note: str | None = None
    latest: BlueprintSimulationItem | None = None
    recent_scenarios: list[BlueprintSimulationItem] = Field(default_factory=list)


class BlueprintRadarSection(BaseModel):
    done: bool = False
    created_at: str | None = None
    results: dict[str, Any] | None = None


class BlueprintLegalRuleItem(BaseModel):
    id: str
    category: str
    state: str
    step_order: int
    title: str
    authority: str
    official_link: str
    last_verified: str
    done: bool = False


class BlueprintLegalSection(BaseModel):
    done: bool = False
    rules_total: int = 0
    rules_done: int = 0
    condition_answers: dict[str, str] = Field(default_factory=dict)
    conditions_updated_at: str | None = None
    rules: list[BlueprintLegalRuleItem] = Field(default_factory=list)
    note: str | None = None


class BlueprintSupplierItem(BaseModel):
    id: str
    name: str
    category: str
    state: str | None = None
    city: str | None = None
    product: str | None = None
    moq: str | None = None
    price_range: str | None = None
    website: str | None = None
    source_link: str
    added_on: str


class BlueprintSuppliersSection(BaseModel):
    done: bool = False
    shortlisted_count: int = 0
    items: list[BlueprintSupplierItem] = Field(default_factory=list)
    note: str | None = None


class BlueprintExplanation(BaseModel):
    source: ExplanationSource
    label: str
    model: str | None = None
    text: str
    rejection_reason: str | None = None
    generated_at: str


class BlueprintSnapshot(BaseModel):
    generated_at: str
    idea: BlueprintIdeaSection
    finance: BlueprintFinanceSection
    simulation: BlueprintSimulationSection
    radar: BlueprintRadarSection
    legal: BlueprintLegalSection
    suppliers: BlueprintSuppliersSection
    explanation: BlueprintExplanation | None = None
    disclaimers: list[str] = Field(default_factory=list)


class BlueprintExplainRequest(BaseModel):
    idea_id: str = Field(min_length=1, max_length=100)


class BlueprintPdfRequest(BaseModel):
    idea_id: str = Field(min_length=1, max_length=100)
    confirmed: bool = False
    include_ai_summary: bool = True
