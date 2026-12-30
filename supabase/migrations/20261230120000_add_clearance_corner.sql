-- Clearance Corner: optional timed offers on existing Production products.
alter table public.products
  add column if not exists clearance_enabled boolean not null default false,
  add column if not exists clearance_price integer,
  add column if not exists clearance_starts_at timestamptz,
  add column if not exists clearance_ends_at timestamptz;

alter table public.products
  drop constraint if exists products_clearance_price_check;
alter table public.products
  add constraint products_clearance_price_check
  check (clearance_price is null or (clearance_price > 0 and clearance_price < price));

alter table public.products
  drop constraint if exists products_clearance_window_check;
alter table public.products
  add constraint products_clearance_window_check
  check (clearance_starts_at is null or clearance_ends_at is null or clearance_ends_at > clearance_starts_at);

create index if not exists products_clearance_active_ends_idx
  on public.products (clearance_ends_at)
  where clearance_enabled = true and is_active = true and is_sample = false;
