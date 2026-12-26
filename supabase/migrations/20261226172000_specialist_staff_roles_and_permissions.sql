-- KANGNAARA Admin 2.0: specialist Staging staff roles and scoped operations.
alter table public.staff_profiles drop constraint if exists staff_profiles_role_check;
alter table public.staff_profiles add constraint staff_profiles_role_check
  check (role in ('owner','ceo','manager','staff','label_manager','excel_manager','packing_manager'));

drop policy if exists staff_profiles_read on public.staff_profiles;
create policy staff_profiles_read on public.staff_profiles for select to authenticated
  using (user_id=(select auth.uid()) or (select private.has_admin_role(array['owner','ceo'])));
drop policy if exists staff_profiles_owner_insert on public.staff_profiles;
create policy staff_profiles_owner_insert on public.staff_profiles for insert to authenticated
  with check ((select private.has_admin_role(array['owner','ceo'])) and role in ('ceo','manager','staff','label_manager','excel_manager','packing_manager'));
drop policy if exists staff_profiles_owner_update on public.staff_profiles;
create policy staff_profiles_owner_update on public.staff_profiles for update to authenticated
  using ((select private.has_admin_role(array['owner','ceo'])))
  with check ((user_id <> (select auth.uid()) and role in ('ceo','manager','staff','label_manager','excel_manager','packing_manager'))
    or (user_id=(select auth.uid()) and role='owner' and is_active is true
        and exists (select 1 from public.admin_users au where au.user_id=(select auth.uid())))
    or (user_id=(select auth.uid()) and role='ceo' and is_active is true
        and (select private.has_admin_role(array['ceo']))));

drop policy if exists orders_read on public.orders;
create policy orders_read on public.orders for select to authenticated
  using ((select private.has_admin_role(array['owner','ceo','manager','label_manager','excel_manager','packing_manager','staff'])));
drop policy if exists orders_insert on public.orders;
create policy orders_insert on public.orders for insert to authenticated
  with check ((select private.has_admin_role(array['owner','ceo','manager'])) and (created_by is null or created_by=(select auth.uid())));
drop policy if exists orders_update on public.orders;
create policy orders_update on public.orders for update to authenticated
  using ((select private.has_admin_role(array['owner','ceo','manager'])))
  with check ((select private.has_admin_role(array['owner','ceo','manager'])));
create policy orders_packing_update on public.orders for update to authenticated
  using ((select private.has_admin_role(array['packing_manager'])))
  with check ((select private.has_admin_role(array['packing_manager'])) and status='packed');

create or replace function private.protect_packing_order_updates()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if (select private.has_admin_role(array['packing_manager'])) then
    if new.status <> 'packed'
      or new.id is distinct from old.id
      or new.order_number is distinct from old.order_number
      or new.customer_name is distinct from old.customer_name
      or new.customer_phone is distinct from old.customer_phone
      or new.customer_email is distinct from old.customer_email
      or new.shipping_address is distinct from old.shipping_address
      or new.source is distinct from old.source
      or new.subtotal is distinct from old.subtotal
      or new.shipping_fee is distinct from old.shipping_fee
      or new.discount is distinct from old.discount
      or new.total is distinct from old.total
      or new.payment_status is distinct from old.payment_status
      or new.payment_method is distinct from old.payment_method
      or new.notes is distinct from old.notes
      or new.created_by is distinct from old.created_by
      or new.created_at is distinct from old.created_at then
      raise exception 'Packing staff may only mark an order as packed.';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists protect_packing_order_updates on public.orders;
create trigger protect_packing_order_updates before update on public.orders
  for each row execute function private.protect_packing_order_updates();

drop policy if exists order_items_read on public.order_items;
create policy order_items_read on public.order_items for select to authenticated
  using ((select private.has_admin_role(array['owner','ceo','manager','label_manager','excel_manager','packing_manager','staff'])));
drop policy if exists order_items_insert on public.order_items;
create policy order_items_insert on public.order_items for insert to authenticated
  with check ((select private.has_admin_role(array['owner','ceo','manager'])));
drop policy if exists order_items_update on public.order_items;
create policy order_items_update on public.order_items for update to authenticated
  using ((select private.has_admin_role(array['owner','ceo','manager'])))
  with check ((select private.has_admin_role(array['owner','ceo','manager'])));

drop policy if exists inventory_read on public.inventory_movements;
create policy inventory_read on public.inventory_movements for select to authenticated
  using ((select private.has_admin_role(array['owner','ceo','manager','excel_manager'])));
drop policy if exists inventory_insert on public.inventory_movements;
create policy inventory_insert on public.inventory_movements for insert to authenticated
  with check ((select private.has_admin_role(array['owner','ceo','manager'])) and (created_by is null or created_by=(select auth.uid())));

drop policy if exists settings_owner_read on public.app_settings;
create policy settings_owner_read on public.app_settings for select to authenticated
  using ((select private.has_admin_role(array['owner','ceo'])));
drop policy if exists settings_owner_insert on public.app_settings;
create policy settings_owner_insert on public.app_settings for insert to authenticated
  with check ((select private.has_admin_role(array['owner','ceo'])) and (updated_by is null or updated_by=(select auth.uid())));
drop policy if exists settings_owner_update on public.app_settings;
create policy settings_owner_update on public.app_settings for update to authenticated
  using ((select private.has_admin_role(array['owner','ceo'])))
  with check ((select private.has_admin_role(array['owner','ceo'])));

drop policy if exists products_manager_insert on public.products;
create policy products_manager_insert on public.products for insert to authenticated
  with check ((select private.has_admin_role(array['owner','ceo','manager'])));
drop policy if exists products_manager_update on public.products;
create policy products_manager_update on public.products for update to authenticated
  using ((select private.has_admin_role(array['owner','ceo','manager'])))
  with check ((select private.has_admin_role(array['owner','ceo','manager'])));
drop policy if exists products_manager_delete on public.products;
create policy products_manager_delete on public.products for delete to authenticated
  using ((select private.has_admin_role(array['owner','ceo','manager'])));


drop policy if exists products_staff_read on public.products;
create policy products_staff_read on public.products for select to authenticated
  using ((select private.has_admin_role(array['owner','ceo','manager','label_manager','excel_manager','packing_manager','staff'])));

-- Product image management follows the same scoped product-editor roles, not the legacy owner-only admin_users allowlist.
create policy "KANGNAARA staff can list product images"
on storage.objects for select to authenticated
using (bucket_id='product-images' and (select private.has_admin_role(array['owner','ceo','manager','label_manager','excel_manager','packing_manager','staff'])));
create policy "KANGNAARA managers can upload product images"
on storage.objects for insert to authenticated
with check (bucket_id='product-images' and (select private.has_admin_role(array['owner','ceo','manager'])));
create policy "KANGNAARA managers can update product images"
on storage.objects for update to authenticated
using (bucket_id='product-images' and (select private.has_admin_role(array['owner','ceo','manager'])))
with check (bucket_id='product-images' and (select private.has_admin_role(array['owner','ceo','manager'])));
create policy "KANGNAARA managers can delete product images"
on storage.objects for delete to authenticated
using (bucket_id='product-images' and (select private.has_admin_role(array['owner','ceo','manager'])));

-- All specialist role access remains Staging-only and subject to the existing AAL2 restrictive policies.
