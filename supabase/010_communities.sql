-- 010: Communities, memberships, invitations, moderation, and private-content access.
-- Run after schema.sql and 002-009 in numeric order. This file is provided for
-- review and must be applied manually; it has not been executed here.
-- The media bucket becomes private so hidden-community post images cannot be
-- fetched through their old public object URLs. The app must use signed URLs.

create table if not exists public.communities (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 3 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 48),
  description text not null default '' check (char_length(description) <= 2000),
  avatar_url text check (avatar_url is null or (char_length(avatar_url) <= 2048 and avatar_url ~ '^https://')),
  cover_url text check (cover_url is null or (char_length(cover_url) <= 2048 and cover_url ~ '^https://')),
  category text not null check (char_length(category) between 1 and 80),
  rules text not null default '' check (char_length(rules) <= 10000),
  visibility text not null check (visibility in ('public', 'approval', 'private')),
  created_at timestamptz not null default now()
);

create table if not exists public.community_members (
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null,
  role text not null check (role in ('owner', 'moderator', 'member')),
  status text not null check (status in ('active', 'pending', 'banned')),
  created_at timestamptz not null default now(),
  primary key (community_id, user_id),
  constraint community_members_user_id_fkey foreign key (user_id)
    references public.profiles(id) on delete cascade
);

create table if not exists public.community_invites (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  created_by uuid not null references public.profiles(id) on delete cascade,
  expires_at timestamptz not null,
  max_uses integer not null default 20 check (max_uses between 1 and 1000),
  use_count integer not null default 0 check (use_count >= 0),
  created_at timestamptz not null default now()
);

create index if not exists communities_public_created_idx
  on public.communities (created_at desc)
  where visibility = 'public';
create index if not exists community_members_user_status_idx
  on public.community_members (user_id, status);
create index if not exists community_members_community_status_idx
  on public.community_members (community_id, status);
create index if not exists community_invites_lookup_idx
  on public.community_invites (community_id, token, expires_at);

alter table public.posts
  add column if not exists community_id uuid references public.communities(id) on delete cascade;
alter table public.posts
  add column if not exists pinned_at timestamptz;

create index if not exists posts_community_feed_idx
  on public.posts (community_id, pinned_at desc, created_at desc);

create or replace function public.is_community_member(p_community_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.community_members cm
    where cm.community_id = p_community_id
      and cm.user_id = auth.uid()
      and cm.status = 'active'
  );
$$;

