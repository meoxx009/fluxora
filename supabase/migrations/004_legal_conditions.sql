-- FLUXORA legal condition answers (per-idea questionnaire state)
-- Migration: 004_legal_conditions.sql
-- Persists founder-stated Yes / No / Not sure answers for legal_rules.applies_if tokens.

begin;

create table if not exists public.legal_conditions (
  idea_id uuid primary key references public.ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),
  updated_at timestamptz not null default now()
);

create index if not exists legal_conditions_user_id_idx on public.legal_conditions (user_id);

drop trigger if exists legal_conditions_set_updated_at on public.legal_conditions;
create trigger legal_conditions_set_updated_at
  before update on public.legal_conditions
  for each row execute function public.set_updated_at();

alter table public.legal_conditions enable row level security;

revoke all on table public.legal_conditions from anon, authenticated;
grant select, insert, update, delete on table public.legal_conditions to authenticated;
grant all on table public.legal_conditions to service_role;

drop policy if exists "own rows" on public.legal_conditions;
create policy "own rows" on public.legal_conditions
  for all to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.ideas i
      where i.id = legal_conditions.idea_id and i.user_id = auth.uid()
    )
  )
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.ideas i
      where i.id = legal_conditions.idea_id and i.user_id = auth.uid()
    )
  );

commit;
