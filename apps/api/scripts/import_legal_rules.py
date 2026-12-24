"""Validating CSV importer for public.legal_rules (team-verified data only).

Reads data/legal_rules.csv with exact headers:
    category,state,step_order,title,description,authority,official_url,applies_if,last_verified

Maps official_url -> official_link, validates every row strictly (zero eval,
closed applies_if allowlist, strict YYYY-MM-DD, duplicate (category, state, title)
rejection), checks links (reporting blocked/timed-out sites as "check_manually",
never "broken", and never modifying any URL), and detects DB rules no longer in
the CSV without deleting them.

Uses deterministic UUIDv5 IDs from (category, state, title) so re-running the
import updates rows in place without duplicating rules or wiping legal_progress ticks.

Usage (from repo root):
    apps/api/.venv/Scripts/python.exe apps/api/scripts/import_legal_rules.py --csv data/legal_rules.csv
    apps/api/.venv/Scripts/python.exe apps/api/scripts/import_legal_rules.py --csv data/legal_rules.csv --apply

Never prints any env variable values, keys, or secrets.
"""

from __future__ import annotations

import argparse
from dataclasses import asdict, dataclass, field
import csv
from datetime import date
import json
import os
from pathlib import Path
import re
import socket
import sys
from typing import Literal
from urllib.parse import urlparse
import uuid

import httpx

EXPECTED_HEADERS: tuple[str, ...] = (
    "category",
    "state",
    "step_order",
    "title",
    "description",
    "authority",
    "official_url",
    "applies_if",
    "last_verified",
)

ALLOWED_CATEGORIES: frozenset[str] = frozenset({"cosmetics", "apparel", "food"})

# Closed allowlist approved by user — no free-text evaluation or eval.
ALLOWED_APPLIES_IF: frozenset[str] = frozenset(
    {
        "sells_online",
        "sells_on_marketplace",
        "interstate_sales",
        "manufactures_own",
        "contract_manufactured",
        "imports_goods",
        "exports_goods",
        "has_physical_store",
        "hires_employees",
        "uses_brand_name",
        "turnover_above_gst_threshold",
    }
)

# Fixed UUID namespace for deterministic rule IDs derived from (category, state, title).
RULE_ID_NAMESPACE = uuid.UUID("8f6d7c10-6e34-5e77-9b81-2a3f6a9e4d12")
DATE_PATTERN = re.compile(r"^\d{4}-\d{2}-\d{2}$")

LinkStatus = Literal["ok", "check_manually", "broken"]

CHECK_MANUALLY_HTTP_STATUSES: frozenset[int] = frozenset({401, 403, 405, 429, 503})
BROKEN_HTTP_STATUSES: frozenset[int] = frozenset({404, 410})
USER_AGENT = "FluxoraLinkChecker/1.0 (+https://github.com/meoxx009/fluxora)"


@dataclass(frozen=True)
class LegalRuleRecord:
    id: str
    category: str
    state: str
    step_order: int
    title: str
    description: str
    authority: str
    official_link: str
    applies_if: str | None
    last_verified: str


@dataclass(frozen=True)
class RejectedRow:
    row_number: int
    reason: str
    field: str
    title: str | None = None


@dataclass(frozen=True)
class LinkCheckResult:
    url: str
    status: LinkStatus
    http_status: int | None
    detail: str


@dataclass(frozen=True)
class ExistingRuleSummary:
    id: str
    category: str
    state: str
    title: str
    step_order: int
    official_link: str


@dataclass
class ImportReport:
    csv_path: str
    header_valid: bool
    total_rows: int = 0
    accepted: list[LegalRuleRecord] = field(default_factory=list)
    rejected: list[RejectedRow] = field(default_factory=list)
    link_checks: list[LinkCheckResult] = field(default_factory=list)
    stale_in_db: list[ExistingRuleSummary] = field(default_factory=list)
    applied: bool = False
    upserted_count: int = 0
    header_error: str | None = None


