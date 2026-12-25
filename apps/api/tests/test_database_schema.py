from pathlib import Path
import re
import tomllib

REPO_ROOT = Path(__file__).resolve().parents[3]
SUPABASE_DIR = REPO_ROOT / "supabase"
INIT_SQL = SUPABASE_DIR / "migrations" / "001_init.sql"
POLICIES_MIGRATION_SQL = SUPABASE_DIR / "migrations" / "002_policies.sql"
POLICIES_MIRROR_SQL = SUPABASE_DIR / "policies.sql"
LEGAL_CONDITIONS_MIGRATION_SQL = SUPABASE_DIR / "migrations" / "004_legal_conditions.sql"
SUPPLIERS_SHORTLIST_MIGRATION_SQL = SUPABASE_DIR / "migrations" / "005_suppliers_shortlist.sql"
SEED_SQL = SUPABASE_DIR / "seed.sql"
CONFIG_TOML = SUPABASE_DIR / "config.toml"

ALL_TABLES = [
    "profiles",
    "consents",
    "ideas",
    "radar_results",
    "finance_inputs",
    "simulations",
    "legal_rules",
    "legal_progress",
    "blueprints",
    "suppliers",
    "cache",
    "waitlist",
    "contact_messages",
    "feedback",
]

OWNER_ONLY_TABLES = [
    "profiles",
    "consents",
    "ideas",
    "radar_results",
    "finance_inputs",
    "simulations",
    "legal_progress",
    "blueprints",
]

IDEA_CHILD_TABLES = [
    "radar_results",
    "finance_inputs",
    "simulations",
    "legal_progress",
    "blueprints",
]

SERVER_ONLY_TABLES = [
    "cache",
    "waitlist",
    "contact_messages",
]


def _strip_sql_comments(sql: str) -> str:
    without_block = re.sub(r"/\*.*?\*/", "", sql, flags=re.DOTALL)
    return re.sub(r"--[^\n]*", "", without_block)


def _balanced_parens_and_quotes(sql: str) -> tuple[int, bool]:
    cleaned = _strip_sql_comments(sql)
    depth = 0
    in_single_quote = False
    i = 0
    while i < len(cleaned):
        ch = cleaned[i]
        if ch == "'":
            if in_single_quote and i + 1 < len(cleaned) and cleaned[i + 1] == "'":
                i += 2
                continue
            in_single_quote = not in_single_quote
        elif not in_single_quote:
            if ch == "(":
                depth += 1
            elif ch == ")":
                depth -= 1
                if depth < 0:
                    return depth, in_single_quote
        i += 1
    return depth, in_single_quote


def test_supabase_config_toml_valid_and_secret_free() -> None:
    raw = CONFIG_TOML.read_text(encoding="utf-8")
    parsed = tomllib.loads(raw)

    assert parsed["project_id"] == "fluxora"
    assert parsed["db"]["major_version"] == 17
    assert parsed["db"]["migrations"]["enabled"] is True
    assert parsed["auth"]["enable_anonymous_sign_ins"] is False
    assert parsed["auth"]["email"]["enable_confirmations"] is False
    assert "http://localhost:3000/auth/callback" in parsed["auth"]["additional_redirect_urls"]

    for forbidden in ["service_role", "eyJ", "AIza", "sk-", "postgres://"]:
        assert forbidden not in raw


def test_all_sql_files_have_balanced_syntax_and_transactions() -> None:
    for path in [INIT_SQL, POLICIES_MIGRATION_SQL, SEED_SQL]:
        sql = path.read_text(encoding="utf-8")
        depth, in_quote = _balanced_parens_and_quotes(sql)
        assert depth == 0, f"Unbalanced parentheses in {path.name}"
        assert in_quote is False, f"Unclosed single quote in {path.name}"
        cleaned = _strip_sql_comments(sql).lower()
        assert "begin;" in cleaned, f"Missing BEGIN in {path.name}"
        assert "commit;" in cleaned, f"Missing COMMIT in {path.name}"


def test_init_migration_defines_all_tables_in_fk_order() -> None:
    cleaned = _strip_sql_comments(INIT_SQL.read_text(encoding="utf-8")).lower()
    created_tables = re.findall(r"create table public\.([a-z_]+)\s*\(", cleaned)

    assert set(created_tables) == set(ALL_TABLES)
    assert len(created_tables) == len(ALL_TABLES)
    # legal_rules must be created before legal_progress due to FK constraint.
    assert created_tables.index("legal_rules") < created_tables.index("legal_progress")
    # ideas must be created before its child tables.
    ideas_idx = created_tables.index("ideas")
    for child in IDEA_CHILD_TABLES:
        assert ideas_idx < created_tables.index(child)


def test_init_migration_constraints_indexes_and_triggers() -> None:
    cleaned = _strip_sql_comments(INIT_SQL.read_text(encoding="utf-8")).lower()

    # Core constraints from DATABASE_SCHEMA.md
    assert "budget_inr integer not null check (budget_inr > 0)" in cleaned
    assert "rating int check (rating between 1 and 5)" in cleaned
    assert "category in ('cosmetics', 'apparel', 'food')" in cleaned
    assert "primary key (idea_id, rule_id)" in cleaned
    assert "references auth.users(id) on delete set null" in cleaned
    assert "references public.legal_rules(id) on delete cascade" in cleaned
    assert "email text not null unique" in cleaned

    # Required indexes
    for expected_index in [
        "on public.ideas (user_id)",
        "on public.simulations (idea_id)",
        "on public.legal_rules (category, state, step_order)",
        "on public.cache (expires_at)",
    ]:
        assert expected_index in cleaned

    # Triggers with safe search_path
    assert "create or replace function public.set_updated_at()" in cleaned
    assert "create or replace function public.handle_new_user()" in cleaned
    assert cleaned.count("set search_path = public") >= 2
    assert "on auth.users" in cleaned
    assert "on public.ideas" in cleaned
    assert "on public.finance_inputs" in cleaned
    assert "on conflict (user_id) do nothing" in cleaned


