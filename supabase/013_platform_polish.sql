-- 013: Public follows, following-feed access, notification preferences,
-- and preference-aware notification delivery.
-- Run after schema.sql and migrations 002-012 in numeric order.
-- This migration is a draft and has not been executed against Supabase.

create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create index if not exists follows_following_created_idx
  on public.follows (following_id, created_at desc);
create index if not exists follows_follower_created_idx
  on public.follows (follower_id, created_at desc);

alter table public.follows enable row level security;

drop policy if exists follows_public_read on public.follows;
create policy follows_public_read on public.follows
  for select to anon, authenticated using (true);

drop policy if exists follows_self_insert on public.follows;
create policy follows_self_insert on public.follows
  for insert to authenticated
  with check (follower_id = auth.uid() and follower_id <> following_id);

drop policy if exists follows_self_delete on public.follows;
create policy follows_self_delete on public.follows
  for delete to authenticated
  using (follower_id = auth.uid());

revoke all on public.follows from public, anon, authenticated;
grant select (follower_id, following_id, created_at) on public.follows to anon, authenticated;
grant insert (follower_id, following_id) on public.follows to authenticated;
grant delete on public.follows to authenticated;

create table if not exists public.notification_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  projects boolean not null default true,
  messages boolean not null default true,
  community boolean not null default true,
  marketplace boolean not null default true,
  social boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.notification_preferences enable row level security;

drop policy if exists notification_preferences_owner_read on public.notification_preferences;
create policy notification_preferences_owner_read on public.notification_preferences
  for select to authenticated using (user_id = auth.uid());

drop policy if exists notification_preferences_owner_insert on public.notification_preferences;
create policy notification_preferences_owner_insert on public.notification_preferences
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists notification_preferences_owner_update on public.notification_preferences;
create policy notification_preferences_owner_update on public.notification_preferences
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

revoke all on public.notification_preferences from public, anon, authenticated;
grant select (user_id, projects, messages, community, marketplace, social, created_at, updated_at)
  on public.notification_preferences to authenticated;
grant insert (user_id, projects, messages, community, marketplace, social)
  on public.notification_preferences to authenticated;
grant update (projects, messages, community, marketplace, social)
  on public.notification_preferences to authenticated;

create or replace function public.touch_notification_preferences()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists notification_preferences_touch_updated_at on public.notification_preferences;
create trigger notification_preferences_touch_updated_at
before update on public.notification_preferences
for each row execute function public.touch_notification_preferences();

create or replace function public.apply_notification_preferences()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_preferences public.notification_preferences%rowtype;
  v_enabled boolean;
begin
  select * into v_preferences
  from public.notification_preferences
  where user_id = new.user_id;
  if not found then
    return new;
  end if;

  v_enabled := case
    when new.type like 'project_%' then v_preferences.projects
    when new.type like 'message_%' then v_preferences.messages
    when new.type like 'community_%' then v_preferences.community
    when new.type like 'market_%' or new.type like 'order_%' then v_preferences.marketplace
    when new.type like 'social_%' then v_preferences.social
    else true
  end;
  if not v_enabled then
    return null;
  end if;
  return new;
end;
$$;

revoke all on function public.touch_notification_preferences() from public, anon, authenticated;
revoke all on function public.apply_notification_preferences() from public, anon, authenticated;

drop trigger if exists notifications_apply_preferences on public.notifications;
create trigger notifications_apply_preferences
before insert on public.notifications
for each row execute function public.apply_notification_preferences();

notify pgrst, 'reload schema';
