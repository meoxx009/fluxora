# DATABASE_SCHEMA.md (Supabase Postgres)

## 1. Tables (migration `001_init.sql`)
```sql
-- profiles (1:1 with auth.users)
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  created_at timestamptz not null default now()
);

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  policy_version text not null,
  accepted_at timestamptz not null default now(),
  constraint consents_user_policy_version_key unique (user_id, policy_version) -- added in 003_consents_unique.sql
);

create table public.ideas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  business_type text not null,
  city text not null,
  budget_inr integer not null check (budget_inr > 0),
  selected_opportunity jsonb,
  -- Added in 006_multi_business_foundation.sql (Phase 1 backward-compatible expansion)
  category_id text check (category_id is null or category_id in (
    'food_restaurants','general_kirana','clothing_fashion','hotels_lodges','snacks_cafes',
    'mess_tiffin','beauty_personal_care','electronics_mobile','pharmacy_medical',
    'stationery_books','dairy_sweets','hardware_building','automobile_services',
    'home_furniture','ecommerce_online'
  )),
  city_id text check (city_id is null or city_id in ('bhopal','rewa','sagar','jabalpur','indore')),
  district text,
  business_stage text not null default 'idea' check (business_stage in ('idea','planning','ongoing')),
  stage_profile jsonb not null default '{}'::jsonb check (jsonb_typeof(stage_profile) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.radar_results (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  results jsonb not null,           -- top opportunities, scores, signals with provenance
  created_at timestamptz not null default now()
);

create table public.finance_inputs (
  idea_id uuid primary key references public.ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  inputs jsonb not null,            -- price, unit cost, fees, fixed costs, etc.
  outputs jsonb,
  updated_at timestamptz not null default now()
);

create table public.simulations (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,               -- "Base", "Price +10%"
  assumptions jsonb not null,       -- distributions, seed, N
  result jsonb not null,            -- p10, p50, p90, prob_profit, break_even, tornado
  created_at timestamptz not null default now()
);

create table public.legal_progress (
  idea_id uuid not null references public.ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rule_id uuid not null references public.legal_rules(id) on delete cascade,
  done boolean not null default false,
  primary key (idea_id, rule_id)
);

-- Added in 004_legal_conditions.sql (per-idea Yes/No/Not sure answers for applies_if tokens)
create table public.legal_conditions (
  idea_id uuid primary key references public.ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),
  updated_at timestamptz not null default now()
);

create table public.blueprints (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  snapshot jsonb not null,          -- frozen copy of data used for the PDF
  pdf_path text,
  created_at timestamptz not null default now()
);

-- Reference data (public read, admin write)
create table public.legal_rules (
  id uuid primary key default gen_random_uuid(),
  category text not null,           -- cosmetics | apparel | food
  state text not null,              -- 'ALL' or state name
  step_order int not null,
  title text not null,
  description text not null,
  authority text not null,
  official_link text not null,
  applies_if text,
  last_verified date not null
);

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null check (category in ('cosmetics', 'apparel', 'food')), -- constraint added in 005_suppliers_shortlist.sql
  city text, state text,
  product text,                     -- added in 005_suppliers_shortlist.sql
  moq text,
  price_range text,                 -- added in 005_suppliers_shortlist.sql
  website text,                     -- added in 005_suppliers_shortlist.sql
  source_link text not null,
  added_on date not null default current_date
);

-- Added in 005_suppliers_shortlist.sql (per-idea supplier shortlist with owner + parent-idea RLS)
create table public.supplier_shortlist (
  idea_id uuid not null references public.ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (idea_id, supplier_id)
);

-- Infrastructure
create table public.cache (
  key text primary key,
  value jsonb not null,
  expires_at timestamptz not null
);

create table public.waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  source text,
  created_at timestamptz not null default now()
);

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text, email text not null, message text not null,
  created_at timestamptz not null default now()
);

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  page text, rating int check (rating between 1 and 5), comment text,
  created_at timestamptz not null default now()
);

create index on public.ideas (user_id);
create index on public.simulations (idea_id);
create index on public.legal_rules (category, state, step_order);
create index on public.cache (expires_at);
```

## 2. RLS (`002_policies.sql`)
```sql
-- Enable RLS everywhere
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

-- Owner-only tables (repeat pattern for each)
create policy "own rows" on public.ideas
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
-- same for: profiles (user_id), consents, radar_results, finance_inputs,
-- simulations, legal_progress, blueprints

-- Public read-only reference data
create policy "public read" on public.legal_rules for select using (true);
create policy "public read" on public.suppliers  for select using (true);

-- Feedback: authenticated insert, no read for clients
create policy "insert feedback" on public.feedback
  for insert to authenticated with check (user_id = auth.uid());

-- cache, waitlist, contact_messages: NO client policies.
-- Accessed only by FastAPI using the service-role key (server side).
```

## 3. Triggers
- On `auth.users` insert → create `profiles` row.
- `updated_at` auto-update trigger on `ideas` and `finance_inputs`.

## 4. Data lifecycle
- Account deletion: delete `auth.users` row (via server-side admin call) → cascades to all user tables.
- Cache cleanup: scheduled delete of `expires_at < now()` (cron or on-read).
- Seed: `seed.sql` loads `legal_rules`, `suppliers` from the JSON files (JSON is source of truth in git).

## 5. JSON shapes (documented contracts)
```jsonc
// radar_results.results[]
{ "niche": "Vegan perfumes", "score": 78, "confidence": "medium",
  "signals": [{ "name": "search_interest", "value": 72, "provenance": "live", "note": "relative interest" }],
  "evidence": ["..."], "risks": ["..."], "validation_steps": ["...","...","..."] }

// simulations.result
{ "p10": -15000, "p50": 35000, "p90": 60000, "prob_profit": 0.74,
  "break_even_units": 420, "tornado": [{ "input": "conversionRate", "low": -20000, "high": 48000 }],
  "seed": 42, "runs": 5000 }
```
