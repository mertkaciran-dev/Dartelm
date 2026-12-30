-- 004: Video yorumları + kaydedilenler. Önceki dosyalardan SONRA çalıştır.
create table video_comments (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references videos(id) on delete cascade,
  author_id uuid not null references profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz default now()
);
create table video_saves (
  video_id uuid references videos(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (video_id, user_id)
);
alter table video_comments enable row level security;
alter table video_saves enable row level security;
create policy "video yorumları açık" on video_comments for select using (true);
create policy "video yorumu yaz" on video_comments for insert with check (auth.uid() = author_id);
create policy "video yorumunu sil" on video_comments for delete using (auth.uid() = author_id);
create policy "kaydedilenlerim" on video_saves for select using (auth.uid() = user_id);
create policy "kaydet" on video_saves for insert with check (auth.uid() = user_id);
create policy "kaydı kaldır" on video_saves for delete using (auth.uid() = user_id);
