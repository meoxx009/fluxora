"""Validating CSV importer for public.suppliers (team-curated public sources only).

Reads data/suppliers.csv with exact headers:
    name,category,state,city,product,moq,price_range,website,source_url,collected_on

Maps:
    source_url   -> source_link
    collected_on -> added_on

Required fields: name, category (cosmetics | apparel | food), city, product,
source_url (valid http/https), collected_on (strict YYYY-MM-DD).
Optional fields: state, moq, price_range, website (valid http/https if non-empty).
Blank moq / price_range are stored as NULL (UI renders "Not listed", never 0).

Uses deterministic UUIDv5 IDs derived from (name, category, city) so re-imports
update rows in place without duplicating suppliers or wiping users' shortlists.
Reports DB suppliers no longer in the CSV without deleting them automatically.
Reports blocked/timed-out sites as "check_manually" without altering any URL.

Usage (from repo root):
    apps/api/.venv/Scripts/python.exe apps/api/scripts/import_suppliers.py --csv data/suppliers.csv
    apps/api/.venv/Scripts/python.exe apps/api/scripts/import_suppliers.py --csv data/suppliers.csv --apply

Never prints any env variable values, keys, or secrets.
"""

from __future__ import annotations

import argparse
import csv
from dataclasses import asdict, dataclass, field
import json
import os
from pathlib import Path
import sys
import uuid

import httpx

try:
    from scripts.import_legal_rules import (
        LinkCheckResult,
        USER_AGENT,
        check_url,
        is_valid_http_url,
        is_valid_iso_date,
    )
except ImportError:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    from scripts.import_legal_rules import (
        LinkCheckResult,
        USER_AGENT,
        check_url,
        is_valid_http_url,
        is_valid_iso_date,
    )

EXPECTED_HEADERS: tuple[str, ...] = (
    "name",
    "category",
    "state",
    "city",
    "product",
    "moq",
    "price_range",
    "website",
    "source_url",
    "collected_on",
)

ALLOWED_CATEGORIES: frozenset[str] = frozenset({"cosmetics", "apparel", "food"})

# Fixed UUID namespace for deterministic supplier IDs from (name, category, city).
SUPPLIER_ID_NAMESPACE = uuid.UUID("3a2f4b80-91cd-4e65-a2b7-5d8e9c0f1a24")


@dataclass(frozen=True)
class SupplierRecord:
    id: str
    name: str
    category: str
    state: str | None
    city: str
    product: str
    moq: str | None
    price_range: str | None
    website: str | None
    source_link: str
    added_on: str


@dataclass(frozen=True)
class RejectedRow:
    row_number: int
    field: str
    reason: str
    name: str | None = None


@dataclass(frozen=True)
class ExistingSupplierSummary:
    id: str
    name: str
    category: str
    city: str | None
    source_link: str


@dataclass
class SupplierImportReport:
    csv_path: str
    header_valid: bool
    total_rows: int = 0
    accepted: list[SupplierRecord] = field(default_factory=list)
    rejected: list[RejectedRow] = field(default_factory=list)
    link_checks: list[LinkCheckResult] = field(default_factory=list)
    stale_in_db: list[ExistingSupplierSummary] = field(default_factory=list)
    applied: bool = False
    upserted_count: int = 0
    header_error: str | None = None


def deterministic_supplier_id(name: str, category: str, city: str) -> str:
    """Compute a stable UUIDv5 so re-imports never duplicate rows or wipe shortlists."""
    key = f"{name.strip().lower()}|{category.strip().lower()}|{city.strip().lower()}"
    return str(uuid.uuid5(SUPPLIER_ID_NAMESPACE, key))


def _natural_key(name: str, category: str, city: str) -> tuple[str, str, str]:
    return (name.strip().lower(), category.strip().lower(), city.strip().lower())


def _optional_text(raw: str) -> str | None:
    cleaned = raw.strip()
    return cleaned or None


