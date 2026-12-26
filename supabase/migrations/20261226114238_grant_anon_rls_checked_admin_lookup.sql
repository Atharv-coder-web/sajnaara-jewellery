-- Required because the public products policy checks admin membership.
-- RLS on admin_users returns no rows to anon; this grant exposes no identities.
grant select on public.admin_users to anon;
