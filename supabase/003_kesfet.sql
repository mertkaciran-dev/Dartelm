-- 003: Keşfet (video akışı). Önceki dosyalardan SONRA çalıştır.
create table videos (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references profiles(id) on delete cascade,
  idea_id uuid references ideas(id) on delete set null,
  caption text not null default '' check (char_length(caption) <= 300),
  video_url text not null,
  like_count int not null default 0,
  created_at timestamptz default now()
);
create index on videos (created_at desc);
create table video_likes (
  video_id uuid references videos(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  primary key (video_id, user_id)
);
alter table videos enable row level security;
alter table video_likes enable row level security;
create policy "videolar açık" on videos for select using (true);
create policy "video yükle" on videos for insert with check (auth.uid() = author_id);
create policy "video sil" on videos for delete using (auth.uid() = author_id);
create policy "video beğenileri açık" on video_likes for select using (true);
create policy "video beğen" on video_likes for insert with check (auth.uid() = user_id);
create policy "video beğeniyi geri al" on video_likes for delete using (auth.uid() = user_id);

-- İtibar: yeni video +3, alınan video beğenisi +1
create function on_video_created() returns trigger language plpgsql security definer set search_path = public as $$
begin update profiles set reputation = reputation + 3 where id = new.author_id; return new; end $$;
create trigger video_created after insert on videos for each row execute function on_video_created();
create function on_video_like() returns trigger language plpgsql security definer set search_path = public as $$
declare a uuid; d int;
begin
  d := case tg_op when 'INSERT' then 1 else -1 end;
  update videos set like_count = like_count + d where id = coalesce(new.video_id, old.video_id) returning author_id into a;
  update profiles set reputation = greatest(reputation + d, 0) where id = a;
  return null;
end $$;
create trigger video_like_changed after insert or delete on video_likes for each row execute function on_video_like();

-- Depolama (50 MB, mp4/webm/mov)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos','videos',true,52428800,array['video/mp4','video/webm','video/quicktime']);
create policy "videolar herkese açık" on storage.objects for select using (bucket_id = 'videos');
create policy "kendi klasörüne yükle" on storage.objects for insert to authenticated
  with check (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "kendi videosunu sil" on storage.objects for delete to authenticated
  using (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text);
