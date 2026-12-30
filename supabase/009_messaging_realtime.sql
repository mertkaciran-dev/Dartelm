-- 009: Realtime chat, private image attachments, blocks, and reports.
-- Run after schema.sql and 002-008 in numeric order. This file is provided
-- for review and must be applied manually; it has not been executed here.

create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('user', 'message')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 5 and 1000),
  created_at timestamptz not null default now(),
  check (target_id <> reporter_id)
);

create index if not exists reports_target_idx
  on public.reports (target_type, target_id, created_at desc);

alter table public.messages
  add column if not exists attachment_path text;

do $$
begin
  alter table public.messages
    add constraint messages_attachment_path_format
    check (
      attachment_path is null
      or attachment_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$'
    );
exception
  when duplicate_object then null;
end
$$;

create or replace function public.message_pair_allowed(
  p_sender_id uuid,
  p_recipient_id uuid
) returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
    and auth.uid() in (p_sender_id, p_recipient_id)
    and not exists (
      select 1
      from public.blocks b
      where (b.blocker_id = p_sender_id and b.blocked_id = p_recipient_id)
         or (b.blocker_id = p_recipient_id and b.blocked_id = p_sender_id)
    );
$$;

create or replace function public.chat_topic_allowed(p_topic text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
    and p_topic ~ '^chat:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and auth.uid()::text in (split_part(p_topic, ':', 2), split_part(p_topic, ':', 3))
    and split_part(p_topic, ':', 2) <> split_part(p_topic, ':', 3)
    and not exists (
      select 1
      from public.blocks b
      where (b.blocker_id::text = split_part(p_topic, ':', 2)
             and b.blocked_id::text = split_part(p_topic, ':', 3))
         or (b.blocker_id::text = split_part(p_topic, ':', 3)
             and b.blocked_id::text = split_part(p_topic, ':', 2))
    );
$$;

create or replace function public.get_message_threads(
  p_before_created_at timestamptz default null,
  p_before_user_id uuid default null,
  p_limit integer default 51
)
returns table (
  other_user_id uuid,
  username text,
  last_message text,
  last_attachment_path text,
  last_sender_id uuid,
  last_created_at timestamptz,
  unread_count bigint
)
language sql
stable
security definer
set search_path = public
as $$
  with visible_messages as (
    select
      m.*,
      case when m.sender_id = auth.uid() then m.recipient_id else m.sender_id end as thread_user_id,
      count(*) filter (
        where m.recipient_id = auth.uid() and m.read_at is null
      ) over (
        partition by case when m.sender_id = auth.uid() then m.recipient_id else m.sender_id end
      ) as thread_unread_count,
      row_number() over (
        partition by case when m.sender_id = auth.uid() then m.recipient_id else m.sender_id end
        order by m.created_at desc, m.id desc
      ) as row_number
    from public.messages m
    where auth.uid() is not null
      and auth.uid() in (m.sender_id, m.recipient_id)
      and not exists (
        select 1
        from public.blocks b
        where (b.blocker_id = m.sender_id and b.blocked_id = m.recipient_id)
           or (b.blocker_id = m.recipient_id and b.blocked_id = m.sender_id)
      )
  ),
  latest_threads as (
      select
           vm.thread_user_id,
           vm.body,
           vm.attachment_path,
           vm.sender_id,
           vm.created_at,
           vm.thread_unread_count
      from visible_messages vm
      where vm.row_number = 1
  )
  select
      lt.thread_user_id,
    p.username,
      lt.body,
      lt.attachment_path,
      lt.sender_id,
      lt.created_at,
      lt.thread_unread_count
  from latest_threads lt
  join public.profiles p on p.id = lt.thread_user_id
  where p_before_created_at is null
       or lt.created_at < p_before_created_at
       or (
            lt.created_at = p_before_created_at
            and lt.thread_user_id < p_before_user_id
       )
  order by lt.created_at desc, lt.thread_user_id desc
  limit greatest(1, least(coalesce(p_limit, 51), 51));
$$;

revoke all on function public.message_pair_allowed(uuid, uuid) from public, anon, authenticated;
grant execute on function public.message_pair_allowed(uuid, uuid) to authenticated;
revoke all on function public.chat_topic_allowed(text) from public, anon, authenticated;
grant execute on function public.chat_topic_allowed(text) to authenticated;
revoke all on function public.get_message_threads(timestamptz, uuid, integer) from public, anon, authenticated;
grant execute on function public.get_message_threads(timestamptz, uuid, integer) to authenticated;

alter table public.blocks enable row level security;
alter table public.reports enable row level security;

drop policy if exists blocks_read_own on public.blocks;
create policy blocks_read_own on public.blocks
  for select to authenticated
  using (blocker_id = auth.uid());

drop policy if exists blocks_insert_own on public.blocks;
create policy blocks_insert_own on public.blocks
  for insert to authenticated
  with check (blocker_id = auth.uid() and blocked_id <> auth.uid());

drop policy if exists blocks_delete_own on public.blocks;
create policy blocks_delete_own on public.blocks
  for delete to authenticated
  using (blocker_id = auth.uid());

drop policy if exists reports_read_own on public.reports;
create policy reports_read_own on public.reports
  for select to authenticated
  using (reporter_id = auth.uid());

drop policy if exists reports_insert_own on public.reports;
create policy reports_insert_own on public.reports
  for insert to authenticated
  with check (reporter_id = auth.uid() and target_id <> auth.uid());

drop policy if exists "mesajlarım" on public.messages;
drop policy if exists "mesaj gönder" on public.messages;
drop policy if exists "okundu işaretle" on public.messages;
drop policy if exists messages_participant_read on public.messages;
create policy messages_participant_read on public.messages
  for select to authenticated
  using (public.message_pair_allowed(sender_id, recipient_id));

drop policy if exists messages_sender_insert on public.messages;
create policy messages_sender_insert on public.messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and public.message_pair_allowed(sender_id, recipient_id)
    and (
      attachment_path is null
      or split_part(attachment_path, '/', 1) = auth.uid()::text
    )
  );

