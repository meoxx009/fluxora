-- FLUXORA Phase 4: Extended public-source supplier intelligence metadata
-- Migration: 007_supplier_intelligence.sql
--
-- Backward-compatible additive migration on public.suppliers:
--   - Preserves existing UUIDv5 IDs, legacy category values, source_link, added_on,
--     supplier_shortlist FKs, and RLS policies.
--   - Adds optional metadata fields; NULL means honestly not published / unavailable.
-- Rollback companion: supabase/migrations/007_supplier_intelligence.down.sql

begin;

alter table public.suppliers
  add column if not exists business_category_id text,
  add column if not exists district text,
  add column if not exists address text,
  add column if not exists phone text,
  add column if not exists source_type text,
  add column if not exists source_status text,
  add column if not exists last_checked_on date,
  add column if not exists description text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'suppliers_source_status_check'
      and conrelid = 'public.suppliers'::regclass
  ) then
    alter table public.suppliers
      add constraint suppliers_source_status_check
      check (
        source_status is null
        or source_status in (
          'Official Website Found',
          'Public Listing Found',
          'Contact Information Unavailable',
          'Recently Checked',
          'Needs Rechecking'
        )
      );
  end if;
end $$;

create index if not exists suppliers_city_idx on public.suppliers (city);
create index if not exists suppliers_business_category_id_idx on public.suppliers (business_category_id);

-- Explicitly keep RLS enabled.
alter table public.suppliers enable row level security;

commit;