def deterministic_rule_id(category: str, state: str, title: str) -> str:
    """Compute a stable UUIDv5 so re-imports never duplicate rows or wipe ticks."""
    key = f"{category.strip().lower()}|{state.strip().lower()}|{title.strip().lower()}"
    return str(uuid.uuid5(RULE_ID_NAMESPACE, key))


def _natural_key(category: str, state: str, title: str) -> tuple[str, str, str]:
    return (category.strip().lower(), state.strip().lower(), title.strip().lower())


def parse_applies_if(raw: str) -> tuple[str | None, str | None]:
    """Validate applies_if strictly against ALLOWED_APPLIES_IF.

    Returns (normalized_value, error_message).
    """
    cleaned = raw.strip()
    if not cleaned:
        return None, None

    parts = cleaned.split(";")
    normalized_tokens: list[str] = []
    seen: set[str] = set()

    for part in parts:
        token = part.strip().lower()
        if not token:
            return None, f"Malformed applies_if (empty segment in '{cleaned}')."
        if token not in ALLOWED_APPLIES_IF:
            return (
                None,
                f"Unknown applies_if token '{token}'. Allowed values: {', '.join(sorted(ALLOWED_APPLIES_IF))}.",
            )
        if token in seen:
            return None, f"Duplicate applies_if token '{token}'."
        seen.add(token)
        normalized_tokens.append(token)

    return ";".join(sorted(normalized_tokens)), None


def is_valid_http_url(raw: str) -> bool:
    if not raw or any(ch.isspace() for ch in raw):
        return False
    parsed = urlparse(raw)
    return parsed.scheme in {"http", "https"} and bool(parsed.netloc) and "." in parsed.netloc


def is_valid_iso_date(raw: str) -> bool:
    if not DATE_PATTERN.fullmatch(raw):
        return False
    try:
        date.fromisoformat(raw)
    except ValueError:
        return False
    return True


def validate_csv(csv_path: Path) -> ImportReport:
    """Parse and strictly validate a legal_rules CSV without mutating the database."""
    report = ImportReport(csv_path=str(csv_path), header_valid=False)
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
            title_preview = row["title"].strip() or None

            category = row["category"].strip().lower()
            if category not in ALLOWED_CATEGORIES:
                report.rejected.append(
                    RejectedRow(
                        row_number=row_number,
                        field="category",
                        title=title_preview,
                        reason=f"Invalid category '{row['category'].strip()}'. Must be one of: cosmetics, apparel, food.",
                    )
                )
                continue

            state_raw = row["state"].strip()
            if not state_raw:
                report.rejected.append(
                    RejectedRow(
                        row_number=row_number,
                        field="state",
                        title=title_preview,
                        reason="Missing required field 'state'.",
                    )
                )
                continue
            state = "ALL" if state_raw.lower() == "all" else state_raw

            step_raw = row["step_order"].strip()
            if not step_raw.isdigit() or int(step_raw) <= 0:
                report.rejected.append(
                    RejectedRow(
                        row_number=row_number,
                        field="step_order",
                        title=title_preview,
                        reason=f"Invalid step_order '{step_raw}'. Must be a positive integer.",
                    )
                )
                continue
            step_order = int(step_raw)

            title = row["title"].strip()
            if not title:
                report.rejected.append(
                    RejectedRow(
                        row_number=row_number,
                        field="title",
                        reason="Missing required field 'title'.",
                    )
                )
                continue

            description = row["description"].strip()
            if not description:
                report.rejected.append(
                    RejectedRow(
                        row_number=row_number,
                        field="description",
                        title=title,
                        reason="Missing required field 'description'.",
                    )
                )
                continue

            authority = row["authority"].strip()
            if not authority:
                report.rejected.append(
                    RejectedRow(
                        row_number=row_number,
                        field="authority",
                        title=title,
                        reason="Missing required field 'authority'.",
                    )
                )
                continue

            official_url = row["official_url"].strip()
            if not official_url:
                report.rejected.append(
                    RejectedRow(
                        row_number=row_number,
                        field="official_url",
                        title=title,
                        reason="Missing required field 'official_url'.",
                    )
                )
                continue
            if not is_valid_http_url(official_url):
                report.rejected.append(
                    RejectedRow(
                        row_number=row_number,
                        field="official_url",
                        title=title,
                        reason=f"Invalid official_url '{official_url}'. Must be an http(s) URL.",
                    )
                )
                continue

            last_verified = row["last_verified"].strip()
            if not last_verified:
                report.rejected.append(
                    RejectedRow(
                        row_number=row_number,
                        field="last_verified",
                        title=title,
                        reason="Missing required field 'last_verified'.",
                    )
                )
                continue
            if not is_valid_iso_date(last_verified):
                report.rejected.append(
                    RejectedRow(
                        row_number=row_number,
                        field="last_verified",
                        title=title,
                        reason=f"Invalid last_verified '{last_verified}'. Expected YYYY-MM-DD.",
                    )
                )
                continue

            applies_if, applies_error = parse_applies_if(row["applies_if"])
            if applies_error is not None:
                report.rejected.append(
                    RejectedRow(
                        row_number=row_number,
                        field="applies_if",
                        title=title,
                        reason=applies_error,
                    )
                )
                continue

            key = _natural_key(category, state, title)
            if key in seen_keys:
                report.rejected.append(
                    RejectedRow(
                        row_number=row_number,
                        field="title",
                        title=title,
                        reason=f"Duplicate (category, state, title) matching row {seen_keys[key]}.",
                    )
                )
                continue
            seen_keys[key] = row_number

            report.accepted.append(
                LegalRuleRecord(
                    id=deterministic_rule_id(category, state, title),
                    category=category,
                    state=state,
                    step_order=step_order,
                    title=title,
                    description=description,
                    authority=authority,
                    official_link=official_url,
                    applies_if=applies_if,
                    last_verified=last_verified,
                )
            )

    return report


