-- Rollback script for 007_supplier_intelligence.sql
-- Drops ONLY Phase 4 additive columns, constraint, and indexes on public.suppliers.

begin;

drop index if exists public.suppliers_business_category_id_idx;
drop index if exists public.suppliers_city_idx;

alter table public.suppliers
  drop constraint if exists suppliers_source_status_check;

alter table public.suppliers
  drop column if exists description,
  drop column if exists last_checked_on,
  drop column if exists source_status,
  drop column if exists source_type,
  drop column if exists phone,
  drop column if exists address,
  drop column if exists district,
  drop column if exists business_category_id;

commit;