def test_policies_enable_rls_on_every_table() -> None:
    cleaned = _strip_sql_comments(POLICIES_MIGRATION_SQL.read_text(encoding="utf-8")).lower()
    for table in ALL_TABLES:
        assert f"alter table public.{table} enable row level security;" in cleaned


def test_policies_enforce_least_privilege_and_parent_idea_ownership() -> None:
    cleaned = _strip_sql_comments(POLICIES_MIGRATION_SQL.read_text(encoding="utf-8")).lower()

    # Owner policies scoped strictly to authenticated role
    for table in OWNER_ONLY_TABLES:
        assert f'create policy "own rows" on public.{table}' in cleaned
        assert f"revoke all on table public.{table} from anon, authenticated;" in cleaned
        assert f"grant select, insert, update, delete on table public.{table} to authenticated;" in cleaned

    # Idea-child tables must check parent ideas ownership inside RLS
    for table in IDEA_CHILD_TABLES:
        assert f"i.id = {table}.idea_id and i.user_id = auth.uid()" in cleaned

    # Reference data: SELECT only for anon/authenticated
    for table in ["legal_rules", "suppliers"]:
        assert f'create policy "public read" on public.{table}' in cleaned
        assert f"grant select on table public.{table} to anon, authenticated;" in cleaned

    # Feedback: INSERT only for authenticated, no client read
    assert 'create policy "insert feedback" on public.feedback' in cleaned
    assert "grant insert on table public.feedback to authenticated;" in cleaned

    # Server-only tables: zero client policies, privileges revoked
    for table in SERVER_ONLY_TABLES:
        assert f"revoke all on table public.{table} from anon, authenticated;" in cleaned
        assert not re.search(rf"create policy\s+\"[^\"]+\"\s+on\s+public\.{table}\b", cleaned)
        assert not re.search(
            rf"grant\s+[^;]+\s+on\s+table\s+public\.{table}\s+to\s+(anon|authenticated)", cleaned
        )


def test_policies_mirror_matches_migration() -> None:
    assert POLICIES_MIRROR_SQL.read_text(encoding="utf-8") == POLICIES_MIGRATION_SQL.read_text(
        encoding="utf-8"
    )


def test_seed_scaffold_contains_no_fabricated_data_or_secrets() -> None:
    cleaned = _strip_sql_comments(SEED_SQL.read_text(encoding="utf-8")).lower()
    assert "insert into" not in cleaned
    for path in [
        CONFIG_TOML,
        INIT_SQL,
        POLICIES_MIGRATION_SQL,
        POLICIES_MIRROR_SQL,
        LEGAL_CONDITIONS_MIGRATION_SQL,
        SUPPLIERS_SHORTLIST_MIGRATION_SQL,
        SEED_SQL,
    ]:
        text = path.read_text(encoding="utf-8")
        assert not re.search(r"sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{20,}|eyJ[A-Za-z0-9_-]{20,}", text)


def test_legal_conditions_migration_enables_owner_rls_and_trigger() -> None:
    sql = LEGAL_CONDITIONS_MIGRATION_SQL.read_text(encoding="utf-8")
    depth, in_quote = _balanced_parens_and_quotes(sql)
    assert depth == 0
    assert in_quote is False
    cleaned = _strip_sql_comments(sql).lower()
    assert "begin;" in cleaned and "commit;" in cleaned
    assert "create table if not exists public.legal_conditions" in cleaned
    assert "alter table public.legal_conditions enable row level security;" in cleaned
    assert "revoke all on table public.legal_conditions from anon, authenticated;" in cleaned
    assert "grant select, insert, update, delete on table public.legal_conditions to authenticated;" in cleaned
    assert "i.id = legal_conditions.idea_id and i.user_id = auth.uid()" in cleaned
    assert "legal_conditions_set_updated_at" in cleaned


def test_suppliers_shortlist_migration_extends_schema_and_enables_rls() -> None:
    sql = SUPPLIERS_SHORTLIST_MIGRATION_SQL.read_text(encoding="utf-8")
    depth, in_quote = _balanced_parens_and_quotes(sql)
    assert depth == 0
    assert in_quote is False
    cleaned = _strip_sql_comments(sql).lower()
    assert "begin;" in cleaned and "commit;" in cleaned
    assert "add column if not exists product text" in cleaned
    assert "add column if not exists price_range text" in cleaned
    assert "add column if not exists website text" in cleaned
    assert "create table if not exists public.supplier_shortlist" in cleaned
    assert "alter table public.supplier_shortlist enable row level security;" in cleaned
    assert "revoke all on table public.supplier_shortlist from anon, authenticated;" in cleaned
    assert "grant select, insert, update, delete on table public.supplier_shortlist to authenticated;" in cleaned
    assert "i.id = supplier_shortlist.idea_id and i.user_id = auth.uid()" in cleaned
