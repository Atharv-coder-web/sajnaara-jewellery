drop policy if exists "Admins can delete products" on public.products;
drop policy if exists "Admins can insert products" on public.products;
drop policy if exists "Admins can update products" on public.products;
drop policy if exists "Public can read published products" on public.products;
drop policy if exists products_staff_read on public.products;
drop policy if exists products_inventory_aal2 on public.products;
create policy "Public can read published products" on public.products for select to anon using(is_active is true and is_sample is false);
create policy products_staff_read on public.products for select to authenticated using((is_active is true and is_sample is false) or (select private.has_admin_role(array['owner','manager','staff'])));