drop policy if exists messages_recipient_read_at_update on public.messages;
create policy messages_recipient_read_at_update on public.messages
  for update to authenticated
  using (
    recipient_id = auth.uid()
    and public.message_pair_allowed(sender_id, recipient_id)
  )
  with check (
    recipient_id = auth.uid()
    and read_at is not null
    and public.message_pair_allowed(sender_id, recipient_id)
  );

drop policy if exists messages_sender_delete on public.messages;
create policy messages_sender_delete on public.messages
  for delete to authenticated
  using (
    sender_id = auth.uid()
    and public.message_pair_allowed(sender_id, recipient_id)
  );

revoke all on public.messages from public, anon, authenticated;
grant select (id, sender_id, recipient_id, body, attachment_path, read_at, created_at)
  on public.messages to authenticated;
grant insert (sender_id, recipient_id, body, attachment_path)
  on public.messages to authenticated;
grant update (read_at) on public.messages to authenticated;
grant delete on public.messages to authenticated;

revoke all on public.blocks from public, anon, authenticated;
grant select (blocker_id, blocked_id, created_at) on public.blocks to authenticated;
grant insert (blocker_id, blocked_id) on public.blocks to authenticated;
grant delete on public.blocks to authenticated;

revoke all on public.reports from public, anon, authenticated;
grant select (id, reporter_id, target_type, target_id, reason, created_at)
  on public.reports to authenticated;
grant insert (reporter_id, target_type, target_id, reason)
  on public.reports to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'message-media',
  'message-media',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set name = excluded.name,
    public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists message_media_participant_read on storage.objects;
create policy message_media_participant_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'message-media'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1
        from public.messages m
        where m.attachment_path = storage.objects.name
          and public.message_pair_allowed(m.sender_id, m.recipient_id)
      )
    )
  );

drop policy if exists message_media_owner_upload on storage.objects;
create policy message_media_owner_upload on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'message-media'
    and (storage.foldername(name))[1] = auth.uid()::text
    and array_length(storage.foldername(name), 1) = 1
    and storage.filename(name) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$'
  );

drop policy if exists message_media_owner_delete on storage.objects;
create policy message_media_owner_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'message-media'
    and (storage.foldername(name))[1] = auth.uid()::text
    and array_length(storage.foldername(name), 1) = 1
  );

drop policy if exists chat_channel_participant_read on realtime.messages;
create policy chat_channel_participant_read on realtime.messages
  for select to authenticated
  using (
    extension = 'broadcast'
    and public.chat_topic_allowed(realtime.topic())
  );

drop policy if exists chat_channel_participant_broadcast on realtime.messages;
create policy chat_channel_participant_broadcast on realtime.messages
  for insert to authenticated
  with check (
    extension = 'broadcast'
    and public.chat_topic_allowed(realtime.topic())
  );

grant select, insert on realtime.messages to authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
      raise exception 'supabase_realtime publication is missing';
    end if;
    alter publication supabase_realtime add table public.messages;
  end if;
end
$$;

notify pgrst, 'reload schema';