def _classify_http_status(url: str, status_code: int) -> LinkCheckResult:
    if 200 <= status_code < 400:
        return LinkCheckResult(url=url, status="ok", http_status=status_code, detail="Reachable")
    if status_code in CHECK_MANUALLY_HTTP_STATUSES:
        return LinkCheckResult(
            url=url,
            status="check_manually",
            http_status=status_code,
            detail=f"Blocked/rate-limited/unavailable (HTTP {status_code}) — check manually",
        )
    if status_code in BROKEN_HTTP_STATUSES:
        return LinkCheckResult(
            url=url,
            status="broken",
            http_status=status_code,
            detail=f"Not found (HTTP {status_code})",
        )
    return LinkCheckResult(
        url=url,
        status="broken",
        http_status=status_code,
        detail=f"Unexpected HTTP {status_code}",
    )


def _is_dns_failure(exc: BaseException) -> bool:
    cur: BaseException | None = exc
    while cur is not None:
        if isinstance(cur, socket.gaierror):
            return True
        cur = cur.__cause__ or cur.__context__
    return False


def check_url(client: httpx.Client, url: str) -> LinkCheckResult:
    """Check one official URL without modifying it.

    Blocked/timed-out government portals are classified as 'check_manually',
    never as 'broken'.
    """
    try:
        resp = client.head(url, follow_redirects=True)
        if resp.status_code in {403, 405, 501}:
            with client.stream("GET", url, follow_redirects=True) as get_resp:
                return _classify_http_status(url, get_resp.status_code)
        return _classify_http_status(url, resp.status_code)
    except httpx.TimeoutException:
        return LinkCheckResult(
            url=url,
            status="check_manually",
            http_status=None,
            detail="Timed out — check manually",
        )
    except httpx.ConnectError as exc:
        if _is_dns_failure(exc):
            return LinkCheckResult(
                url=url,
                status="broken",
                http_status=None,
                detail="DNS lookup failed",
            )
        return LinkCheckResult(
            url=url,
            status="check_manually",
            http_status=None,
            detail="Connection blocked/reset — check manually",
        )
    except (httpx.ReadError, httpx.RemoteProtocolError, httpx.TransportError):
        return LinkCheckResult(
            url=url,
            status="check_manually",
            http_status=None,
            detail="Blocked or transport error — check manually",
        )


