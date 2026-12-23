# Supabase Setup & Migrations

This directory holds FLUXORA's database configuration, SQL migrations, RLS policies, and seed scaffold matching `DATABASE_SCHEMA.md` and `ARCHITECTURE.md` §11.

## Layout
- `config.toml` — Local Supabase CLI configuration (no secrets).
- `migrations/001_init.sql` — All 14 tables, PKs/FKs, constraints, indexes, and triggers.
- `migrations/002_policies.sql` — RLS enablement, least-privilege grants/revokes, and policies for all 14 tables.
- `policies.sql` — Mirror of `migrations/002_policies.sql` (parity checked by `apps/api/tests/test_database_schema.py`).
- `seed.sql` — Idempotent seed scaffold (populated in T3.1 and T3.3 from verified JSON files; no fabricated data).

## Local Validation (requires Supabase CLI + Docker Desktop running)
```bash
supabase start
supabase db reset       # runs migrations/001_init.sql, 002_policies.sql, and seed.sql
supabase db lint
```

## Pushing to a Live Supabase Project (authorized maintainers only)
```bash
supabase login
supabase link --project-ref <YOUR_PROJECT_REF>
supabase db push
```

## Security Notes
- Never commit API keys, database passwords, or `SUPABASE_SERVICE_ROLE_KEY`.
- `cache`, `waitlist`, and `contact_messages` have RLS enabled, zero client policies, and revoked `anon`/`authenticated` grants.
- Live 2-user RLS isolation tests are tracked in task **T2.6** (`TESTING.md` §5).
