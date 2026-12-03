-- Apply to an existing project using the Supabase SQL Editor (project owner access).
-- Keeps existing admin rows; email changes to Auth users automatically follow their allowlist entry.
drop policy if exists "Admins can read admin allowlist" on public.admin_users;
drop policy if exists "Admins can manage admin allowlist" on public.admin_users;
revoke all on public.admin_users from anon, authenticated;

create or replace function public.sync_admin_email()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if lower(new.email) is distinct from lower(old.email) then
    update public.admin_users set email = lower(new.email) where email = lower(old.email);
  end if;
  return new;
end $$;
revoke all on function public.sync_admin_email() from public;
drop trigger if exists sync_admin_allowlist_email on auth.users;
create trigger sync_admin_allowlist_email after update of email on auth.users
  for each row execute function public.sync_admin_email();
