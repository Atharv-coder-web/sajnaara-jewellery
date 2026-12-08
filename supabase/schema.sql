-- SAJNAARA JEWELLERY product catalogue
-- Run this in Supabase SQL Editor. Never expose the service_role key in the website.

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id text primary key,
  sku text not null unique,
  name text not null,
  category text not null check (category in ('earrings','bangles','bracelets','rings','hair-accessories')),
  price integer not null check (price > 0),
  original_price integer not null default 0 check (original_price >= 0),
  description text not null default '',
  details text not null default '',
  material text not null default '',
  colour text not null default '',
  size text not null default '',
  tags text[] not null default '{}',
  images text[] not null default '{}',
  in_stock boolean not null default true,
  is_sample boolean not null default true,
  is_active boolean not null default false,
  is_orderable boolean not null default false,
  featured boolean not null default false,
  date_added date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Existing rows become non-orderable samples until an admin explicitly verifies them.
alter table public.products add column if not exists is_sample boolean not null default true;
alter table public.products add column if not exists is_active boolean not null default false;
alter table public.products add column if not exists is_orderable boolean not null default false;

-- Any pre-existing contradictory status is made non-orderable before the constraint is added.
update public.products set is_orderable = false where is_orderable and not in_stock;

alter table public.products drop constraint if exists products_orderable_status_check;
alter table public.products add constraint products_orderable_status_check
  check (not is_orderable or (is_active and not is_sample and in_stock));

alter table public.admin_users enable row level security;
alter table public.products enable row level security;

drop policy if exists "Admins can read their own admin record" on public.admin_users;
create policy "Admins can read their own admin record" on public.admin_users
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "Public can read products" on public.products;
create policy "Public can read products" on public.products
  for select to anon, authenticated using (true);

drop policy if exists "Admins can insert products" on public.products;
create policy "Admins can insert products" on public.products
  for insert to authenticated with check (
    exists (select 1 from public.admin_users where user_id = auth.uid())
  );

drop policy if exists "Admins can update products" on public.products;
create policy "Admins can update products" on public.products
  for update to authenticated using (
    exists (select 1 from public.admin_users where user_id = auth.uid())
  ) with check (
    exists (select 1 from public.admin_users where user_id = auth.uid())
  );

drop policy if exists "Admins can delete products" on public.products;
create policy "Admins can delete products" on public.products
  for delete to authenticated using (
    exists (select 1 from public.admin_users where user_id = auth.uid())
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "Public can view product images" on storage.objects;
create policy "Public can view product images" on storage.objects
  for select to anon, authenticated using (bucket_id = 'product-images');

drop policy if exists "Admins can upload product images" on storage.objects;
create policy "Admins can upload product images" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'product-images' and
    exists (select 1 from public.admin_users where user_id = auth.uid())
  );

drop policy if exists "Admins can update product images" on storage.objects;
create policy "Admins can update product images" on storage.objects
  for update to authenticated using (
    bucket_id = 'product-images' and
    exists (select 1 from public.admin_users where user_id = auth.uid())
  );

drop policy if exists "Admins can delete product images" on storage.objects;
create policy "Admins can delete product images" on storage.objects
  for delete to authenticated using (
    bucket_id = 'product-images' and
    exists (select 1 from public.admin_users where user_id = auth.uid())
  );
