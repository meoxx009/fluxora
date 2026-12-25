-- FLUXORA Phase 6: Customer reviews with private email protection and moderation
-- Migration: 008_reviews.sql
--
-- Privacy & honesty guarantees:
--   - Raw email addresses are NEVER publicly readable (all direct access revoked from anon/authenticated).
--   - Public reads use the `public.approved_reviews` view exposing ONLY
--     (id, full_name, rating, review_text, created_at) where status = 'approved'.
--   - All submissions default to status = 'pending' and require explicit moderation approval.
--   - Unique normalized index prevents duplicate submissions for the same email + review text.
-- Rollback companion: supabase/migrations/008_reviews.down.sql

begin;

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(btrim(full_name)) between 2 and 80),
  email text not null check (char_length(btrim(email)) between 5 and 254),
  rating integer not null check (rating between 1 and 5),
  review_text text not null check (char_length(btrim(review_text)) between 10 and 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  moderated_at timestamptz
);

create unique index if not exists reviews_email_text_unique_idx
  on public.reviews (lower(btrim(email)), md5(lower(btrim(review_text))));

create index if not exists reviews_status_created_idx
  on public.reviews (status, created_at desc);

alter table public.reviews enable row level security;

-- Strictly lock base table: emails and pending/rejected rows are server/service_role only.
revoke all on table public.reviews from anon, authenticated;
grant all on table public.reviews to service_role;

-- Public read-only projection without email addresses or unmoderated entries.
create or replace view public.approved_reviews
with (security_invoker = false)
as
  select id, full_name, rating, review_text, created_at
  from public.reviews
  where status = 'approved'
  order by created_at desc;

revoke all on public.approved_reviews from public;
grant select on public.approved_reviews to anon, authenticated, service_role;

commit;