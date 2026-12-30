-- 016: Dartelm rozetleri (official / verified)
-- profiles.badge: null | 'official' | 'verified'. Kullanıcılar kendi rozetlerini değiştiremez;
-- sadece SQL/servis tarafı ve admin_users'taki yöneticiler değiştirebilir.
alter table public.profiles
  add column if not exists badge text
  constraint profiles_badge_check check (badge is null or badge in ('official', 'verified'));

create or replace function public.protect_profile_badge()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  -- Oturumu olmayan (SQL editörü / servis) yazmalar serbest.
  if (select auth.uid()) is null then
    return new;
  end if;
  if public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.badge := null;
  elsif new.badge is distinct from old.badge then
    new.badge := old.badge;
  end if;
  return new;
end;
$$;

revoke execute on function public.protect_profile_badge() from public, anon, authenticated;

drop trigger if exists protect_profile_badge on public.profiles;
create trigger protect_profile_badge
  before insert or update on public.profiles
  for each row execute function public.protect_profile_badge();
