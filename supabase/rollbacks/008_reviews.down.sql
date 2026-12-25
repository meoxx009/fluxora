-- Rollback script for 008_reviews.sql

begin;

drop view if exists public.approved_reviews;
drop index if exists public.reviews_status_created_idx;
drop index if exists public.reviews_email_text_unique_idx;
drop table if exists public.reviews;

commit;