-- Bring the live catalogue schema in line with Admin Dashboard publishing.
-- Existing products remain visible; new customer ordering stays disabled.
begin;

alter table public.products
  add column if not exists is_sample boolean not null default false,
  add column if not exists is_active boolean not null default true,
  add column if not exists is_orderable boolean not null default false,
  add column if not exists stock_quantity integer not null default 0,
  add column if not exists low_stock_threshold integer not null default 3;

alter table public.products
  drop constraint if exists products_category_check;
alter table public.products
  add constraint products_category_check
  check (category = any (array[
    'earrings','bangles','bracelets','rings','hair-accessories','necklaces','sets'
  ]::text[]));

alter table public.products
  drop constraint if exists products_stock_quantity_check;
alter table public.products
  add constraint products_stock_quantity_check check (stock_quantity >= 0);

alter table public.products
  drop constraint if exists products_low_stock_threshold_check;
alter table public.products
  add constraint products_low_stock_threshold_check check (low_stock_threshold >= 0);

-- Preserve the existing live catalogue while applying explicit publication flags.
update public.products
set is_sample = false,
    is_active = true,
    is_orderable = false
where is_sample is distinct from false
   or is_active is distinct from true
   or is_orderable is distinct from false;

drop policy if exists "Public can read products" on public.products;
drop policy if exists "Public can read published products" on public.products;
create policy "Public can read published products"
on public.products
for select
to anon, authenticated
using (is_active = true and is_sample = false);

create index if not exists products_live_catalogue_idx
on public.products (category, date_added desc, created_at desc)
where is_active = true and is_sample = false;

commit;
