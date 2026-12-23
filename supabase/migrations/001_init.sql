-- FLUXORA initial schema (matches DATABASE_SCHEMA.md)
-- Migration: 001_init.sql

begin;

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Core user & workspace tables (owner-scoped via RLS in 002_policies.sql)
-- ---------------------------------------------------------------------------

-- profiles (1:1 with auth.users)
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  created_at timestamptz not null default now()
);

-- consents (Privacy + Terms acceptance with policy version)
create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  policy_version text not null check (char_length(btrim(policy_version)) > 0),
  accepted_at timestamptz not null default now()
);

-- ideas (top-level founder idea workspace)
create table public.ideas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) > 0),
  business_type text not null check (char_length(btrim(business_type)) > 0),
  city text not null check (char_length(btrim(city)) > 0),
  budget_inr integer not null check (budget_inr > 0),
  selected_opportunity jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- radar_results (top opportunities, scores, signals with provenance)
create table public.radar_results (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  results jsonb not null,
  created_at timestamptz not null default now()
);

-- finance_inputs (1:1 with idea; client-side finance planner inputs & outputs)
create table public.finance_inputs (
  idea_id uuid primary key references public.ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  inputs jsonb not null,
  outputs jsonb,
  updated_at timestamptz not null default now()
);

-- simulations (saved client-side Decision Simulator runs; backend never recomputes)
create table public.simulations (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) > 0),
  assumptions jsonb not null,
  result jsonb not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Reference data (public read-only, server/admin write)
-- Created before legal_progress so FK constraint resolves cleanly.
-- ---------------------------------------------------------------------------

create table public.legal_rules (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('cosmetics', 'apparel', 'food')),
  state text not null check (char_length(btrim(state)) > 0),
  step_order int not null check (step_order > 0),
  title text not null check (char_length(btrim(title)) > 0),
  description text not null check (char_length(btrim(description)) > 0),
  authority text not null check (char_length(btrim(authority)) > 0),
  official_link text not null check (char_length(btrim(official_link)) > 0),
  applies_if text,
  last_verified date not null
);

-- legal_progress (per-idea checklist state; FK to legal_rules uses stable seeded UUIDs)
create table public.legal_progress (
  idea_id uuid not null references public.ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rule_id uuid not null references public.legal_rules(id) on delete cascade,
  done boolean not null default false,
  primary key (idea_id, rule_id)
);

-- blueprints (frozen snapshot used for server-side PDF export)
create table public.blueprints (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  snapshot jsonb not null,
  pdf_path text,
  created_at timestamptz not null default now()
);

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) > 0),
  category text not null check (char_length(btrim(category)) > 0),
  city text,
  state text,
  moq text,
  source_link text not null check (char_length(btrim(source_link)) > 0),
  added_on date not null default current_date
);

-- ---------------------------------------------------------------------------
-- Infrastructure & public submission tables
-- ---------------------------------------------------------------------------

create table public.cache (
  key text primary key,
  value jsonb not null,
  expires_at timestamptz not null
);

create table public.waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (char_length(btrim(email)) > 0),
  source text,
  created_at timestamptz not null default now()
);

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text,
  email text not null check (char_length(btrim(email)) > 0),
  message text not null check (char_length(btrim(message)) > 0),
  created_at timestamptz not null default now()
);

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  page text,
  rating int check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Indexes (DATABASE_SCHEMA.md + FK/RLS lookup indexes)
-- ---------------------------------------------------------------------------

create index ideas_user_id_idx on public.ideas (user_id);
create index consents_user_id_idx on public.consents (user_id);
create index radar_results_idea_id_idx on public.radar_results (idea_id);
create index radar_results_user_id_idx on public.radar_results (user_id);
create index finance_inputs_user_id_idx on public.finance_inputs (user_id);
create index simulations_idea_id_idx on public.simulations (idea_id);
create index simulations_user_id_idx on public.simulations (user_id);
create index legal_progress_user_id_idx on public.legal_progress (user_id);
create index blueprints_idea_id_idx on public.blueprints (idea_id);
create index blueprints_user_id_idx on public.blueprints (user_id);
create index legal_rules_lookup_idx on public.legal_rules (category, state, step_order);
create index suppliers_lookup_idx on public.suppliers (category, state);
create index cache_expires_at_idx on public.cache (expires_at);
create index feedback_user_id_idx on public.feedback (user_id);

-- ---------------------------------------------------------------------------
-- Triggers (DATABASE_SCHEMA.md §3)
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists ideas_set_updated_at on public.ideas;
create trigger ideas_set_updated_at
  before update on public.ideas
  for each row execute function public.set_updated_at();

drop trigger if exists finance_inputs_set_updated_at on public.finance_inputs;
create trigger finance_inputs_set_updated_at
  before update on public.finance_inputs
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (user_id, full_name)
  values (new.id, nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''))
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

commit;
