-- Rollback script for 006_multi_business_foundation.sql
-- Removes ONLY the additive Phase 1 columns, constraints, and indexes from public.ideas.
-- Preserves all legacy columns, user ownership, consents, snapshots, and RLS policies.

begin;

drop index if exists public.ideas_user_stage_idx;
drop index if exists public.ideas_user_city_idx;
drop index if exists public.ideas_user_category_idx;

alter table public.ideas
  drop constraint if exists ideas_stage_profile_object_check,
  drop constraint if exists ideas_business_stage_check,
  drop constraint if exists ideas_district_non_empty_check,
  drop constraint if exists ideas_city_id_check,
  drop constraint if exists ideas_category_id_check;

alter table public.ideas
  drop column if exists stage_profile,
  drop column if exists business_stage,
  drop column if exists district,
  drop column if exists city_id,
  drop column if exists category_id;

commit;
