-- 002: Mesajlaşma + Topluluk. schema.sql'den SONRA çalıştır.
create table messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references profiles(id) on delete cascade,
  recipient_id uuid not null references profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  read_at timestamptz,
  created_at timestamptz default now(),
  check (sender_id <> recipient_id)
);
create index on messages (recipient_id, read_at);
create index on messages (sender_id, recipient_id, created_at desc);

create table posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references profiles(id) on delete cascade,
  topic text not null check (topic in ('genel','yardim','geri_bildirim','vitrin')),
  title text not null check (char_length(title) between 3 and 140),
  body text not null check (char_length(body) between 5 and 8000),
  created_at timestamptz default now()
);
create index on posts (topic, created_at desc);

create table post_replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts(id) on delete cascade,
  author_id uuid not null references profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz default now()
);

alter table messages enable row level security;
alter table posts enable row level security;
alter table post_replies enable row level security;

create policy "mesajlarım" on messages for select using (auth.uid() in (sender_id, recipient_id));
create policy "mesaj gönder" on messages for insert with check (auth.uid() = sender_id);
create policy "okundu işaretle" on messages for update using (auth.uid() = recipient_id);
revoke update on messages from authenticated;
grant update (read_at) on messages to authenticated;

create policy "gönderiler açık" on posts for select using (true);
create policy "gönderi yaz" on posts for insert with check (auth.uid() = author_id);
create policy "gönderi sil" on posts for delete using (auth.uid() = author_id);
create policy "cevaplar açık" on post_replies for select using (true);
create policy "cevap yaz" on post_replies for insert with check (auth.uid() = author_id);
create policy "cevap sil" on post_replies for delete using (auth.uid() = author_id);
