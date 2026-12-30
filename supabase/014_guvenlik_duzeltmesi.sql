-- 014_guvenlik_duzeltmesi.sql  (HAZIR, HENÜZ UYGULANMADI)
-- Dartelm Supabase güvenlik ve hız düzeltmesi. Tek seferde, geri alınabilir.

begin;

-- 1) Tetikleyici fonksiyonlar dışarıdan çağrılamasın (tetikleyiciler aynen çalışır)
revoke execute on function public.handle_new_user()  from public, anon, authenticated;
revoke execute on function public.on_idea_created()  from public, anon, authenticated;
revoke execute on function public.on_like_change()   from public, anon, authenticated;
revoke execute on function public.on_video_created() from public, anon, authenticated;
revoke execute on function public.on_video_like()    from public, anon, authenticated;

-- 2) RLS hız düzeltmesi: auth.uid() her satır yerine sorgu başına bir kez hesaplansın
--    (54 kural, kuralların anlamı değişmez)
do $$
declare r record;
begin
  for r in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and coalesce(qual,'') || coalesce(with_check,'') ~ 'auth\.(uid|role|jwt)\(\)'
      and coalesce(qual,'') || coalesce(with_check,'') !~* 'select auth\.(uid|role|jwt)\(\)'
  loop
    execute format('alter policy %I on %I.%I%s%s', r.policyname, r.schemaname, r.tablename,
      case when r.qual is not null then ' using (' || regexp_replace(r.qual, 'auth\.(uid|role|jwt)\(\)', '(select auth.\1())', 'g') || ')' else '' end,
      case when r.with_check is not null then ' with check (' || regexp_replace(r.with_check, 'auth\.(uid|role|jwt)\(\)', '(select auth.\1())', 'g') || ')' else '' end);
  end loop;
end $$;

commit;

-- Geri alma (gerekirse):
-- grant execute on function public.handle_new_user(), public.on_idea_created(), public.on_like_change(),
--   public.on_video_created(), public.on_video_like() to public, anon, authenticated;
-- (2. bölüm kuralların anlamını değiştirmediği için geri almaya gerek yok.)
