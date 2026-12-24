"""Validator for apps/api/data/niches.json (team-curated Radar taxonomy).

Enforces:
- Required fields: slug, category, title, trends_keyword, supplier_keywords,
  min_viable_budget_inr, recommended_budget_inr, rationale, risks, validation_steps
- category in {"cosmetics", "apparel", "food"}
- Max 5 niches per category (single shared-scale SerpApi Google Trends request)
- Unique slug values
- min_viable_budget_inr > 0, recommended_budget_inr >= min_viable_budget_inr
- supplier_keywords non-empty list of non-empty strings
- risks non-empty list of non-empty strings
- validation_steps list of EXACTLY 3 non-empty strings

Usage (from repo root):
    apps/api/.venv/Scripts/python.exe apps/api/scripts/validate_niches.py
"""

from __future__ import annotations

import argparse
from collections import Counter
from dataclasses import dataclass, field
import json
from pathlib import Path
import re
import sys
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator

ALLOWED_CATEGORIES: tuple[str, ...] = ("cosmetics", "apparel", "food")
MAX_NICHES_PER_CATEGORY = 5
SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


class NicheEntry(BaseModel):
    model_config = ConfigDict(extra="forbid")

    slug: str = Field(min_length=2, max_length=64)
    category: Literal["cosmetics", "apparel", "food"]
    title: str = Field(min_length=2, max_length=80)
    trends_keyword: str = Field(min_length=2, max_length=80)
    supplier_keywords: list[str] = Field(min_length=1)
    min_viable_budget_inr: int = Field(gt=0)
    recommended_budget_inr: int = Field(gt=0)
    rationale: str = Field(min_length=5, max_length=500)
    risks: list[str] = Field(min_length=1)
    validation_steps: list[str] = Field(min_length=3, max_length=3)

    @model_validator(mode="after")
    def validate_fields(self) -> "NicheEntry":
        if not SLUG_RE.fullmatch(self.slug):
            raise ValueError(f"slug '{self.slug}' must be lowercase kebab-case.")
        if not self.title.strip():
            raise ValueError("title must not be blank.")
        if not self.trends_keyword.strip():
            raise ValueError("trends_keyword must not be blank.")
        if not self.rationale.strip():
            raise ValueError("rationale must not be blank.")
        if self.recommended_budget_inr < self.min_viable_budget_inr:
            raise ValueError("recommended_budget_inr must be >= min_viable_budget_inr.")
        if any(not k.strip() for k in self.supplier_keywords):
            raise ValueError("supplier_keywords must not contain blank items.")
        if any(not r.strip() for r in self.risks):
            raise ValueError("risks must not contain blank items.")
        if any(not s.strip() for s in self.validation_steps):
            raise ValueError("validation_steps must contain exactly 3 non-blank items.")
        return self


@dataclass
class NichesValidationReport:
    path: str
    valid: bool
    niches: list[NicheEntry] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)


def load_and_validate_niches(path: Path) -> NichesValidationReport:
    report = NichesValidationReport(path=str(path), valid=False)
    if not path.exists():
        report.errors.append(f"File not found: {path}")
        return report

    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        report.errors.append(f"Invalid JSON: {exc}")
        return report

    if not isinstance(raw, dict) or "niches" not in raw or not isinstance(raw["niches"], list):
        report.errors.append("Root JSON must be an object with a 'niches' array.")
        return report

    seen_slugs: set[str] = set()
    category_counts: Counter[str] = Counter()

    for idx, item in enumerate(raw["niches"]):
        try:
            entry = NicheEntry.model_validate(item)
        except ValidationError as exc:
            report.errors.append(f"niches[{idx}]: {exc.errors()[0]['msg']}")
            continue

        if entry.slug in seen_slugs:
            report.errors.append(f"niches[{idx}]: duplicate slug '{entry.slug}'.")
            continue
        seen_slugs.add(entry.slug)

        category_counts[entry.category] += 1
        if category_counts[entry.category] > MAX_NICHES_PER_CATEGORY:
            report.errors.append(
                f"Category '{entry.category}' exceeds max {MAX_NICHES_PER_CATEGORY} niches (single Trends request limit)."
            )
            continue

        report.niches.append(entry)

    report.valid = len(report.errors) == 0
    return report


def main(argv: list[str] | None = None) -> int:
    default_path = Path(__file__).resolve().parents[1] / "data" / "niches.json"
    parser = argparse.ArgumentParser(description="Validate apps/api/data/niches.json.")
    parser.add_argument("--path", type=Path, default=default_path)
    args = parser.parse_args(argv)

    report = load_and_validate_niches(args.path)
    if not report.valid:
        print(f"niches validation FAILED ({report.path}):", file=sys.stderr)
        for err in report.errors:
            print(f"  - {err}", file=sys.stderr)
        return 1

    print(f"niches validation PASSED ({report.path}): {len(report.niches)} niche(s).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
