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

FOUNDATION_JSON_PATH = (
    Path(__file__).resolve().parents[3] / "packages" / "types" / "business-foundation.json"
)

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