create or replace function public.is_community_moderator(p_community_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and (
    exists (
      select 1 from public.communities c
      where c.id = p_community_id and c.owner_id = auth.uid()
    )
    or exists (
      select 1
      from public.community_members cm
      where cm.community_id = p_community_id
        and cm.user_id = auth.uid()
        and cm.role in ('owner', 'moderator')
        and cm.status = 'active'
    )
  );
$$;

create or replace function public.community_is_public(p_community_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.communities c
    where c.id = p_community_id and c.visibility = 'public'
  );
$$;

create or replace function public.community_is_discoverable(p_community_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.communities c
    where c.id = p_community_id and c.visibility in ('public', 'approval')
  );
$$;

create or replace function public.can_view_community(p_community_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.communities c
    where c.id = p_community_id
      and (
        c.visibility = 'public'
        or c.owner_id = auth.uid()
        or public.is_community_member(c.id)
      )
  );
$$;

create or replace function public.get_invited_community(
  p_slug text,
  p_token uuid
) returns table (
  id uuid,
  name text,
  slug text,
  description text,
  avatar_url text,
  cover_url text,
  category text,
  rules text,
  visibility text,
  owner_id uuid,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.id, c.name, c.slug, c.description, c.avatar_url, c.cover_url,
    c.category, c.rules, c.visibility, c.owner_id, c.created_at
  from public.communities c
  join public.community_invites ci on ci.community_id = c.id
  where c.slug = p_slug
    and ci.token = p_token
    and ci.expires_at > now()
    and ci.use_count < ci.max_uses;
$$;

create or replace function public.can_post_to_community(p_community_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_community_member(p_community_id);
$$;

create or replace function public.community_media_visible(
  p_entity_type text,
  p_entity_id uuid
) returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when p_entity_type <> 'post' then true
    else coalesce((
      select p.community_id is null or public.can_view_community(p.community_id)
      from public.posts p
      where p.id = p_entity_id
    ), false)
  end;
$$;

create or replace function public.create_community(
  p_name text,
  p_slug text,
  p_description text,
  p_avatar_url text,
  p_cover_url text,
  p_category text,
  p_rules text,
  p_visibility text
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_community_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if char_length(trim(coalesce(p_name, ''))) not between 3 and 80
     or char_length(trim(coalesce(p_slug, ''))) not between 3 and 48
     or trim(p_slug) !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
     or char_length(trim(coalesce(p_description, ''))) > 2000
     or char_length(trim(coalesce(p_category, ''))) not between 1 and 80
     or char_length(coalesce(p_rules, '')) > 10000
     or p_visibility not in ('public', 'approval', 'private')
     or (p_avatar_url is not null and (char_length(p_avatar_url) > 2048 or p_avatar_url !~ '^https://'))
     or (p_cover_url is not null and (char_length(p_cover_url) > 2048 or p_cover_url !~ '^https://')) then
    raise exception 'Invalid community data' using errcode = '22023';
  end if;

  insert into public.communities (
    owner_id, name, slug, description, avatar_url, cover_url, category, rules, visibility
  ) values (
    auth.uid(), trim(p_name), trim(p_slug), trim(coalesce(p_description, '')),
    nullif(trim(coalesce(p_avatar_url, '')), ''),
    nullif(trim(coalesce(p_cover_url, '')), ''),
    trim(p_category), coalesce(p_rules, ''), p_visibility
  )
  returning id into v_community_id;

  insert into public.community_members (community_id, user_id, role, status)
  values (v_community_id, auth.uid(), 'owner', 'active');

  return v_community_id;
end;
$$;

create or replace function public.join_community(
  p_community_id uuid,
  p_invite_token uuid default null
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_community public.communities%rowtype;
  v_invite public.community_invites%rowtype;
  v_existing_status text;
  v_status text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into v_community
  from public.communities c
  where c.id = p_community_id
  for update;
  if not found then return 'not_found'; end if;

  select cm.status into v_existing_status
  from public.community_members cm
  where cm.community_id = p_community_id and cm.user_id = auth.uid()
  for update;
  if found then return v_existing_status; end if;

  if p_invite_token is not null then
    select * into v_invite
    from public.community_invites ci
    where ci.community_id = p_community_id
      and ci.token = p_invite_token
      and ci.expires_at > now()
      and ci.use_count < ci.max_uses
    for update;
    if not found then return 'invalid_invite'; end if;
    update public.community_invites
    set use_count = use_count + 1
    where id = v_invite.id;
    v_status := 'active';
  else
    if v_community.visibility = 'private' then return 'invite_required'; end if;
    v_status := case
      when v_community.visibility = 'approval' then 'pending'
      else 'active'
    end;
  end if;

  insert into public.community_members (community_id, user_id, role, status)
  values (p_community_id, auth.uid(), 'member', v_status)
  on conflict (community_id, user_id) do nothing;
  return v_status;
end;
$$;

create or replace function public.leave_community(p_community_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  delete from public.community_members cm
  where cm.community_id = p_community_id
    and cm.user_id = auth.uid()
    and cm.role <> 'owner';
  get diagnostics v_deleted = row_count;
  return v_deleted = 1;
end;
$$;

create or replace function public.moderate_community_member(
  p_community_id uuid,
  p_user_id uuid,
  p_action text
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_role text;
  v_target_role text;
  v_target_status text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() or p_action not in ('approve', 'reject', 'remove', 'ban') then
    return false;
  end if;

  select cm.role into v_actor_role
  from public.community_members cm
  where cm.community_id = p_community_id
    and cm.user_id = auth.uid()
    and cm.status = 'active';
  if not found or v_actor_role not in ('owner', 'moderator') then
    if not exists (
      select 1 from public.communities c
      where c.id = p_community_id and c.owner_id = auth.uid()
    ) then return false; end if;
    v_actor_role := 'owner';
  end if;

  select cm.role, cm.status into v_target_role, v_target_status
  from public.community_members cm
  where cm.community_id = p_community_id and cm.user_id = p_user_id
  for update;
  if not found or v_target_role = 'owner' then return false; end if;
  if v_actor_role = 'moderator' and v_target_role <> 'member' then return false; end if;

  if p_action = 'approve' and v_target_status = 'pending' then
    update public.community_members
    set status = 'active'
    where community_id = p_community_id and user_id = p_user_id;
    return true;
  elsif p_action = 'reject' and v_target_status = 'pending' then
    delete from public.community_members
    where community_id = p_community_id and user_id = p_user_id;
    return true;
  elsif p_action = 'remove' and v_target_status <> 'banned' then
    delete from public.community_members
    where community_id = p_community_id and user_id = p_user_id;
    return true;
  elsif p_action = 'ban' then
    update public.community_members
    set status = 'banned'
    where community_id = p_community_id and user_id = p_user_id;
    return true;
  end if;
  return false;
end;
$$;

create or replace function public.toggle_community_post_pin(
  p_community_id uuid,
  p_post_id uuid
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pinned_at timestamptz;
begin
  if auth.uid() is null or not public.is_community_moderator(p_community_id) then
    raise exception 'Community moderator required' using errcode = '42501';
  end if;
  update public.posts p
  set pinned_at = case when p.pinned_at is null then now() else null end
  where p.id = p_post_id and p.community_id = p_community_id
  returning p.pinned_at into v_pinned_at;
  if not found then
    raise exception 'Community post not found' using errcode = 'P0002';
  end if;
  return v_pinned_at is not null;
end;
$$;

revoke all on function public.is_community_member(uuid) from public, anon, authenticated;
revoke all on function public.is_community_moderator(uuid) from public, anon, authenticated;
revoke all on function public.community_is_public(uuid) from public, anon, authenticated;
revoke all on function public.community_is_discoverable(uuid) from public, anon, authenticated;
revoke all on function public.can_view_community(uuid) from public, anon, authenticated;
revoke all on function public.get_invited_community(text, uuid) from public, anon, authenticated;
revoke all on function public.can_post_to_community(uuid) from public, anon, authenticated;
revoke all on function public.community_media_visible(text, uuid) from public, anon, authenticated;
revoke all on function public.create_community(text, text, text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.join_community(uuid, uuid) from public, anon, authenticated;
revoke all on function public.leave_community(uuid) from public, anon, authenticated;
revoke all on function public.moderate_community_member(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.toggle_community_post_pin(uuid, uuid) from public, anon, authenticated;

grant execute on function public.is_community_member(uuid) to anon, authenticated;
grant execute on function public.community_is_public(uuid) to anon, authenticated;
grant execute on function public.community_is_discoverable(uuid) to anon, authenticated;
grant execute on function public.can_view_community(uuid) to anon, authenticated;
grant execute on function public.get_invited_community(text, uuid) to anon, authenticated;
grant execute on function public.community_media_visible(text, uuid) to anon, authenticated;
grant execute on function public.is_community_moderator(uuid) to anon, authenticated;
grant execute on function public.can_post_to_community(uuid) to authenticated;
grant execute on function public.create_community(text, text, text, text, text, text, text, text) to authenticated;
grant execute on function public.join_community(uuid, uuid) to authenticated;
grant execute on function public.leave_community(uuid) to authenticated;
grant execute on function public.moderate_community_member(uuid, uuid, text) to authenticated;
grant execute on function public.toggle_community_post_pin(uuid, uuid) to authenticated;

alter table public.communities enable row level security;
alter table public.community_members enable row level security;
alter table public.community_invites enable row level security;

drop policy if exists communities_visible_to_members on public.communities;
create policy communities_visible_to_members on public.communities
  for select to anon, authenticated
  using (
    public.community_is_discoverable(id)
    or public.can_view_community(id)
  );

drop policy if exists communities_no_direct_write on public.communities;
create policy communities_no_direct_write on public.communities
  for all to anon, authenticated
  using (false)
  with check (false);

drop policy if exists community_members_visible on public.community_members;
create policy community_members_visible on public.community_members
  for select to anon, authenticated
  using (
    user_id = auth.uid()
    or (
      status = 'active'
      and (
        public.community_is_discoverable(community_id)
        or public.is_community_member(community_id)
      )
    )
    or public.is_community_moderator(community_id)
  );

drop policy if exists community_members_no_direct_write on public.community_members;
create policy community_members_no_direct_write on public.community_members
  for all to anon, authenticated
  using (false)
  with check (false);

drop policy if exists community_invites_moderator_read on public.community_invites;
create policy community_invites_moderator_read on public.community_invites
  for select to authenticated
  using (public.is_community_moderator(community_id));

drop policy if exists community_invites_no_direct_mutation on public.community_invites;
create policy community_invites_no_direct_mutation on public.community_invites
  for all to anon, authenticated
  using (false)
  with check (false);

drop policy if exists community_invites_moderator_insert on public.community_invites;
create policy community_invites_moderator_insert on public.community_invites
  for insert to authenticated
  with check (
    created_by = auth.uid()
    and public.is_community_moderator(community_id)
    and expires_at > now()
    and expires_at <= now() + interval '30 days'
  );

drop policy if exists "gönderiler açık" on public.posts;
create policy "gönderiler açık" on public.posts
  for select to anon, authenticated
  using (community_id is null or public.can_view_community(community_id));

drop policy if exists "gönderi yaz" on public.posts;
create policy "gönderi yaz" on public.posts
  for insert to authenticated
  with check (
    auth.uid() = author_id
    and (community_id is null or public.can_post_to_community(community_id))
  );

drop policy if exists "gönderi sil" on public.posts;
create policy "gönderi sil" on public.posts
  for delete to authenticated
  using (
    author_id = auth.uid()
    or (community_id is not null and public.is_community_moderator(community_id))
  );

drop policy if exists "cevaplar açık" on public.post_replies;
create policy "cevaplar açık" on public.post_replies
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_id
        and (p.community_id is null or public.can_view_community(p.community_id))
    )
  );

drop policy if exists "cevap yaz" on public.post_replies;
create policy "cevap yaz" on public.post_replies
  for insert to authenticated
  with check (
    auth.uid() = author_id
    and exists (
      select 1 from public.posts p
      where p.id = post_id
        and (p.community_id is null or public.can_post_to_community(p.community_id))
    )
  );

drop policy if exists "cevap sil" on public.post_replies;
create policy "cevap sil" on public.post_replies
  for delete to authenticated
  using (
    author_id = auth.uid()
    or exists (
      select 1 from public.posts p
      where p.id = post_id
        and p.community_id is not null
        and public.is_community_moderator(p.community_id)
    )
  );

drop policy if exists media_public_read on public.media;
create policy media_public_read on public.media
  for select to anon, authenticated
  using (public.community_media_visible(entity_type, entity_id));

drop policy if exists media_bucket_public_read on storage.objects;
drop policy if exists media_bucket_visible_read on storage.objects;
create policy media_bucket_visible_read on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'media'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1
        from public.media m
        where m.url like '%' || '/storage/v1/object/public/media/' || storage.objects.name
          and public.community_media_visible(m.entity_type, m.entity_id)
      )
    )
  );

update storage.buckets
set public = false
where id = 'media';

revoke all on public.communities from public, anon, authenticated;
grant select (id, owner_id, name, slug, description, avatar_url, cover_url, category, rules, visibility, created_at)
  on public.communities to anon, authenticated;

revoke all on public.community_members from public, anon, authenticated;
grant select (community_id, user_id, role, status, created_at)
  on public.community_members to anon, authenticated;

revoke all on public.community_invites from public, anon, authenticated;
grant select (id, community_id, token, created_by, expires_at, max_uses, use_count, created_at)
  on public.community_invites to authenticated;
grant insert (community_id, created_by, expires_at, max_uses)
  on public.community_invites to authenticated;

revoke all on public.posts from public, anon, authenticated;
grant select (id, author_id, topic, title, body, community_id, pinned_at, created_at)
  on public.posts to anon, authenticated;
grant insert (author_id, topic, title, body, community_id)
  on public.posts to authenticated;
grant delete on public.posts to authenticated;

revoke all on public.post_replies from public, anon, authenticated;
grant select (id, post_id, author_id, body, created_at)
  on public.post_replies to anon, authenticated;
grant insert (post_id, author_id, body)
  on public.post_replies to authenticated;
grant delete on public.post_replies to authenticated;

notify pgrst, 'reload schema';
