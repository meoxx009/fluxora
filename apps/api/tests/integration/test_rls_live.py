"""Live integration tests for Supabase RLS, JWKS fetch, and JWT verification.

Auto-SKIPPED when required env vars are absent so CI stays green without secrets.
Run locally from apps/api with:
    .venv\\Scripts\\python.exe -m pytest tests/integration/test_rls_live.py -v -s
Never prints any keys, tokens, emails, or URLs.
"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import os
from pathlib import Path
import secrets
from typing import Any
import uuid

from fastapi.testclient import TestClient
import httpx
import jwt
import pytest

from core.auth import verify_supabase_jwt
from core.config import Settings
from main import create_app

API_ROOT = Path(__file__).resolve().parents[2]
WEB_ENV_PATH = API_ROOT.parent / "web" / ".env.local"
API_ENV_PATH = API_ROOT / ".env"


def _load_env_map(path: Path) -> dict[str, str]:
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


def _live_env() -> dict[str, str] | None:
    api_env = _load_env_map(API_ENV_PATH)
    web_env = _load_env_map(WEB_ENV_PATH)
    merged = {
        "SUPABASE_URL": os.getenv("SUPABASE_URL") or api_env.get("SUPABASE_URL", ""),
        "SUPABASE_SERVICE_ROLE_KEY": os.getenv("SUPABASE_SERVICE_ROLE_KEY")
        or api_env.get("SUPABASE_SERVICE_ROLE_KEY", ""),
        "SUPABASE_JWKS_URL": os.getenv("SUPABASE_JWKS_URL") or api_env.get("SUPABASE_JWKS_URL", ""),
        "SUPABASE_JWT_SECRET": os.getenv("SUPABASE_JWT_SECRET")
        or api_env.get("SUPABASE_JWT_SECRET", ""),
        "SUPABASE_ANON_KEY": os.getenv("NEXT_PUBLIC_SUPABASE_ANON_KEY")
        or web_env.get("NEXT_PUBLIC_SUPABASE_ANON_KEY", ""),
    }
    if (
        not merged["SUPABASE_URL"]
        or not merged["SUPABASE_SERVICE_ROLE_KEY"]
        or not merged["SUPABASE_ANON_KEY"]
        or (not merged["SUPABASE_JWKS_URL"] and not merged["SUPABASE_JWT_SECRET"])
    ):
        return None
    return merged


_ENV = _live_env()
pytestmark = pytest.mark.skipif(
    _ENV is None,
    reason="Live Supabase env vars absent (auto-skipped in CI without secrets).",
)


def _headers(api_key: str, bearer: str | None = None, *, prefer: str | None = None) -> dict[str, str]:
    hdrs = {
        "apikey": api_key,
        "Content-Type": "application/json",
    }
    if bearer:
        hdrs["Authorization"] = f"Bearer {bearer}"
    if prefer:
        hdrs["Prefer"] = prefer
    return hdrs


def _create_user(client: httpx.Client, base: str, svc_key: str, label: str) -> tuple[str, str, str]:
    __tracebackhide__ = True
    email = f"fluxora-rls-{label}-{uuid.uuid4().hex[:10]}@example.invalid"
    password = secrets.token_urlsafe(24)
    res = client.post(
        f"{base}/auth/v1/admin/users",
        headers=_headers(svc_key, svc_key),
        json={"email": email, "password": password, "email_confirm": True},
    )
    if res.status_code not in {200, 201}:
        pytest.fail(
            f"Admin user create failed with HTTP {res.status_code} "
            "(check that SUPABASE_SERVICE_ROLE_KEY is a secret/service_role key, not a publishable/anon key).",
            pytrace=False,
        )
    user_id = res.json()["id"]
    return user_id, email, password


def _sign_in(client: httpx.Client, base: str, anon_key: str, email: str, password: str) -> str:
    __tracebackhide__ = True
    res = client.post(
        f"{base}/auth/v1/token?grant_type=password",
        headers=_headers(anon_key),
        json={"email": email, "password": password},
    )
    if res.status_code != 200:
        pytest.fail(f"Password sign-in failed with HTTP {res.status_code}", pytrace=False)
    return str(res.json()["access_token"])


def test_rls_isolation_jwks_and_jwt_verification() -> None:
    assert _ENV is not None
    base = _ENV["SUPABASE_URL"].rstrip("/")
    svc = _ENV["SUPABASE_SERVICE_ROLE_KEY"]
    anon = _ENV["SUPABASE_ANON_KEY"]
    jwks_url = _ENV["SUPABASE_JWKS_URL"]
    jwt_secret = _ENV["SUPABASE_JWT_SECRET"]

    created_users: list[str] = []
    temp_rule_id = str(uuid.uuid4())
    temp_supplier_id = str(uuid.uuid4())

    with httpx.Client(timeout=20.0) as client:
        try:
            # 1.5 Fetch JWKS URL (report HTTP status only)
            if jwks_url:
                jwks_res = client.get(jwks_url)
                print(f"\n[JWKS] HTTP status: {jwks_res.status_code}")
                assert jwks_res.status_code == 200

            # Create 2 temp users and sign both in
            uid_a, email_a, pass_a = _create_user(client, base, svc, "a")
            created_users.append(uid_a)
            uid_b, email_b, pass_b = _create_user(client, base, svc, "b")
            created_users.append(uid_b)

            jwt_a = _sign_in(client, base, anon, email_a, pass_a)
            jwt_b = _sign_in(client, base, anon, email_b, pass_b)

            # 1.5 Prove API JWT verification accepts real token and rejects tampered/expired
            settings = Settings(
                _env_file=None,
                env="test",
                supabase_url=base,
                supabase_jwks_url=jwks_url or None,
                supabase_jwt_secret=jwt_secret or None,
            )
            verified_a = verify_supabase_jwt(jwt_a, settings)
            assert verified_a.id == uid_a
            print("[JWT] Real user token accepted: OK")

            parts = jwt_a.split(".")
            assert len(parts) == 3
            flipped_sig = ("A" if parts[2][0] != "A" else "B") + parts[2][1:]
            tampered = ".".join([parts[0], parts[1], flipped_sig])
            with pytest.raises(Exception):
                verify_supabase_jwt(tampered, settings)
            print("[JWT] Tampered token rejected: OK")

            expired_hs = jwt.encode(
                {
                    "sub": uid_a,
                    "aud": "authenticated",
                    "exp": datetime.now(tz=timezone.utc) - timedelta(hours=1),
                },
                jwt_secret or "fallback-test-secret-0123456789abcdef",
                algorithm="HS256",
            )
            with pytest.raises(Exception):
                verify_supabase_jwt(expired_hs, settings)
            print("[JWT] Expired token rejected: OK")

            # 4C: Prove /api/v1/me returns only the verified caller's own id and email
            api_app = create_app(settings=settings, enforce_config=False)
            with TestClient(api_app) as api_client:
                me_a = api_client.get("/api/v1/me", headers={"Authorization": f"Bearer {jwt_a}"})
                me_b = api_client.get("/api/v1/me", headers={"Authorization": f"Bearer {jwt_b}"})
                assert me_a.status_code == 200 and me_b.status_code == 200
                body_a = me_a.json()
                body_b = me_b.json()
                assert set(body_a.keys()) == {"id", "email"}
                assert body_a["id"] == uid_a and body_a["email"] == email_a
                assert body_b["id"] == uid_b and body_b["email"] == email_b
                print("[API] /api/v1/me returns caller-only id & email for A and B: OK")

            # 4C: Prove idempotent consent upsert (sequential + concurrent) keeps exactly 1 row & original accepted_at
            def _upsert_consent_a() -> int:
                with httpx.Client(timeout=15.0) as c:
                    res = c.post(
                        f"{base}/rest/v1/consents?on_conflict=user_id,policy_version",
                        headers=_headers(
                            anon,
                            jwt_a,
                            prefer="resolution=ignore-duplicates,return=minimal",
                        ),
                        json={"user_id": uid_a, "policy_version": "v1.0"},
                    )
                    return res.status_code

            s1 = _upsert_consent_a()
            assert s1 in {200, 201, 204}
            first_rows = client.get(
                f"{base}/rest/v1/consents?user_id=eq.{uid_a}&policy_version=eq.v1.0&select=id,accepted_at",
                headers=_headers(anon, jwt_a),
            ).json()
            assert len(first_rows) == 1
            original_accepted_at = first_rows[0]["accepted_at"]

            # Second sequential upsert
            s2 = _upsert_consent_a()
            assert s2 in {200, 201, 204}
            # 5 concurrent upserts
            with ThreadPoolExecutor(max_workers=5) as pool:
                concurrent_statuses = list(pool.map(lambda _: _upsert_consent_a(), range(5)))
            assert all(code in {200, 201, 204} for code in concurrent_statuses)

            after_rows = client.get(
                f"{base}/rest/v1/consents?user_id=eq.{uid_a}&policy_version=eq.v1.0&select=id,accepted_at",
                headers=_headers(anon, jwt_a),
            ).json()
            print(
                f"[CONSENT] after 2 sequential + 5 concurrent upserts: rows={len(after_rows)}, accepted_at_unchanged={after_rows[0]['accepted_at'] == original_accepted_at}"
            )
            assert len(after_rows) == 1
            assert after_rows[0]["accepted_at"] == original_accepted_at

            # 4C: Explicit idea ownership check via Supabase REST (A owns idea, B attempts list/get/update/delete)
            res_idea_a = client.post(
                f"{base}/rest/v1/ideas",
                headers=_headers(anon, jwt_a, prefer="return=representation"),
                json={
                    "user_id": uid_a,
                    "title": "A private idea",
                    "business_type": "perfume",
                    "city": "Jaipur",
                    "budget_inr": 200000,
                },
            )
            assert res_idea_a.status_code in {200, 201}
            idea_a_id = res_idea_a.json()[0]["id"]
            b_list = client.get(f"{base}/rest/v1/ideas?select=id", headers=_headers(anon, jwt_b))
            b_get = client.get(
                f"{base}/rest/v1/ideas?id=eq.{idea_a_id}",
                headers=_headers(anon, jwt_b),
            )
            b_upd = client.patch(
                f"{base}/rest/v1/ideas?id=eq.{idea_a_id}",
                headers=_headers(anon, jwt_b, prefer="return=representation"),
                json={"title": "B overwrite"},
            )
            b_del = client.delete(
                f"{base}/rest/v1/ideas?id=eq.{idea_a_id}",
                headers=_headers(anon, jwt_b, prefer="return=representation"),
            )
            b_list_rows = len(b_list.json()) if b_list.status_code == 200 else 0
            b_get_rows = len(b_get.json()) if b_get.status_code == 200 else 0
            b_upd_rows = len(b_upd.json()) if b_upd.status_code == 200 else 0
            b_del_rows = len(b_del.json()) if b_del.status_code == 200 else 0
            print(
                f"[IDEAS-REST] B vs A's idea: list={b_list_rows}, get={b_get_rows}, update={b_upd_rows}, delete={b_del_rows}"
            )
            assert (b_list_rows, b_get_rows, b_upd_rows, b_del_rows) == (0, 0, 0, 0)

            # Seed one temp legal_rule & supplier via service role for FK + read-only tests
            r_seed = client.post(
                f"{base}/rest/v1/legal_rules",
                headers=_headers(svc, svc, prefer="return=minimal"),
                json={
                    "id": temp_rule_id,
                    "category": "cosmetics",
                    "state": "ALL",
                    "step_order": 999,
                    "title": "RLS temp rule",
                    "description": "Temporary test row",
                    "authority": "Test",
                    "official_link": "https://example.invalid",
                    "last_verified": "2026-12-24",
                },
            )
            assert r_seed.status_code in {200, 201}

            s_seed = client.post(
                f"{base}/rest/v1/suppliers",
                headers=_headers(svc, svc, prefer="return=minimal"),
                json={
                    "id": temp_supplier_id,
                    "name": "RLS temp supplier",
                    "category": "cosmetics",
                    "source_link": "https://example.invalid",
                },
            )
            assert s_seed.status_code in {200, 201}

            # Insert B's rows using B's own JWT (proves owner write works under RLS)
            res_consent_b = client.post(
                f"{base}/rest/v1/consents",
                headers=_headers(anon, jwt_b, prefer="return=representation"),
                json={"user_id": uid_b, "policy_version": "rls-test-v1"},
            )
            assert res_consent_b.status_code in {200, 201}
            consent_b_id = res_consent_b.json()[0]["id"]

            res_idea_b = client.post(
                f"{base}/rest/v1/ideas",
                headers=_headers(anon, jwt_b, prefer="return=representation"),
                json={
                    "user_id": uid_b,
                    "title": "B secret idea",
                    "business_type": "perfume",
                    "city": "Jaipur",
                    "budget_inr": 200000,
                },
            )
            assert res_idea_b.status_code in {200, 201}
            idea_b_id = res_idea_b.json()[0]["id"]

            res_radar_b = client.post(
                f"{base}/rest/v1/radar_results",
                headers=_headers(anon, jwt_b, prefer="return=representation"),
                json={"idea_id": idea_b_id, "user_id": uid_b, "results": {"test": True}},
            )
            assert res_radar_b.status_code in {200, 201}
            radar_b_id = res_radar_b.json()[0]["id"]

            res_fin_b = client.post(
                f"{base}/rest/v1/finance_inputs",
                headers=_headers(anon, jwt_b, prefer="return=representation"),
                json={"idea_id": idea_b_id, "user_id": uid_b, "inputs": {"price": 999}},
            )
            assert res_fin_b.status_code in {200, 201}

            res_sim_b = client.post(
                f"{base}/rest/v1/simulations",
                headers=_headers(anon, jwt_b, prefer="return=representation"),
                json={
                    "idea_id": idea_b_id,
                    "user_id": uid_b,
                    "name": "Base",
                    "assumptions": {"seed": 42},
                    "result": {"p50": 0},
                },
            )
            assert res_sim_b.status_code in {200, 201}
            sim_b_id = res_sim_b.json()[0]["id"]

            res_lp_b = client.post(
                f"{base}/rest/v1/legal_progress",
                headers=_headers(anon, jwt_b, prefer="return=representation"),
                json={"idea_id": idea_b_id, "user_id": uid_b, "rule_id": temp_rule_id, "done": True},
            )
            assert res_lp_b.status_code in {200, 201}

            res_lc_b = client.post(
                f"{base}/rest/v1/legal_conditions",
                headers=_headers(anon, jwt_b, prefer="return=representation"),
                json={
                    "idea_id": idea_b_id,
                    "user_id": uid_b,
                    "answers": {"sells_online": "yes"},
                },
            )
            assert res_lc_b.status_code in {200, 201}

            res_ss_b = client.post(
                f"{base}/rest/v1/supplier_shortlist",
                headers=_headers(anon, jwt_b, prefer="return=representation"),
                json={
                    "idea_id": idea_b_id,
                    "user_id": uid_b,
                    "supplier_id": temp_supplier_id,
                },
            )
            assert res_ss_b.status_code in {200, 201}

            res_bp_b = client.post(
                f"{base}/rest/v1/blueprints",
                headers=_headers(anon, jwt_b, prefer="return=representation"),
                json={"idea_id": idea_b_id, "user_id": uid_b, "snapshot": {"ok": True}},
            )
            assert res_bp_b.status_code in {200, 201}
            bp_b_id = res_bp_b.json()[0]["id"]

            # 1.4 Test A cannot SELECT/UPDATE/DELETE B's rows on all 10 user-owned tables
            table_checks: list[tuple[str, str, dict[str, Any]]] = [
                ("profiles", f"user_id=eq.{uid_b}", {"full_name": "hacked"}),
                ("consents", f"id=eq.{consent_b_id}", {"policy_version": "hacked"}),
                ("ideas", f"id=eq.{idea_b_id}", {"title": "hacked"}),
                ("radar_results", f"id=eq.{radar_b_id}", {"results": {"hacked": True}}),
                ("finance_inputs", f"idea_id=eq.{idea_b_id}", {"inputs": {"hacked": True}}),
                ("simulations", f"id=eq.{sim_b_id}", {"name": "hacked"}),
                ("legal_progress", f"idea_id=eq.{idea_b_id}", {"done": False}),
                ("legal_conditions", f"idea_id=eq.{idea_b_id}", {"answers": {"sells_online": "no"}}),
                ("supplier_shortlist", f"idea_id=eq.{idea_b_id}", {"supplier_id": temp_supplier_id}),
                ("blueprints", f"id=eq.{bp_b_id}", {"snapshot": {"hacked": True}}),
            ]

            for table, filter_qs, patch_body in table_checks:
                sel_a = client.get(
                    f"{base}/rest/v1/{table}?{filter_qs}",
                    headers=_headers(anon, jwt_a),
                )
                assert sel_a.status_code == 200
                seen_a = len(sel_a.json())

                upd_a = client.patch(
                    f"{base}/rest/v1/{table}?{filter_qs}",
                    headers=_headers(anon, jwt_a, prefer="return=representation"),
                    json=patch_body,
                )
                updated_a = len(upd_a.json()) if upd_a.status_code == 200 else 0

                del_a = client.delete(
                    f"{base}/rest/v1/{table}?{filter_qs}",
                    headers=_headers(anon, jwt_a, prefer="return=representation"),
                )
                deleted_a = len(del_a.json()) if del_a.status_code == 200 else 0

                # Anon must get nothing (0 rows or 401/403)
                sel_anon = client.get(
                    f"{base}/rest/v1/{table}?{filter_qs}",
                    headers=_headers(anon),
                )
                anon_rows = len(sel_anon.json()) if sel_anon.status_code == 200 else 0

                print(
                    f"[RLS] {table}: A sees {seen_a}, updates {updated_a}, deletes {deleted_a} of B's rows | anon status={sel_anon.status_code} rows={anon_rows}"
                )
                assert seen_a == 0, f"User A read B's row in {table}"
                assert updated_a == 0, f"User A updated B's row in {table}"
                assert deleted_a == 0, f"User A deleted B's row in {table}"
                assert sel_anon.status_code in {401, 403} or anon_rows == 0

            # Confirm B's idea still exists untouched
            sel_b = client.get(
                f"{base}/rest/v1/ideas?id=eq.{idea_b_id}",
                headers=_headers(anon, jwt_b),
            )
            assert sel_b.status_code == 200 and len(sel_b.json()) == 1
            assert sel_b.json()[0]["title"] == "B secret idea"

            # Public reference tables: readable by anon/auth, NOT writable by normal users
            for ref_table, insert_body in [
                (
                    "legal_rules",
                    {
                        "category": "cosmetics",
                        "state": "ALL",
                        "step_order": 998,
                        "title": "Blocked",
                        "description": "Blocked",
                        "authority": "Blocked",
                        "official_link": "https://example.invalid",
                        "last_verified": "2026-12-24",
                    },
                ),
                (
                    "suppliers",
                    {
                        "name": "Blocked",
                        "category": "cosmetics",
                        "source_link": "https://example.invalid",
                    },
                ),
            ]:
                r_read = client.get(
                    f"{base}/rest/v1/{ref_table}?select=id&limit=1",
                    headers=_headers(anon, jwt_a),
                )
                w_attempt = client.post(
                    f"{base}/rest/v1/{ref_table}",
                    headers=_headers(anon, jwt_a, prefer="return=minimal"),
                    json=insert_body,
                )
                print(
                    f"[REF] {ref_table}: read HTTP {r_read.status_code}, write HTTP {w_attempt.status_code} (must be 401/403)"
                )
                assert r_read.status_code == 200
                assert w_attempt.status_code in {401, 403}

            # Server-only tables must deny client reads
            for srv_table in ["cache", "waitlist", "contact_messages"]:
                res_srv = client.get(
                    f"{base}/rest/v1/{srv_table}?select=*&limit=1",
                    headers=_headers(anon, jwt_a),
                )
                print(f"[SRV] {srv_table}: client read HTTP {res_srv.status_code} (must be 401/403)")
                assert res_srv.status_code in {401, 403}

        finally:
            client.delete(
                f"{base}/rest/v1/legal_rules?id=eq.{temp_rule_id}",
                headers=_headers(svc, svc),
            )
            client.delete(
                f"{base}/rest/v1/suppliers?id=eq.{temp_supplier_id}",
                headers=_headers(svc, svc),
            )
            for uid in created_users:
                client.delete(
                    f"{base}/auth/v1/admin/users/{uid}",
                    headers=_headers(svc, svc),
                )
            leftover = client.get(
                f"{base}/rest/v1/legal_rules?id=eq.{temp_rule_id}&select=id",
                headers=_headers(svc, svc),
            )
            if leftover.status_code == 200:
                print(f"[CLEANUP] temp legal_rule rows remaining={len(leftover.json())}")
            leftover_sup = client.get(
                f"{base}/rest/v1/suppliers?id=eq.{temp_supplier_id}&select=id",
                headers=_headers(svc, svc),
            )
            if leftover_sup.status_code == 200:
                print(f"[CLEANUP] temp supplier rows remaining={len(leftover_sup.json())}")
