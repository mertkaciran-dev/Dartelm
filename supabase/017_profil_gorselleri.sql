-- 017: Profil fotoğrafı ve banner (Dartelm, 26 Ara 2026)
-- Dosyalar herkese açık 'avatars' bucket'ında, yalnızca sahibinin klasöründe: <uid>/avatar-<uuid>.webp, <uid>/banner-<uuid>.webp
-- Profil sütunları yalnızca set_profile_image() ile değişir (doğrulama + dosya gerçekten kullanıcının mı kontrolü).

alter table public.profiles
  add column if not exists avatar_path text,
  add column if not exists banner_path text;

alter table public.profiles drop constraint if exists profiles_avatar_path_format;
alter table public.profiles add constraint profiles_avatar_path_format check (
  avatar_path is null or avatar_path ~ ('^' || id::text || '/avatar-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg)$')
);
alter table public.profiles drop constraint if exists profiles_banner_path_format;
alter table public.profiles add constraint profiles_banner_path_format check (
  banner_path is null or banner_path ~ ('^' || id::text || '/banner-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg)$')
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 3145728, array['image/webp', 'image/jpeg'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists avatars_owner_insert on storage.objects;
create policy avatars_owner_insert on storage.objects for insert to authenticated
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and array_length(storage.foldername(name), 1) = 1
  and storage.filename(name) ~ '^(avatar|banner)-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg)$'
);

-- Sadece kendi klasörünü listeleyebilir (eski dosyayı silmek için Storage API select de istiyor).
drop policy if exists avatars_owner_select on storage.objects;
create policy avatars_owner_select on storage.objects for select to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists avatars_owner_delete on storage.objects;
create policy avatars_owner_delete on storage.objects for delete to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create or replace function public.set_profile_image(p_kind text, p_path text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_old text;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_kind is null or p_kind not in ('avatar', 'banner') then
    raise exception 'Invalid image kind' using errcode = '22023';
  end if;
  if p_path is not null then
    if p_path !~ ('^' || v_uid::text || '/' || p_kind || '-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg)$') then
      raise exception 'Invalid image path' using errcode = '22023';
    end if;
    if not exists (
      select 1 from storage.objects o
      where o.bucket_id = 'avatars' and o.name = p_path and o.owner_id = v_uid::text
    ) then
      raise exception 'Image not found' using errcode = '22023';
    end if;
  end if;

  if p_kind = 'avatar' then
    select avatar_path into v_old from public.profiles where id = v_uid for update;
    update public.profiles set avatar_path = p_path where id = v_uid;
  else
    select banner_path into v_old from public.profiles where id = v_uid for update;
    update public.profiles set banner_path = p_path where id = v_uid;
  end if;
  if not found then
    raise exception 'Profile not found' using errcode = 'P0002';
  end if;
  return coalesce(v_old, '');
end;
$$;

revoke all on function public.set_profile_image(text, text) from public, anon;
grant execute on function public.set_profile_image(text, text) to authenticated;
