-- Mirror Supabase Auth email for the admin inbox without replacing profile policies.
-- Back up and inspect the existing schema before manually applying this migration.
begin;

do $$
begin
  if not exists (
    select 1 from pg_class
    where oid = 'public.profiles'::regclass and relrowsecurity
  ) then
    raise exception 'RLS must be enabled on public.profiles before this migration';
  end if;
  if not exists (
    select 1 from pg_trigger t
    join pg_proc p on p.oid = t.tgfoid
    join pg_namespace n on n.oid = p.pronamespace
    where t.tgrelid = 'auth.users'::regclass
      and t.tgname = 'on_auth_user_created'
      and not t.tgisinternal
      and n.nspname = 'public'
      and p.proname = 'handle_new_user'
  ) then
    raise exception 'Expected auth.users trigger on_auth_user_created using public.handle_new_user was not found';
  end if;
end;
$$;

alter table public.profiles add column if not exists email text;
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles'
      and column_name = 'email' and data_type = 'text'
  ) then
    raise exception 'public.profiles.email exists with an unexpected type';
  end if;
end;
$$;

update public.profiles p set email = u.email
from auth.users u where u.id = p.id and p.email is distinct from u.email;

create function public.oni_guard_profile_email()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.email is distinct from old.email and current_user in ('anon','authenticated') then
    raise exception 'Profile email is managed by Supabase Auth';
  end if;
  return new;
end;
$$;
create trigger oni_profiles_email_guard
before update of email on public.profiles
for each row execute function public.oni_guard_profile_email();

create function public.oni_sync_profile_email()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles p
  set email = u.email
  from auth.users u
  where u.id = new.id and p.id = u.id;
  return new;
end;
$$;

-- Run after existing signup triggers have inserted the profile row.
create constraint trigger oni_auth_user_profile_email_after_insert
after insert on auth.users
deferrable initially deferred
for each row execute function public.oni_sync_profile_email();
create trigger oni_auth_user_profile_email_after_update
after update of email on auth.users
for each row when (old.email is distinct from new.email)
execute function public.oni_sync_profile_email();

-- Restrictive RLS adds a privacy boundary even if older permissive policies exist.
create policy oni_profile_read
on public.profiles for select to authenticated
using (id = auth.uid() or public.is_hub_admin());

create policy oni_profile_read_boundary
on public.profiles as restrictive for select to anon, authenticated
using (id = auth.uid() or public.is_hub_admin());

commit;
