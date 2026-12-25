-- Migration 009: Ongoing business monthly actuals snapshots (UNAPPLIED — pending owner approval).
-- Additive only: does not alter or remove any existing table or column.
-- Enables real multi-month historical trend charts on the ONGOING Overview Dashboard.

begin;

create table if not exists public.business_monthly_snapshots (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reporting_month text not null check (reporting_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  revenue_inr numeric(14, 2) not null check (revenue_inr >= 0),
  expenses_inr numeric(14, 2) not null check (expenses_inr >= 0),
  sales_orders integer check (sales_orders is null or sales_orders >= 0),
  active_customers integer check (active_customers is null or active_customers >= 0),
  extra_metrics jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint business_monthly_snapshots_unique_month unique (idea_id, reporting_month)
);

create index if not exists business_monthly_snapshots_idea_month_idx
  on public.business_monthly_snapshots (idea_id, reporting_month desc);

create index if not exists business_monthly_snapshots_user_id_idx
  on public.business_monthly_snapshots (user_id);

alter table public.business_monthly_snapshots enable row level security;

-- Owner-only + parent-idea ownership enforcement (matches D15 RLS standard).
drop policy if exists "bms_select_own" on public.business_monthly_snapshots;
create policy "bms_select_own"
  on public.business_monthly_snapshots
  for select
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.ideas i
      where i.id = idea_id and i.user_id = auth.uid()
    )
  );

drop policy if exists "bms_insert_own" on public.business_monthly_snapshots;
create policy "bms_insert_own"
  on public.business_monthly_snapshots
  for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.ideas i
      where i.id = idea_id and i.user_id = auth.uid()
    )
  );

drop policy if exists "bms_update_own" on public.business_monthly_snapshots;
create policy "bms_update_own"
  on public.business_monthly_snapshots
  for update
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.ideas i
      where i.id = idea_id and i.user_id = auth.uid()
    )
  )
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.ideas i
      where i.id = idea_id and i.user_id = auth.uid()
    )
  );

drop policy if exists "bms_delete_own" on public.business_monthly_snapshots;
create policy "bms_delete_own"
  on public.business_monthly_snapshots
  for delete
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.ideas i
      where i.id = idea_id and i.user_id = auth.uid()
    )
  );

commit;
