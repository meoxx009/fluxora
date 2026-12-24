-- FLUXORA suppliers schema extension & per-idea shortlist table
-- Migration: 005_suppliers_shortlist.sql
-- Adds missing CSV columns (product, price_range, website) to public.suppliers
-- and creates public.supplier_shortlist with owner + parent-idea RLS.
-- Existing columns mapped from CSV: source_url -> source_link, collected_on -> added_on.

begin;

alter table public.suppliers
  add column if not exists product text check (product is null or char_length(btrim(product)) > 0),
  add column if not exists price_range text check (price_range is null or char_length(btrim(price_range)) > 0),
  add column if not exists website text check (website is null or char_length(btrim(website)) > 0);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'suppliers_category_check'
      and conrelid = 'public.suppliers'::regclass
  ) then
    alter table public.suppliers
      add constraint suppliers_category_check
      check (category in ('cosmetics', 'apparel', 'food'));
  end if;
end $$;

create table if not exists public.supplier_shortlist (
  idea_id uuid not null references public.ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (idea_id, supplier_id)
);

create index if not exists supplier_shortlist_user_id_idx on public.supplier_shortlist (user_id);
create index if not exists supplier_shortlist_supplier_id_idx on public.supplier_shortlist (supplier_id);

alter table public.supplier_shortlist enable row level security;

revoke all on table public.supplier_shortlist from anon, authenticated;
grant select, insert, update, delete on table public.supplier_shortlist to authenticated;
grant all on table public.supplier_shortlist to service_role;

drop policy if exists "own rows" on public.supplier_shortlist;
create policy "own rows" on public.supplier_shortlist
  for all to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.ideas i
      where i.id = supplier_shortlist.idea_id and i.user_id = auth.uid()
    )
  )
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.ideas i
      where i.id = supplier_shortlist.idea_id and i.user_id = auth.uid()
    )
  );

commit;
