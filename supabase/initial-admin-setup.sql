-- One-time first-admin bootstrap. Run only from the Supabase SQL Editor.
-- Create and confirm this user first in Authentication -> Users.
-- Never put the user's password in SQL or source control.
do $$
declare
  target_email constant text := lower('active_baby@gmail.com');
begin
  if exists (select 1 from public.admin_users) then
    raise exception 'An admin is already configured; use the Auth dashboard to update that user instead.';
  end if;
  if not exists (
    select 1 from auth.users
    where lower(email) = target_email and email_confirmed_at is not null
  ) then
    raise exception 'Create and confirm the Auth user before running this setup.';
  end if;
  insert into public.admin_users(email) values (target_email);
end $$;
