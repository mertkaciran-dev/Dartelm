-- 008: Bildirim tablosu; yalnızca alıcı kendi bildirimlerini okuyup okundu
-- bilgisini değiştirebilir. schema.sql, 002-006 ve 007_media_galeri.sql
-- dosyalarından sonra çalıştırın. Bu dosya uygulamaya henüz uygulanmamıştır.

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  type text not null check (char_length(type) between 1 and 50),
  title varchar(200) not null,
  body varchar(2000),
  link text check (link is null or char_length(link) <= 2048),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);
create index if not exists notifications_user_unread_idx
  on public.notifications (user_id, read_at)
  where read_at is null;

alter table public.notifications enable row level security;

drop policy if exists notifications_recipient_read on public.notifications;
create policy notifications_recipient_read on public.notifications
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists notifications_recipient_update_read_at on public.notifications;
create policy notifications_recipient_update_read_at on public.notifications
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

revoke all on public.notifications from public, anon, authenticated;
grant select (id, type, title, body, link, created_at)
  on public.notifications to anon;
grant select (id, user_id, actor_id, type, title, body, link, read_at, created_at)
  on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

notify pgrst, 'reload schema';
