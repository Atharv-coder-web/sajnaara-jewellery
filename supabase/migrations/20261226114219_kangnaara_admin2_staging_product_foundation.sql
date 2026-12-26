-- KANGNAARA Admin 2.0: isolated Staging product foundation.
-- No Production project is targeted by this migration.
create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.products (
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
  updated_at timestamptz not null default now(),
  constraint products_orderable_status_check
    check (not is_orderable or (is_active and not is_sample and in_stock))
);

alter table public.admin_users enable row level security;
alter table public.products enable row level security;

create policy "Admins can read their own admin record"
on public.admin_users for select to authenticated
using (user_id = (select auth.uid()));

create policy "Public can read published products"
on public.products for select to anon, authenticated
using (
  (is_active and not is_sample)
  or (
    (select auth.uid()) is not null
    and exists (
      select 1 from public.admin_users
      where user_id = (select auth.uid())
    )
  )
);

create policy "Admins can insert products"
on public.products for insert to authenticated
with check (
  exists (select 1 from public.admin_users where user_id = (select auth.uid()))
);

create policy "Admins can update products"
on public.products for update to authenticated
using (
  exists (select 1 from public.admin_users where user_id = (select auth.uid()))
)
with check (
  exists (select 1 from public.admin_users where user_id = (select auth.uid()))
);

create policy "Admins can delete products"
on public.products for delete to authenticated
using (
  exists (select 1 from public.admin_users where user_id = (select auth.uid()))
);

grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg','image/png','image/webp']);

create policy "Admins can list product images"
on storage.objects for select to authenticated
using (
  bucket_id = 'product-images'
  and exists (select 1 from public.admin_users where user_id = (select auth.uid()))
);

create policy "Admins can upload product images"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'product-images'
  and exists (select 1 from public.admin_users where user_id = (select auth.uid()))
);

create policy "Admins can update product images"
on storage.objects for update to authenticated
using (
  bucket_id = 'product-images'
  and exists (select 1 from public.admin_users where user_id = (select auth.uid()))
)
with check (
  bucket_id = 'product-images'
  and exists (select 1 from public.admin_users where user_id = (select auth.uid()))
);

create policy "Admins can delete product images"
on storage.objects for delete to authenticated
using (
  bucket_id = 'product-images'
  and exists (select 1 from public.admin_users where user_id = (select auth.uid()))
);
