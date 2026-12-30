-- 015: Global hazırlık
--   1) Kullanıcı başına basit hız sınırı (mesaj, gönderi, yorum, topluluk katılımı, rapor)
--   2) Yönetici rolü (admin_users) ve is_admin()
--   3) Yöneticinin raporları okuyabilmesi (RLS)
-- Mevcut RLS kuralları korunur; reports için "kendi raporunu oku" kuralı aynen kalır,
-- yalnızca yönetici okuması eklenir.

-- 1) HIZ SINIRI -------------------------------------------------------------

create table if not exists public.rate_limit_events (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  action text not null,
  created_at timestamptz not null default now()
);

create index if not exists rate_limit_events_lookup_idx
  on public.rate_limit_events (user_id, action, created_at desc);

-- Kullanıcılar bu tabloya doğrudan erişemez; yalnızca aşağıdaki tetikleyici yazar.
alter table public.rate_limit_events enable row level security;
revoke all on public.rate_limit_events from public, anon, authenticated;

create or replace function public.enforce_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_action text := tg_argv[0];
  v_per_minute int := tg_argv[1]::int;
  v_per_hour int := tg_argv[2]::int;
  v_last_minute int;
  v_last_hour int;
begin
  -- Sistem/servis yazmaları (oturum yok) sınırlanmaz.
  if v_uid is null then
    return new;
  end if;

  select count(*) filter (where created_at > now() - interval '1 minute'),
         count(*)
    into v_last_minute, v_last_hour
    from public.rate_limit_events
   where user_id = v_uid
     and action = v_action
     and created_at > now() - interval '1 hour';

  if v_last_minute >= v_per_minute or v_last_hour >= v_per_hour then
    raise exception 'rate_limited' using errcode = 'P0001', hint = v_action;
  end if;

  insert into public.rate_limit_events (user_id, action) values (v_uid, v_action);

  -- Eski kayıtları temizle (24 saatten eski).
  delete from public.rate_limit_events
   where user_id = v_uid
     and created_at < now() - interval '1 day';

  return new;
end;
$$;

revoke execute on function public.enforce_rate_limit() from public, anon, authenticated;

-- Sınırlar: (işlem, dakikada, saatte)
drop trigger if exists rate_limit_messages on public.messages;
create trigger rate_limit_messages before insert on public.messages
  for each row execute function public.enforce_rate_limit('message', '20', '300');

drop trigger if exists rate_limit_project_messages on public.project_messages;
create trigger rate_limit_project_messages before insert on public.project_messages
  for each row execute function public.enforce_rate_limit('project_message', '20', '300');

drop trigger if exists rate_limit_posts on public.posts;
create trigger rate_limit_posts before insert on public.posts
  for each row execute function public.enforce_rate_limit('post', '3', '20');

drop trigger if exists rate_limit_post_replies on public.post_replies;
create trigger rate_limit_post_replies before insert on public.post_replies
  for each row execute function public.enforce_rate_limit('comment', '10', '120');

drop trigger if exists rate_limit_video_comments on public.video_comments;
create trigger rate_limit_video_comments before insert on public.video_comments
  for each row execute function public.enforce_rate_limit('comment', '10', '120');

drop trigger if exists rate_limit_idea_comments on public.idea_comments;
create trigger rate_limit_idea_comments before insert on public.idea_comments
  for each row execute function public.enforce_rate_limit('comment', '10', '120');

drop trigger if exists rate_limit_community_members on public.community_members;
create trigger rate_limit_community_members before insert on public.community_members
  for each row execute function public.enforce_rate_limit('community_join', '10', '30');

drop trigger if exists rate_limit_reports on public.reports;
create trigger rate_limit_reports before insert on public.reports
  for each row execute function public.enforce_rate_limit('report', '5', '20');

-- 2) YÖNETİCİ ROLÜ ----------------------------------------------------------

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Kimse arayüzden kendini yönetici yapamaz: tabloya hiçbir kullanıcı rolü erişemez.
-- Yönetici eklemek yalnızca veritabanı sahibi (SQL editörü) ile yapılır.
alter table public.admin_users enable row level security;
revoke all on public.admin_users from public, anon, authenticated;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.admin_users where user_id = (select auth.uid())
  );
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- 3) RAPORLAR: yönetici okuması -------------------------------------------
-- Tek bir SELECT kuralı: kişi kendi raporunu görür, yönetici hepsini görür.
drop policy if exists reports_read_own on public.reports;
drop policy if exists reports_read_own_or_admin on public.reports;
create policy reports_read_own_or_admin on public.reports
  for select to authenticated
  using (reporter_id = (select auth.uid()) or (select public.is_admin()));

-- Yönetici için rapor listesi (raporlayan ve hedef kullanıcı adlarıyla).
-- security invoker: reports üzerindeki RLS aynen uygulanır.
create or replace function public.admin_list_reports(p_limit int default 100, p_before timestamptz default null)
returns table (
  id uuid,
  target_type text,
  target_id uuid,
  reason text,
  created_at timestamptz,
  reporter_id uuid,
  reporter_username text,
  target_username text
)
language plpgsql
stable
security invoker
set search_path = public, pg_temp
as $$
begin
  if not (select public.is_admin()) then
    raise exception 'Admin required' using errcode = '42501';
  end if;
  return query
    select r.id, r.target_type, r.target_id, r.reason, r.created_at,
           r.reporter_id, rp.username, tp.username
      from public.reports r
      left join public.profiles rp on rp.id = r.reporter_id
      left join public.profiles tp on r.target_type = 'user' and tp.id = r.target_id
     where p_before is null or r.created_at < p_before
     order by r.created_at desc
     limit least(greatest(coalesce(p_limit, 100), 1), 200);
end;
$$;

revoke execute on function public.admin_list_reports(int, timestamptz) from public, anon;
grant execute on function public.admin_list_reports(int, timestamptz) to authenticated;

-- Yönetici eklemek için (kullanıcı kayıt olduktan sonra, SQL editöründe):
--   insert into public.admin_users (user_id)
--   select id from auth.users where email = '<e-posta>';
