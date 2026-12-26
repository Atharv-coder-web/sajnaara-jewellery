drop policy if exists staff_profiles_owner_update on public.staff_profiles;
create policy staff_profiles_owner_update on public.staff_profiles for update to authenticated
using ((select private.has_admin_role(array['owner'])))
with check ((user_id <> (select auth.uid()) and role in ('manager','staff')) or (user_id = (select auth.uid()) and role = 'owner' and is_active is true));
drop policy if exists products_staff_read on public.products;
drop policy if exists products_manager_insert on public.products;
drop policy if exists products_manager_update on public.products;
drop policy if exists products_manager_delete on public.products;
create policy products_staff_read on public.products for select to authenticated using ((select private.has_admin_role(array['owner','manager','staff'])));
create policy products_manager_insert on public.products for insert to authenticated with check ((select private.has_admin_role(array['owner','manager'])));
create policy products_manager_update on public.products for update to authenticated using ((select private.has_admin_role(array['owner','manager']))) with check ((select private.has_admin_role(array['owner','manager'])));
create policy products_manager_delete on public.products for delete to authenticated using ((select private.has_admin_role(array['owner','manager'])));
create index if not exists app_settings_updated_by_idx on public.app_settings(updated_by);
create index if not exists inventory_movements_created_by_idx on public.inventory_movements(created_by);
create index if not exists order_items_product_id_idx on public.order_items(product_id);
create index if not exists orders_created_by_idx on public.orders(created_by);