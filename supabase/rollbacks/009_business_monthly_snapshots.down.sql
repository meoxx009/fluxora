-- Manual rollback companion for 009_business_monthly_snapshots.sql.
-- Stored outside supabase/migrations/ so Supabase CLI never auto-runs it.

begin;

drop policy if exists "bms_delete_own" on public.business_monthly_snapshots;
drop policy if exists "bms_update_own" on public.business_monthly_snapshots;
drop policy if exists "bms_insert_own" on public.business_monthly_snapshots;
drop policy if exists "bms_select_own" on public.business_monthly_snapshots;

drop table if exists public.business_monthly_snapshots;

commit;
