from pathlib import Path
import re

from core.business_foundation import (
    get_business_foundation,
    get_category,
    get_city,
    get_stage,
)

REPO_ROOT = Path(__file__).resolve().parents[3]
UP_SQL = REPO_ROOT / "supabase" / "migrations" / "006_multi_business_foundation.sql"
DOWN_SQL = REPO_ROOT / "supabase" / "migrations" / "006_multi_business_foundation.down.sql"

EXPECTED_CATEGORIES = [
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
EXPECTED_CITIES = ["bhopal", "rewa", "sagar", "jabalpur", "indore"]
EXPECTED_STAGES = ["idea", "planning", "ongoing"]


def _strip_comments(sql: str) -> str:
    return re.sub(r"--[^\n]*", "", re.sub(r"/\*.*?\*/", "", sql, flags=re.DOTALL))


def _balanced_parens_and_quotes(sql: str) -> tuple[int, bool]:
    cleaned = _strip_comments(sql)
    depth = 0
    in_quote = False
    i = 0
    while i < len(cleaned):
        ch = cleaned[i]
        if ch == "'":
            if in_quote and i + 1 < len(cleaned) and cleaned[i + 1] == "'":
                i += 2
                continue
            in_quote = not in_quote
        elif not in_quote:
            if ch == "(":
                depth += 1
            elif ch == ")":
                depth -= 1
                if depth < 0:
                    return depth, in_quote
        i += 1
    return depth, in_quote


def test_business_foundation_loads_all_15_categories_5_cities_3_stages() -> None:
    cfg = get_business_foundation()
    assert cfg.state_default == "Madhya Pradesh"
    assert [c.id for c in cfg.categories] == EXPECTED_CATEGORIES
    assert [c.id for c in cfg.cities] == EXPECTED_CITIES
    assert [s.id for s in cfg.stages] == EXPECTED_STAGES

    assert get_category("beauty_personal_care") is not None
    assert get_category("beauty_personal_care").legal_mapping.legacy_category == "cosmetics"
    assert get_category("pharmacy_medical").legal_mapping.status == "pending_rules"
    assert get_city("jabalpur").district == "Jabalpur"
    assert get_city("mumbai") is None
    assert get_stage("ongoing") is not None


def test_migration_006_is_backward_compatible_and_preserves_rls() -> None:
    sql = UP_SQL.read_text(encoding="utf-8")
    depth, in_quote = _balanced_parens_and_quotes(sql)
    assert depth == 0
    assert in_quote is False

    cleaned = _strip_comments(sql).lower()
    assert "begin;" in cleaned and "commit;" in cleaned
    assert "disable row level security" not in cleaned
    assert "alter table public.ideas enable row level security;" in cleaned
    assert "drop table" not in cleaned

    for col in ["category_id", "city_id", "district", "business_stage", "stage_profile"]:
        assert f"add column if not exists {col}" in cleaned

    for cat_id in EXPECTED_CATEGORIES:
        assert f"'{cat_id}'" in cleaned
    for city_id in EXPECTED_CITIES:
        assert f"'{city_id}'" in cleaned
    for stage_id in EXPECTED_STAGES:
        assert f"'{stage_id}'" in cleaned

    for idx in ["ideas_user_category_idx", "ideas_user_city_idx", "ideas_user_stage_idx"]:
        assert idx in cleaned


def test_migration_006_rollback_script_removes_only_phase1_additions() -> None:
    sql = DOWN_SQL.read_text(encoding="utf-8")
    depth, in_quote = _balanced_parens_and_quotes(sql)
    assert depth == 0
    assert in_quote is False

    cleaned = _strip_comments(sql).lower()
    assert "begin;" in cleaned and "commit;" in cleaned
    assert "disable row level security" not in cleaned
    for col in ["category_id", "city_id", "district", "business_stage", "stage_profile"]:
        assert f"drop column if exists {col}" in cleaned
    for idx in ["ideas_user_category_idx", "ideas_user_city_idx", "ideas_user_stage_idx"]:
        assert f"drop index if exists public.{idx}" in cleaned
