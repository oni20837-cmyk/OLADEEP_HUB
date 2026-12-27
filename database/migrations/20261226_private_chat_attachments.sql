-- Add private chat attachments without recreating application tables or policies.
-- Back up and inspect existing Storage policies and bucket settings before applying.
begin;

do $$
begin
  if not exists (
    select 1 from pg_class
    where oid = 'public.messages'::regclass and relrowsecurity
  ) then
    raise exception 'RLS must be enabled on public.messages before this migration';
  end if;
  if not exists (
    select 1 from pg_class
    where oid = 'storage.objects'::regclass and relrowsecurity
  ) then
    raise exception 'RLS must be enabled on storage.objects before this migration';
  end if;
end;
$$;

alter table public.messages add column if not exists attachment_path text;
alter table public.messages add column if not exists attachment_name text;
alter table public.messages add column if not exists attachment_type text;
alter table public.messages add column if not exists attachment_size bigint;

do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'messages'
      and column_name = 'attachment_path' and data_type = 'text'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'messages'
      and column_name = 'attachment_name' and data_type = 'text'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'messages'
      and column_name = 'attachment_type' and data_type = 'text'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'messages'
      and column_name = 'attachment_size' and data_type = 'bigint'
  ) then
    raise exception 'An attachment column exists with an unexpected type';
  end if;

  if exists (
    select 1 from public.messages
    where attachment_size is not null
      and attachment_size not between 0 and 10485760
  ) then
    raise exception 'Existing attachment sizes exceed the new limit; inspect before applying';
  end if;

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

-- Never change an existing bucket in place; stop if its settings need review.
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
on conflict (id) do nothing;

do $$
begin
  if not exists (
    select 1 from storage.buckets
    where id = 'private-chat-attachments'
      and name = 'private-chat-attachments'
      and public = false
      and file_size_limit = 10485760
      and cardinality(allowed_mime_types) = 6
      and allowed_mime_types @> array[
        'image/jpeg','image/png','image/webp',
        'application/pdf','text/plain',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ]::text[]
      and allowed_mime_types <@ array[
        'image/jpeg','image/png','image/webp',
        'application/pdf','text/plain',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ]::text[]
  ) then
    raise exception 'Existing attachment bucket settings differ; inspect before changing them';
  end if;
end;
$$;

do $$
begin
  if exists (
    select 1 from storage.objects o
    where o.bucket_id = 'private-chat-attachments'
      and not exists (
        select 1 from public.conversations c
        where c.id::text = (storage.foldername(o.name))[1]
      )
  ) then
    raise exception 'Existing attachment objects do not map to conversations; inspect before applying';
  end if;
end;
$$;

-- Restrictive boundaries keep pre-existing permissive policies from widening access.
create policy oni_chat_attachment_select_boundary
on storage.objects as restrictive for select to anon, authenticated
using (
  bucket_id <> 'private-chat-attachments'
  or exists (
    select 1 from public.conversations c
    where c.id::text = (storage.foldername(name))[1]
      and (public.is_hub_admin() or c.user_id = auth.uid())
  )
);

create policy oni_chat_attachment_insert_boundary
on storage.objects as restrictive for insert to anon, authenticated
with check (
  bucket_id <> 'private-chat-attachments'
  or (
    (storage.foldername(name))[2] = auth.uid()::text
    and exists (
      select 1 from public.conversations c
      where c.id::text = (storage.foldername(name))[1]
        and (public.is_hub_admin() or c.user_id = auth.uid())
    )
  )
);

create policy oni_chat_attachment_update_boundary
on storage.objects as restrictive for update to anon, authenticated
using (
  bucket_id <> 'private-chat-attachments'
  or public.is_hub_admin()
  or exists (
    select 1 from public.conversations c
    where c.id::text = (storage.foldername(name))[1]
      and c.user_id = auth.uid()
      and (storage.foldername(name))[2] = auth.uid()::text
  )
)
with check (
  bucket_id <> 'private-chat-attachments'
  or public.is_hub_admin()
  or exists (
    select 1 from public.conversations c
    where c.id::text = (storage.foldername(name))[1]
      and c.user_id = auth.uid()
      and (storage.foldername(name))[2] = auth.uid()::text
  )
);

create policy oni_chat_attachment_delete_boundary
on storage.objects as restrictive for delete to anon, authenticated
using (
  bucket_id <> 'private-chat-attachments'
  or public.is_hub_admin()
  or exists (
    select 1 from public.conversations c
    where c.id::text = (storage.foldername(name))[1]
      and c.user_id = auth.uid()
      and (storage.foldername(name))[2] = auth.uid()::text
  )
);

create policy oni_chat_attachment_upload
on storage.objects for insert to authenticated
with check (
  bucket_id = 'private-chat-attachments'
  and (storage.foldername(name))[2] = auth.uid()::text
  and exists (
    select 1 from public.conversations c
    where c.id::text = (storage.foldername(name))[1]
      and (public.is_hub_admin() or c.user_id = auth.uid())
  )
);

create policy oni_chat_attachment_read
on storage.objects for select to authenticated
using (
  bucket_id = 'private-chat-attachments'
  and exists (
    select 1 from public.conversations c
    where c.id::text = (storage.foldername(name))[1]
      and (public.is_hub_admin() or c.user_id = auth.uid())
  )
);

create policy oni_chat_attachment_remove
on storage.objects for delete to authenticated
using (
  bucket_id = 'private-chat-attachments'
  and (
    public.is_hub_admin()
    or exists (
      select 1 from public.conversations c
      where c.id::text = (storage.foldername(name))[1]
        and c.user_id = auth.uid()
        and (storage.foldername(name))[2] = auth.uid()::text
    )
  )
);

create policy oni_message_read
on public.messages for select to authenticated
using (
  public.is_hub_admin()
  or exists (
    select 1 from public.conversations c
    where c.id = conversation_id and c.user_id = auth.uid()
  )
);

create policy oni_message_read_boundary
on public.messages as restrictive for select to anon, authenticated
using (
  public.is_hub_admin()
  or exists (
    select 1 from public.conversations c
    where c.id = conversation_id and c.user_id = auth.uid()
  )
);

create policy oni_message_insert
on public.messages for insert to authenticated
with check (
  sender_id = auth.uid()
  and (
    public.is_hub_admin()
    or exists (
      select 1 from public.conversations c
      where c.id = conversation_id and c.user_id = auth.uid()
    )
  )
  and (
    attachment_path is null
    or (
      (storage.foldername(attachment_path))[1] = conversation_id::text
      and (storage.foldername(attachment_path))[2] = auth.uid()::text
      and exists (
        select 1 from storage.objects o
        where o.bucket_id = 'private-chat-attachments'
          and o.name = attachment_path
      )
    )
  )
);

create policy oni_message_insert_boundary
on public.messages as restrictive for insert to anon, authenticated
with check (
  sender_id = auth.uid()
  and (
    public.is_hub_admin()
    or exists (
      select 1 from public.conversations c
      where c.id = conversation_id and c.user_id = auth.uid()
    )
  )
  and (
    attachment_path is null
    or (
      (storage.foldername(attachment_path))[1] = conversation_id::text
      and (storage.foldername(attachment_path))[2] = auth.uid()::text
      and exists (
        select 1 from storage.objects o
        where o.bucket_id = 'private-chat-attachments'
          and o.name = attachment_path
      )
    )
  )
);

commit;
