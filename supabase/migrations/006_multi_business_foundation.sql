-- FLUXORA Phase 1: Multi-business, 5-city MP location, and 3-stage lifecycle foundation
-- Migration: 006_multi_business_foundation.sql
--
-- Backward-compatible additive migration on public.ideas:
--   - Preserves all existing rows, user ownership, RLS policies, consents, and snapshots.
--   - Keeps legacy free-text business_type and city columns untouched.
--   - Adds nullable stable IDs (category_id, city_id), separate district,
--     business_stage ('idea' | 'planning' | 'ongoing'), and stage_profile jsonb.
--   - Never disables RLS.
-- Rollback companion: supabase/migrations/006_multi_business_foundation.down.sql

begin;

alter table public.ideas
  add column if not exists category_id text,
  add column if not exists city_id text,
  add column if not exists district text,
  add column if not exists business_stage text not null default 'idea',
  add column if not exists stage_profile jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'ideas_category_id_check'
      and conrelid = 'public.ideas'::regclass
  ) then
    alter table public.ideas
      add constraint ideas_category_id_check
      check (
        category_id is null
        or category_id in (
          'food_restaurants',
          'general_kirana',
          'clothing_fashion',
          'hotels_lodges',
          'snacks_cafes',
          'mess_tiffin',
          'beauty_personal_care',
          'electronics_mobile',
          'pharmacy_medical',
          'stationery_books',
          'dairy_sweets',
          'hardware_building',
          'automobile_services',
          'home_furniture',
          'ecommerce_online'
        )
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'ideas_city_id_check'
      and conrelid = 'public.ideas'::regclass
  ) then
    alter table public.ideas
      add constraint ideas_city_id_check
      check (
        city_id is null
        or city_id in ('bhopal', 'rewa', 'sagar', 'jabalpur', 'indore')
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'ideas_district_non_empty_check'
      and conrelid = 'public.ideas'::regclass
  ) then
    alter table public.ideas
      add constraint ideas_district_non_empty_check
      check (district is null or char_length(btrim(district)) > 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'ideas_business_stage_check'
      and conrelid = 'public.ideas'::regclass
  ) then
    alter table public.ideas
      add constraint ideas_business_stage_check
      check (business_stage in ('idea', 'planning', 'ongoing'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'ideas_stage_profile_object_check'
      and conrelid = 'public.ideas'::regclass
  ) then
    alter table public.ideas
      add constraint ideas_stage_profile_object_check
      check (jsonb_typeof(stage_profile) = 'object');
  end if;
end $$;

create index if not exists ideas_user_category_idx on public.ideas (user_id, category_id);
create index if not exists ideas_user_city_idx on public.ideas (user_id, city_id);
create index if not exists ideas_user_stage_idx on public.ideas (user_id, business_stage);

-- Explicitly confirm RLS stays enabled (no policy weakening).
alter table public.ideas enable row level security;

commit;
