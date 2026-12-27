-- ONI LABS database schema. Existing OLADEEP HUB identifiers are retained for compatibility.
-- Run in Supabase SQL Editor. Review documentation/SECURITY.md before production.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  email text,
  role text not null default 'visitor' check (role in ('visitor','admin')),
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists email text;
update public.profiles p set email = u.email
from auth.users u where u.id = p.id and p.email is distinct from u.email;

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  status text not null default 'open' check (status in ('open','closed','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  attachment_path text,
  attachment_name text,
  attachment_type text,
  attachment_size bigint,
  created_at timestamptz not null default now()
);
alter table public.messages add column if not exists attachment_path text;
alter table public.messages add column if not exists attachment_name text;
alter table public.messages add column if not exists attachment_type text;
alter table public.messages add column if not exists attachment_size bigint;
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'messages_attachment_size_limit'
      and conrelid = 'public.messages'::regclass
  ) then
    alter table public.messages
      add constraint messages_attachment_size_limit
      check (attachment_size is null or attachment_size between 0 and 10485760) not valid;
  end if;
end;
$$;
create index if not exists messages_conversation_created_idx on public.messages(conversation_id, created_at desc);
create index if not exists conversations_updated_idx on public.conversations(updated_at desc);

create table if not exists public.contact_submissions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  email text not null check (char_length(email) between 5 and 254),
  message text not null check (char_length(message) between 10 and 5000),
  created_at timestamptz not null default now(),
  status text not null default 'new' check (status in ('new','read','replied','archived'))
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  summary text not null,
  status text not null default 'in_progress' check (status in ('published','in_progress','prototype','archived')),
  public_url text,
  image_path text,
  sort_order integer not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.is_hub_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.touch_conversation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.conversations set updated_at = now() where id = new.conversation_id;
  return new;
end;
$$;
drop trigger if exists messages_touch_conversation on public.messages;
create trigger messages_touch_conversation after insert on public.messages
for each row execute function public.touch_conversation();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, email, role)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'display_name',''),'Visitor'), new.email, 'visitor')
  on conflict (id) do nothing;
  return new;
end;
$$;
create or replace function public.guard_profile_email()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.email is distinct from old.email and current_user in ('anon','authenticated') then
    raise exception 'Profile email is managed by Supabase Auth';
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_guard_email_update on public.profiles;
create trigger profiles_guard_email_update before update of email on public.profiles
for each row execute function public.guard_profile_email();
create or replace function public.sync_profile_email()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;
drop trigger if exists on_auth_user_email_updated on auth.users;
create trigger on_auth_user_email_updated after update of email on auth.users
for each row when (old.email is distinct from new.email)
execute function public.sync_profile_email();
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.contact_submissions enable row level security;
alter table public.projects enable row level security;
alter table public.activity_logs enable row level security;

drop policy if exists "profile read self or admin" on public.profiles;
create policy "profile read self or admin" on public.profiles for select to authenticated
using (id = auth.uid() or public.is_hub_admin());

drop policy if exists "profile update self" on public.profiles;
create policy "profile update self" on public.profiles for update to authenticated
using (id = auth.uid()) with check (id = auth.uid() and role = 'visitor');

drop policy if exists "conversation read owner or admin" on public.conversations;
create policy "conversation read owner or admin" on public.conversations for select to authenticated
using (user_id = auth.uid() or public.is_hub_admin());

drop policy if exists "visitor create own conversation" on public.conversations;
create policy "visitor create own conversation" on public.conversations for insert to authenticated
with check (user_id = auth.uid() and not public.is_hub_admin());

drop policy if exists "admin update conversations" on public.conversations;
create policy "admin update conversations" on public.conversations for update to authenticated
using (public.is_hub_admin()) with check (public.is_hub_admin());

drop policy if exists "messages read owner or admin" on public.messages;
create policy "messages read owner or admin" on public.messages for select to authenticated
using (public.is_hub_admin() or exists (
  select 1 from public.conversations c where c.id = conversation_id and c.user_id = auth.uid()
));

