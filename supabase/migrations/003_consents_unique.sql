-- Deduplicate existing consent rows (keep earliest accepted_at, tie-break by id)
-- and enforce uniqueness per (user_id, policy_version).
-- Migration: 003_consents_unique.sql

begin;

with ranked as (
  select
    id,
    row_number() over (
      partition by user_id, policy_version
      order by accepted_at asc, id asc
    ) as rn
  from public.consents
)
delete from public.consents c
using ranked r
where c.id = r.id
  and r.rn > 1;

alter table public.consents
  add constraint consents_user_policy_version_key
  unique (user_id, policy_version);

commit;
