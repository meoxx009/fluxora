-- FLUXORA seed scaffold (idempotent)
-- IMPORTANT (RULES.md #3, #5, #6):
-- Do NOT insert fabricated legal rules or unverified suppliers here.
-- Source-of-truth reference data will be authored in Git JSON files:
--   - apps/api/data/legal_rules.json (task T3.1: 3 categories x 3 states, official links + last_verified)
--   - apps/api/data/suppliers.json   (task T3.3: 15-20 curated public-source suppliers with source links)
-- Use deterministic UUIDs in generated INSERT ... ON CONFLICT (id) DO NOTHING/UPDATE
-- statements so re-seeding never orphans public.legal_progress(rule_id) rows.

begin;

-- Example template (populate only from verified JSON in T3.1 / T3.3):
-- insert into public.legal_rules (
--   id, category, state, step_order, title, description, authority, official_link, applies_if, last_verified
-- ) values (
--   '00000000-0000-0000-0000-000000000000',
--   'cosmetics',
--   'ALL',
--   1,
--   '<verified title>',
--   '<verified explanation>',
--   '<official authority>',
--   'https://<official-gov-url>',
--   null,
--   '2026-12-24'
-- ) on conflict (id) do nothing;

-- insert into public.suppliers (
--   id, name, category, city, state, moq, source_link, added_on
-- ) values (
--   '00000000-0000-0000-0000-000000000000',
--   '<curated supplier name>',
--   'cosmetics',
--   '<city>',
--   '<state>',
--   '<MOQ range>',
--   'https://<public-source-url>',
--   '2026-12-24'
-- ) on conflict (id) do nothing;

commit;