drop policy if exists "messages insert self in own conversation or admin" on public.messages;
create policy "messages insert self in own conversation or admin" on public.messages for insert to authenticated
with check (sender_id = auth.uid() and (
  public.is_hub_admin() or exists (
    select 1 from public.conversations c where c.id = conversation_id and c.user_id = auth.uid()
  )
) and (
  attachment_path is null or (
    (storage.foldername(attachment_path))[1] = conversation_id::text
    and (storage.foldername(attachment_path))[2] = auth.uid()::text
    and exists (
      select 1 from storage.objects o
      where o.bucket_id = 'private-chat-attachments'
        and o.name = attachment_path
    )
  )
));

drop policy if exists "public submit contact" on public.contact_submissions;
create policy "public submit contact" on public.contact_submissions for insert to anon, authenticated
with check (char_length(name) between 2 and 120 and char_length(email) between 5 and 254 and char_length(message) between 10 and 5000);

drop policy if exists "admin read contact submissions" on public.contact_submissions;
create policy "admin read contact submissions" on public.contact_submissions for select to authenticated
using (public.is_hub_admin());
drop policy if exists "admin update contact submissions" on public.contact_submissions;
create policy "admin update contact submissions" on public.contact_submissions for update to authenticated
using (public.is_hub_admin()) with check (public.is_hub_admin());

drop policy if exists "public read visible projects" on public.projects;
create policy "public read visible projects" on public.projects for select to anon, authenticated
using (is_visible = true or public.is_hub_admin());
drop policy if exists "admin manage projects" on public.projects;
create policy "admin manage projects" on public.projects for all to authenticated
using (public.is_hub_admin()) with check (public.is_hub_admin());

drop policy if exists "admin read activity logs" on public.activity_logs;
create policy "admin read activity logs" on public.activity_logs for select to authenticated
using (public.is_hub_admin());
drop policy if exists "admin insert activity logs" on public.activity_logs;
create policy "admin insert activity logs" on public.activity_logs for insert to authenticated
with check (actor_id = auth.uid() and public.is_hub_admin());

-- No visitor role-change policy exists. Promote the owner only through the manual SQL procedure in ADMIN_SETUP.md.
-- Enable Realtime for public.messages in Supabase Dashboard > Database > Publications if it is not already enabled.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'private-chat-attachments',
  'private-chat-attachments',
  false,
  10485760,
  array[
    'image/jpeg','image/png','image/webp',
    'application/pdf','text/plain',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update set
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "chat attachment upload owner or admin" on storage.objects;
create policy "chat attachment upload owner or admin" on storage.objects for insert to authenticated
with check (
  bucket_id = 'private-chat-attachments'
  and exists (
    select 1 from public.conversations c
    where c.id::text = (storage.foldername(name))[1]
      and (storage.foldername(name))[2] = auth.uid()::text
      and (public.is_hub_admin() or c.user_id = auth.uid())
  )
);

drop policy if exists "chat attachment read owner or admin" on storage.objects;
create policy "chat attachment read owner or admin" on storage.objects for select to authenticated
using (
  bucket_id = 'private-chat-attachments'
  and exists (
    select 1 from public.conversations c
    where c.id::text = (storage.foldername(name))[1]
      and (public.is_hub_admin() or c.user_id = auth.uid())
  )
);

drop policy if exists "chat attachment remove owner or admin" on storage.objects;
create policy "chat attachment remove owner or admin" on storage.objects for delete to authenticated
using (
  bucket_id = 'private-chat-attachments'
  and exists (
    select 1 from public.conversations c
    where c.id::text = (storage.foldername(name))[1]
      and (public.is_hub_admin() or (
        c.user_id = auth.uid()
        and (storage.foldername(name))[2] = auth.uid()::text
      ))
  )
);
