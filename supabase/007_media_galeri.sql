-- 007: Çoklu görsel galerileri ve keşfet fotoğraf gönderileri.
-- schema.sql ve 002-006 sonrasında çalıştırın.
-- notifications tablosu bulunamadı; 008_notifications.sql dosyasında oluşturulur.
-- Bu SQL dosyası uygulama koduna uygulanmadan önce incelenmek üzere hazırlanmıştır.

create table if not exists public.media (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  entity_type text not null check (entity_type in ('idea','post','product','video')),
  entity_id uuid not null,
  url text not null check (char_length(url) between 1 and 2048),
  position smallint not null check (position between 0 and 9),
  alt text not null default '' check (char_length(alt) <= 300),
  created_at timestamptz not null default now(),
  unique (entity_type, entity_id, position)
);

create index if not exists media_entity_order_idx
  on public.media (entity_type, entity_id, position);

alter table public.media enable row level security;

create or replace function public.media_entity_owned(
  p_entity_type text,
  p_entity_id uuid,
  p_owner_id uuid
) returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or auth.uid() <> p_owner_id then
    return false;
  end if;
  if p_entity_type = 'idea' then
    return exists (select 1 from public.ideas where id = p_entity_id and author_id = p_owner_id);
  elsif p_entity_type = 'post' then
    return exists (select 1 from public.posts where id = p_entity_id and author_id = p_owner_id);
  elsif p_entity_type = 'product' then
    return exists (select 1 from public.products where id = p_entity_id and seller_id = p_owner_id);
  elsif p_entity_type = 'video' then
    return exists (select 1 from public.videos where id = p_entity_id and author_id = p_owner_id);
  end if;
  return false;
end;
$$;

revoke all on function public.media_entity_owned(text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.media_entity_owned(text, uuid, uuid) to authenticated;

drop policy if exists media_public_read on public.media;
create policy media_public_read on public.media
  for select to anon, authenticated using (true);

drop policy if exists media_owner_insert on public.media;
create policy media_owner_insert on public.media
  for insert to authenticated
  with check (
    owner_id = auth.uid()
    and public.media_entity_owned(entity_type, entity_id, owner_id)
  );

drop policy if exists media_owner_delete on public.media;
create policy media_owner_delete on public.media
  for delete to authenticated
  using (owner_id = auth.uid());

revoke all on public.media from anon, authenticated;
grant select (id, entity_type, entity_id, url, position, alt, created_at)
  on public.media to anon, authenticated;
grant insert (owner_id, entity_type, entity_id, url, position, alt)
  on public.media to authenticated;
grant delete on public.media to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/webp'])
on conflict (id) do update
set name = excluded.name,
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists media_bucket_public_read on storage.objects;
create policy media_bucket_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'media');

drop policy if exists media_bucket_owner_upload on storage.objects;
create policy media_bucket_owner_upload on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = auth.uid()::text
    and array_length(storage.foldername(name), 1) = 1
    and storage.filename(name) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$'
  );

drop policy if exists media_bucket_owner_delete on storage.objects;
create policy media_bucket_owner_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = auth.uid()::text
    and array_length(storage.foldername(name), 1) = 1
  );

-- A photo-only Discover item is stored as a videos row with a null video_url
-- and at least one related media row. The UI enforces that either a video or
-- photos are supplied; legacy videos remain unchanged.
alter table public.videos alter column video_url drop not null;

notify pgrst, 'reload schema';
