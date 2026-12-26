-- Least-privilege grants and MFA enforcement for authenticated admin operations.
revoke all on table public.products from anon, authenticated;
grant select on table public.products to anon, authenticated;
grant insert, update, delete on table public.products to authenticated;

revoke all on table public.admin_users from anon, authenticated;
grant select on table public.admin_users to anon, authenticated;

create policy "Require AAL2 for product administration"
on public.products as restrictive
for all to authenticated
using ((select auth.jwt()->>'aal') = 'aal2')
with check ((select auth.jwt()->>'aal') = 'aal2');

create policy "Require AAL2 for product image administration"
on storage.objects as restrictive
for all to authenticated
using ((select auth.jwt()->>'aal') = 'aal2')
with check ((select auth.jwt()->>'aal') = 'aal2');

-- Seed only when exactly one confirmed Staging Auth identity exists.
-- The verified owner identity was checked separately before this migration.
do $$
declare
  verified_user_count integer;
  verified_owner_id uuid;
begin
  select count(*) into verified_user_count
  from auth.users
  where email_confirmed_at is not null;

  if verified_user_count <> 1 then
    raise exception 'Expected exactly one verified Staging Auth user; found %; no admin identity was seeded.', verified_user_count;
  end if;

  select id into verified_owner_id
  from auth.users
  where email_confirmed_at is not null
  limit 1;

  insert into public.admin_users (user_id)
  values (verified_owner_id)
  on conflict (user_id) do nothing;
end
$$;
