-- FLUXORA Row Level Security & least-privilege grants (matches DATABASE_SCHEMA.md §2)
-- Migration: 002_policies.sql
-- Keep supabase/policies.sql synchronized with this file (verified by pytest).

begin;

-- ---------------------------------------------------------------------------
-- Enable RLS on every table in public schema (14/14)
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.consents enable row level security;
alter table public.ideas enable row level security;
alter table public.radar_results enable row level security;
alter table public.finance_inputs enable row level security;
alter table public.simulations enable row level security;
alter table public.legal_progress enable row level security;
alter table public.blueprints enable row level security;
alter table public.legal_rules enable row level security;
alter table public.suppliers enable row level security;
alter table public.cache enable row level security;
alter table public.waitlist enable row level security;
alter table public.contact_messages enable row level security;
alter table public.feedback enable row level security;

-- ---------------------------------------------------------------------------
-- Least-privilege table permissions
-- ---------------------------------------------------------------------------

-- Server-only infrastructure/submission tables: no client role access.
revoke all on table public.cache from anon, authenticated;
revoke all on table public.waitlist from anon, authenticated;
revoke all on table public.contact_messages from anon, authenticated;

-- User-owned tables: authenticated only; anon has no privileges.
revoke all on table public.profiles from anon, authenticated;
revoke all on table public.consents from anon, authenticated;
revoke all on table public.ideas from anon, authenticated;
revoke all on table public.radar_results from anon, authenticated;
revoke all on table public.finance_inputs from anon, authenticated;
revoke all on table public.simulations from anon, authenticated;
revoke all on table public.legal_progress from anon, authenticated;
revoke all on table public.blueprints from anon, authenticated;

grant select, insert, update, delete on table public.profiles to authenticated;
grant select, insert, update, delete on table public.consents to authenticated;
grant select, insert, update, delete on table public.ideas to authenticated;
grant select, insert, update, delete on table public.radar_results to authenticated;
grant select, insert, update, delete on table public.finance_inputs to authenticated;
grant select, insert, update, delete on table public.simulations to authenticated;
grant select, insert, update, delete on table public.legal_progress to authenticated;
grant select, insert, update, delete on table public.blueprints to authenticated;

-- Public read-only reference data: SELECT only for clients.
revoke all on table public.legal_rules from anon, authenticated;
revoke all on table public.suppliers from anon, authenticated;
grant select on table public.legal_rules to anon, authenticated;
grant select on table public.suppliers to anon, authenticated;

-- Feedback: authenticated INSERT only; no client read/update/delete.
revoke all on table public.feedback from anon, authenticated;
grant insert on table public.feedback to authenticated;

-- Ensure service_role retains full server-side access.
grant all on table public.profiles to service_role;
grant all on table public.consents to service_role;
grant all on table public.ideas to service_role;
grant all on table public.radar_results to service_role;
grant all on table public.finance_inputs to service_role;
grant all on table public.simulations to service_role;
grant all on table public.legal_progress to service_role;
grant all on table public.blueprints to service_role;
grant all on table public.legal_rules to service_role;
grant all on table public.suppliers to service_role;
grant all on table public.cache to service_role;
grant all on table public.waitlist to service_role;
grant all on table public.contact_messages to service_role;
grant all on table public.feedback to service_role;

-- ---------------------------------------------------------------------------
-- Owner-only RLS policies
-- ---------------------------------------------------------------------------

drop policy if exists "own rows" on public.profiles;
create policy "own rows" on public.profiles
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "own rows" on public.consents;
create policy "own rows" on public.consents
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "own rows" on public.ideas;
create policy "own rows" on public.ideas
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Idea-child tables verify both user_id and ownership of the parent idea row.
drop policy if exists "own rows" on public.radar_results;
create policy "own rows" on public.radar_results
  for all to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.ideas i
      where i.id = radar_results.idea_id and i.user_id = auth.uid()
    )
  )
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.ideas i
      where i.id = radar_results.idea_id and i.user_id = auth.uid()
    )
  );

drop policy if exists "own rows" on public.finance_inputs;
create policy "own rows" on public.finance_inputs
  for all to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.ideas i
      where i.id = finance_inputs.idea_id and i.user_id = auth.uid()
    )
  )
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.ideas i
      where i.id = finance_inputs.idea_id and i.user_id = auth.uid()
    )
  );

drop policy if exists "own rows" on public.simulations;
create policy "own rows" on public.simulations
  for all to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.ideas i
      where i.id = simulations.idea_id and i.user_id = auth.uid()
    )
  )
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.ideas i
      where i.id = simulations.idea_id and i.user_id = auth.uid()
    )
  );

drop policy if exists "own rows" on public.legal_progress;
create policy "own rows" on public.legal_progress
  for all to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.ideas i
      where i.id = legal_progress.idea_id and i.user_id = auth.uid()
    )
  )
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.ideas i
      where i.id = legal_progress.idea_id and i.user_id = auth.uid()
    )
  );

drop policy if exists "own rows" on public.blueprints;
create policy "own rows" on public.blueprints
  for all to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.ideas i
      where i.id = blueprints.idea_id and i.user_id = auth.uid()
    )
  )
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.ideas i
      where i.id = blueprints.idea_id and i.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- Public read-only reference data policies
-- ---------------------------------------------------------------------------

drop policy if exists "public read" on public.legal_rules;
create policy "public read" on public.legal_rules
  for select to anon, authenticated
  using (true);

drop policy if exists "public read" on public.suppliers;
create policy "public read" on public.suppliers
  for select to anon, authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- Feedback: authenticated insert only, no client read
-- ---------------------------------------------------------------------------

drop policy if exists "insert feedback" on public.feedback;
create policy "insert feedback" on public.feedback
  for insert to authenticated
  with check (user_id = auth.uid());

-- cache, waitlist, contact_messages: intentionally NO client policies.
-- Accessed only by FastAPI using the service-role key (server side).

commit;