def check_links(
    records: list[LegalRuleRecord],
    *,
    timeout_seconds: float = 10.0,
    transport: httpx.BaseTransport | None = None,
) -> list[LinkCheckResult]:
    unique_urls = list(dict.fromkeys(rec.official_link for rec in records))
    if not unique_urls:
        return []

    headers = {"User-Agent": USER_AGENT}
    with httpx.Client(timeout=timeout_seconds, headers=headers, transport=transport) as client:
        return [check_url(client, url) for url in unique_urls]


def find_stale_db_rules(
    accepted: list[LegalRuleRecord],
    existing: list[ExistingRuleSummary],
) -> list[ExistingRuleSummary]:
    """Return DB rules no longer present in the CSV (never deletes them)."""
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


def fetch_existing_rules(client: httpx.Client, base_url: str, service_key: str) -> list[ExistingRuleSummary]:
    resp = client.get(
        f"{base_url}/rest/v1/legal_rules?select=id,category,state,title,step_order,official_link&order=category,state,step_order",
        headers=_db_headers(service_key),
    )
    if resp.status_code != 200:
        raise RuntimeError(f"Failed to read existing legal_rules (HTTP {resp.status_code}).")
    return [ExistingRuleSummary(**row) for row in resp.json()]


def upsert_rules(
    client: httpx.Client,
    base_url: str,
    service_key: str,
    records: list[LegalRuleRecord],
    *,
    batch_size: int = 100,
) -> int:
    total = 0
    for start in range(0, len(records), batch_size):
        batch = [asdict(rec) for rec in records[start : start + batch_size]]
        resp = client.post(
            f"{base_url}/rest/v1/legal_rules?on_conflict=id",
            headers=_db_headers(service_key, prefer="resolution=merge-duplicates,return=minimal"),
            json=batch,
        )
        if resp.status_code not in {200, 201, 204}:
            raise RuntimeError(f"Failed to upsert legal_rules batch (HTTP {resp.status_code}).")
        total += len(batch)
    return total


def format_report_text(report: ImportReport) -> str:
    lines: list[str] = []
    lines.append(f"Legal rules import report: {report.csv_path}")
    if not report.header_valid:
        lines.append(f"HEADER ERROR: {report.header_error}")
        return "\n".join(lines)

    lines.append(
        f"Rows: total={report.total_rows} | accepted={len(report.accepted)} | rejected={len(report.rejected)}"
    )
    if report.rejected:
        lines.append("Rejected rows:")
        for item in report.rejected:
            label = f" ({item.title})" if item.title else ""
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
            f"DB rules no longer in CSV (NOT deleted automatically): {len(report.stale_in_db)}"
        )
        for item in report.stale_in_db:
            lines.append(f"  - {item.id} | {item.category} | {item.state} | {item.title}")

    if report.applied:
        lines.append(f"Database: upserted {report.upserted_count} rows into public.legal_rules.")
    else:
        lines.append("Database: dry run (no rows written). Pass --apply to upsert.")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Validate and import legal_rules CSV into Supabase.")
    parser.add_argument(
        "--csv",
        type=Path,
        default=Path("data/legal_rules.csv"),
        help="Path to team-verified legal_rules CSV.",
    )
    parser.add_argument("--apply", action="store_true", help="Upsert accepted rows into public.legal_rules.")
    parser.add_argument("--check-db", action="store_true", help="Compare against DB to report stale rows without writing.")
    parser.add_argument("--skip-link-check", action="store_true", help="Skip HTTP link reachability checks.")
    parser.add_argument("--timeout", type=float, default=10.0, help="Per-URL timeout in seconds.")
    parser.add_argument("--json-report", type=Path, default=None, help="Optional path to save JSON report.")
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
            existing = fetch_existing_rules(client, base_url, service_key)
            report.stale_in_db = find_stale_db_rules(report.accepted, existing)
            if args.apply and report.accepted:
                report.upserted_count = upsert_rules(client, base_url, service_key, report.accepted)
                report.applied = True

    if args.json_report:
        args.json_report.write_text(json.dumps(asdict(report), indent=2), encoding="utf-8")

    print(format_report_text(report))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
