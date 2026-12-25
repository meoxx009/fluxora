"""Validated multi-business taxonomy, 5-city MP location, and 3-stage lifecycle loader.

Reads the single canonical JSON contract at packages/types/business-foundation.json
so frontend (apps/web) and backend (apps/api) never drift.
"""

from __future__ import annotations

from functools import lru_cache
import json
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, Field

def _resolve_foundation_json_path() -> Path:
    """Resolve canonical taxonomy JSON in both monorepo and standalone Vercel apps/api deploys."""
    here = Path(__file__).resolve()
    candidates: list[Path] = []
    if len(here.parents) > 3:
        candidates.append(here.parents[3] / "packages" / "types" / "business-foundation.json")
    candidates.append(here.parents[1] / "data" / "business-foundation.json")
    for candidate in candidates:
        if candidate.is_file():
            return candidate
    return candidates[-1]


FOUNDATION_JSON_PATH = _resolve_foundation_json_path()

BusinessCategoryId = Literal[
    "food_restaurants",
    "general_kirana",
    "clothing_fashion",
    "hotels_lodges",
    "snacks_cafes",
    "mess_tiffin",
    "beauty_personal_care",
    "electronics_mobile",
    "pharmacy_medical",
    "stationery_books",
    "dairy_sweets",
    "hardware_building",
    "automobile_services",
    "home_furniture",
    "ecommerce_online",
]
MpCityId = Literal["bhopal", "rewa", "sagar", "jabalpur", "indore"]
BusinessStageId = Literal["idea", "planning", "ongoing"]


class LegalMappingConfig(BaseModel):
    legacy_category: Literal["cosmetics", "apparel", "food"] | None
    status: Literal["mapped", "mapped_partial", "pending_rules"]
    notes: str


class AiAnalysisConfig(BaseModel):
    focus_areas: list[str] = Field(min_length=1)
    risk_themes: list[str] = Field(min_length=1)
    data_caveats: list[str] = Field(min_length=1)


class BusinessCategoryConfig(BaseModel):
    id: BusinessCategoryId
    name: str
    description: str
    subcategories: list[str] = Field(min_length=1)
    supplier_keywords: list[str] = Field(min_length=1)
    financial_input_fields: list[str] = Field(min_length=1)
    legal_mapping: LegalMappingConfig
    radar_keywords: list[str] = Field(min_length=1)
    ai_config: AiAnalysisConfig


class SupportedCityConfig(BaseModel):
    id: MpCityId
    name: str
    district: str
    state: Literal["Madhya Pradesh"]
    country: Literal["India"]


class BusinessStageConfig(BaseModel):
    id: BusinessStageId
    label: Literal["IDEA", "PLANNING", "ONGOING"]
    title: str
    description: str
    required_fields: list[str] = Field(min_length=1)


class BusinessFoundationConfig(BaseModel):
    schema_version: str
    state_default: Literal["Madhya Pradesh"]
    categories: list[BusinessCategoryConfig] = Field(min_length=15, max_length=15)
    cities: list[SupportedCityConfig] = Field(min_length=5, max_length=5)
    stages: list[BusinessStageConfig] = Field(min_length=3, max_length=3)


@lru_cache(maxsize=1)
def get_business_foundation() -> BusinessFoundationConfig:
    raw = json.loads(FOUNDATION_JSON_PATH.read_text(encoding="utf-8"))
    return BusinessFoundationConfig.model_validate(raw)


def get_category(category_id: str) -> BusinessCategoryConfig | None:
    return next((c for c in get_business_foundation().categories if c.id == category_id), None)


def get_city(city_id: str) -> SupportedCityConfig | None:
    return next((c for c in get_business_foundation().cities if c.id == city_id), None)


def get_stage(stage_id: str) -> BusinessStageConfig | None:
    return next((s for s in get_business_foundation().stages if s.id == stage_id), None)


MAX_BUSINESS_DURATION_MONTHS = 600


def normalize_duration_months(value: int | float, unit: Literal["months", "years"]) -> int:
    """Convert a positive operating duration in months or years into normalized integer months."""
    if isinstance(value, bool) or not isinstance(value, (int, float)) or value <= 0:
        raise ValueError("Operating duration must be a positive number.")
    months = int(round(value * 12 if unit == "years" else value))
    if months < 1:
        raise ValueError("Operating duration must be at least 1 month.")
    if months > MAX_BUSINESS_DURATION_MONTHS:
        raise ValueError(
            f"Operating duration must be {MAX_BUSINESS_DURATION_MONTHS} months (50 years) or fewer."
        )
    return months


def validate_stage_profile_payload(
    stage: str,
    profile: dict[str, object],
) -> dict[str, object]:
    """Validate stage-specific profile payload without requiring unknown ongoing history."""
    if stage not in {"idea", "planning", "ongoing"}:
        raise ValueError(f"Unsupported business stage: {stage}")
    cleaned: dict[str, object] = {}

    if stage == "planning":
        if "launch_timeline_months" in profile and profile["launch_timeline_months"] is not None:
            lt = profile["launch_timeline_months"]
            if isinstance(lt, bool) or not isinstance(lt, int) or lt < 1 or lt > 60:
                raise ValueError("launch_timeline_months must be an integer between 1 and 60.")
            cleaned["launch_timeline_months"] = lt
        if "investment_readiness" in profile and profile["investment_readiness"] is not None:
            ir = profile["investment_readiness"]
            if ir not in {"saved", "partial", "seeking_funding"}:
                raise ValueError("Invalid investment_readiness value.")
            cleaned["investment_readiness"] = ir

    elif stage == "ongoing":
        dur = profile.get("business_duration_months")
        if isinstance(dur, bool) or not isinstance(dur, int) or dur < 1 or dur > MAX_BUSINESS_DURATION_MONTHS:
            raise ValueError(
                f"business_duration_months must be an integer between 1 and {MAX_BUSINESS_DURATION_MONTHS}."
            )
        cleaned["business_duration_months"] = dur
        for num_key in ("current_monthly_revenue_inr", "current_monthly_costs_inr"):
            if num_key in profile and profile[num_key] is not None:
                val = profile[num_key]
                if isinstance(val, bool) or not isinstance(val, (int, float)) or val < 0:
                    raise ValueError(f"{num_key} must be a non-negative number.")
                cleaned[num_key] = val
        if "active_customers" in profile and profile["active_customers"] is not None:
            ac = profile["active_customers"]
            if isinstance(ac, bool) or not isinstance(ac, int) or ac < 0:
                raise ValueError("active_customers must be a non-negative integer.")
            cleaned["active_customers"] = ac

    return cleaned