def validate_csv(csv_path: Path) -> SupplierImportReport:
    """Parse and strictly validate a suppliers CSV without mutating the database."""
    report = SupplierImportReport(csv_path=str(csv_path), header_valid=False)
    if not csv_path.exists():
        report.header_error = f"CSV file not found: {csv_path}"
        return report

    with csv_path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.reader(handle)
        try:
            raw_header = next(reader)
        except StopIteration:
            report.header_error = "CSV file is empty (missing header row)."
            return report

        header = tuple(col.strip() for col in raw_header)
        if header != EXPECTED_HEADERS:
            report.header_error = (
                f"Invalid CSV header. Expected {list(EXPECTED_HEADERS)}, got {list(header)}."
            )
            return report

        report.header_valid = True
        seen_keys: dict[tuple[str, str, str], int] = {}

        for row_number, raw_row in enumerate(reader, start=2):
            if not raw_row or all(not cell.strip() for cell in raw_row):
                continue

            report.total_rows += 1
            if len(raw_row) != len(EXPECTED_HEADERS):
                report.rejected.append(
                    RejectedRow(
                        row_number=row_number,
                        field="row",
                        reason=f"Expected {len(EXPECTED_HEADERS)} columns, got {len(raw_row)}.",
                    )
                )
                continue

            row = dict(zip(EXPECTED_HEADERS, raw_row, strict=True))
            name = row["name"].strip()
            name_preview = name or None

            if not name:
                report.rejected.append(
                    RejectedRow(
                        row_number=row_number,
                        field="name",
                        reason="Missing required field 'name'.",
                    )
                )
                continue

            category = row["category"].strip().lower()
            if category not in ALLOWED_CATEGORIES:
                report.rejected.append(
                    RejectedRow(
                        row_number=row_number,
                        field="category",
                        name=name_preview,
                        reason=f"Invalid category '{row['category'].strip()}'. Must be one of: cosmetics, apparel, food.",
                    )
                )
                continue

            city = row["city"].strip()
            if not city:
                report.rejected.append(
                    RejectedRow(
                        row_number=row_number,
                        field="city",
                        name=name_preview,
                        reason="Missing required field 'city'.",
                    )
                )
                continue

            product = row["product"].strip()
            if not product:
                report.rejected.append(
                    RejectedRow(
                        row_number=row_number,
                        field="product",
                        name=name_preview,
                        reason="Missing required field 'product'.",
                    )
                )
                continue

            website = _optional_text(row["website"])
            if website is not None and not is_valid_http_url(website):
                report.rejected.append(
                    RejectedRow(
                        row_number=row_number,
                        field="website",
                        name=name_preview,
                        reason=f"Invalid website '{website}'. Must be an http(s) URL or blank.",
                    )
                )
                continue

            source_url = row["source_url"].strip()
            if not source_url:
                report.rejected.append(
                    RejectedRow(
                        row_number=row_number,
                        field="source_url",
                        name=name_preview,
                        reason="Missing required field 'source_url'.",
                    )
                )
                continue
            if not is_valid_http_url(source_url):
                report.rejected.append(
                    RejectedRow(
                        row_number=row_number,
                        field="source_url",
                        name=name_preview,
                        reason=f"Invalid source_url '{source_url}'. Must be an http(s) URL.",
                    )
                )
                continue

            collected_on = row["collected_on"].strip()
            if not collected_on:
                report.rejected.append(
                    RejectedRow(
                        row_number=row_number,
                        field="collected_on",
                        name=name_preview,
                        reason="Missing required field 'collected_on'.",
                    )
                )
                continue
            if not is_valid_iso_date(collected_on):
                report.rejected.append(
                    RejectedRow(
                        row_number=row_number,
                        field="collected_on",
                        name=name_preview,
                        reason=f"Invalid collected_on '{collected_on}'. Expected YYYY-MM-DD.",
                    )
                )
                continue

            key = _natural_key(name, category, city)
            if key in seen_keys:
                report.rejected.append(
                    RejectedRow(
                        row_number=row_number,
                        field="name",
                        name=name_preview,
                        reason=f"Duplicate (name, category, city) matching row {seen_keys[key]}.",
                    )
                )
                continue
            seen_keys[key] = row_number

            report.accepted.append(
                SupplierRecord(
                    id=deterministic_supplier_id(name, category, city),
                    name=name,
                    category=category,
                    state=_optional_text(row["state"]),
                    city=city,
                    product=product,
                    moq=_optional_text(row["moq"]),
                    price_range=_optional_text(row["price_range"]),
                    website=website,
                    source_link=source_url,
                    added_on=collected_on,
                )
            )

    return report


def check_links(
    records: list[SupplierRecord],
    *,
    timeout_seconds: float = 10.0,
    transport: httpx.BaseTransport | None = None,
) -> list[LinkCheckResult]:
    urls: list[str] = []
    for rec in records:
        urls.append(rec.source_link)
        if rec.website:
            urls.append(rec.website)
    unique_urls = list(dict.fromkeys(urls))
    if not unique_urls:
        return []

    headers = {"User-Agent": USER_AGENT}
    with httpx.Client(timeout=timeout_seconds, headers=headers, transport=transport) as client:
        return [check_url(client, url) for url in unique_urls]


def find_stale_db_suppliers(
    accepted: list[SupplierRecord],
    existing: list[ExistingSupplierSummary],
) -> list[ExistingSupplierSummary]:
    """Return DB suppliers no longer present in the CSV (never deletes them)."""
    accepted_ids = {row.id for row in accepted}
    return [row for row in existing if row.id not in accepted_ids]


def _load_env_file_map(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.exists():
        return values
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        values[k.strip()] = v.strip()
    return values


def _supabase_credentials() -> tuple[str, str]:
    api_env_path = Path(__file__).resolve().parents[1] / ".env"
    env_file = _load_env_file_map(api_env_path)
    url = os.getenv("SUPABASE_URL") or env_file.get("SUPABASE_URL", "")
    service_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or env_file.get(
        "SUPABASE_SERVICE_ROLE_KEY", ""
    )
    if not url or not service_key:
        raise RuntimeError(
            "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY (set in environment or apps/api/.env)."
        )
    return url.rstrip("/"), service_key


def _db_headers(service_key: str, *, prefer: str | None = None) -> dict[str, str]:
    hdrs = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
        "Content-Type": "application/json",
    }
    if prefer:
        hdrs["Prefer"] = prefer
    return hdrs


def fetch_existing_suppliers(
    client: httpx.Client, base_url: str, service_key: str
) -> list[ExistingSupplierSummary]:
    resp = client.get(
        f"{base_url}/rest/v1/suppliers?select=id,name,category,city,source_link&order=category,name",
        headers=_db_headers(service_key),
    )
    if resp.status_code != 200:
        raise RuntimeError(f"Failed to read existing suppliers (HTTP {resp.status_code}).")
    return [ExistingSupplierSummary(**row) for row in resp.json()]


def upsert_suppliers(
    client: httpx.Client,
    base_url: str,
    service_key: str,
    records: list[SupplierRecord],
    *,
    batch_size: int = 100,
) -> int:
    total = 0
    for start in range(0, len(records), batch_size):
        batch = [asdict(rec) for rec in records[start : start + batch_size]]
        resp = client.post(
            f"{base_url}/rest/v1/suppliers?on_conflict=id",
            headers=_db_headers(service_key, prefer="resolution=merge-duplicates,return=minimal"),
            json=batch,
        )
        if resp.status_code not in {200, 201, 204}:
            raise RuntimeError(f"Failed to upsert suppliers batch (HTTP {resp.status_code}).")
        total += len(batch)
    return total


def format_report_text(report: SupplierImportReport) -> str:
    lines: list[str] = []
    lines.append(f"Suppliers import report: {report.csv_path}")
    if not report.header_valid:
        lines.append(f"HEADER ERROR: {report.header_error}")
        return "\n".join(lines)

    lines.append(
        f"Rows: total={report.total_rows} | accepted={len(report.accepted)} | rejected={len(report.rejected)}"
    )
    if report.rejected:
        lines.append("Rejected rows:")
        for item in report.rejected:
            label = f" ({item.name})" if item.name else ""
            lines.append(f"  - row {item.row_number} [{item.field}]{label}: {item.reason}")

    if report.link_checks:
        ok_count = sum(1 for item in report.link_checks if item.status == "ok")
        manual_count = sum(1 for item in report.link_checks if item.status == "check_manually")
        broken_count = sum(1 for item in report.link_checks if item.status == "broken")
        lines.append(
            f"Link checks: unique={len(report.link_checks)} | ok={ok_count} | check_manually={manual_count} | broken={broken_count}"
        )
        for item in report.link_checks:
            if item.status != "ok":
                lines.append(f"  - [{item.status}] {item.url}: {item.detail}")

    if report.stale_in_db:
        lines.append(
            f"DB suppliers no longer in CSV (NOT deleted automatically): {len(report.stale_in_db)}"
        )
        for item in report.stale_in_db:
            lines.append(f"  - {item.id} | {item.category} | {item.city or '-'} | {item.name}")

    if report.applied:
        lines.append(f"Database: upserted {report.upserted_count} rows into public.suppliers.")
    else:
        lines.append("Database: dry run (no rows written). Pass --apply to upsert.")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Validate and import suppliers CSV into Supabase.")
    parser.add_argument(
        "--csv",
        type=Path,
        default=Path("data/suppliers.csv"),
        help="Path to team-curated suppliers CSV.",
    )
    parser.add_argument(
        "--apply", action="store_true", help="Upsert accepted rows into public.suppliers."
    )
    parser.add_argument(
        "--check-db",
        action="store_true",
        help="Compare against DB to report stale rows without writing.",
    )
    parser.add_argument(
        "--skip-link-check", action="store_true", help="Skip HTTP link reachability checks."
    )
    parser.add_argument("--timeout", type=float, default=10.0, help="Per-URL timeout in seconds.")
    parser.add_argument(
        "--json-report", type=Path, default=None, help="Optional path to save JSON report."
    )
    args = parser.parse_args(argv)

    report = validate_csv(args.csv)
    if not report.header_valid:
        print(format_report_text(report), file=sys.stderr)
        return 1

    if not args.skip_link_check and report.accepted:
        report.link_checks = check_links(report.accepted, timeout_seconds=args.timeout)

    if args.apply or args.check_db:
        base_url, service_key = _supabase_credentials()
        with httpx.Client(timeout=20.0) as client:
            existing = fetch_existing_suppliers(client, base_url, service_key)
            report.stale_in_db = find_stale_db_suppliers(report.accepted, existing)
            if args.apply and report.accepted:
                report.upserted_count = upsert_suppliers(
                    client, base_url, service_key, report.accepted
                )
                report.applied = True

    if args.json_report:
        args.json_report.write_text(json.dumps(asdict(report), indent=2), encoding="utf-8")

    print(format_report_text(report))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
