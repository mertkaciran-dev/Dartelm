-- DARTELM veritabanı şeması. Supabase > SQL Editor'de tek seferde çalıştır.
-- Faz 1 (profiles, ideas, idea_likes, idea_comments) arayüzle birlikte hazır.
-- Faz 2-3 tabloları (projects, products, orders) şimdiden kurulur, arayüzü sonraki fazda gelir.

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique not null check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text,
  bio text,
  reputation int not null default 0,
  created_at timestamptz default now()
);

create table ideas (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references profiles(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 120),
  description text not null,
  category text not null check (category in ('web','mobile','tool','ui_template')),
  status text not null default 'open' check (status in ('open','building','published')),
  like_count int not null default 0,
  created_at timestamptz default now()
);
create index on ideas (category, created_at desc);

create table idea_likes (
  idea_id uuid references ideas(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  primary key (idea_id, user_id)
);

create table idea_comments (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references ideas(id) on delete cascade,
  author_id uuid not null references profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz default now()
);

-- Faz 2: Projeler
create table projects (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid references ideas(id) on delete set null,
  owner_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  notes text default '',
  tasks jsonb not null default '[]',
  status text not null default 'active' check (status in ('active','done')),
  created_at timestamptz default now()
);

-- Faz 3: Pazar
create table products (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references projects(id) on delete set null,
  seller_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  description text not null,
  category text not null check (category in ('theme','script','ui_kit','tool_pack')),
  price_cents int not null default 0 check (price_cents >= 0),
  currency text not null default 'USD',
  license text not null default 'standard',
  delivery_url text not null,
  status text not null default 'draft' check (status in ('draft','published')),
  created_at timestamptz default now()
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete restrict,
  buyer_id uuid not null references profiles(id) on delete cascade,
  amount_cents int not null,
  currency text not null,
  status text not null default 'paid' check (status in ('pending','paid','refunded')),
  delivery_url text not null,
  created_at timestamptz default now()
);

-- Kayıt olunca profil aç
create function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, username, display_name)
  values (new.id, lower(new.raw_user_meta_data->>'username'), new.raw_user_meta_data->>'username');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- İtibar: yeni fikir +2, alınan beğeni +1
create function on_idea_created() returns trigger language plpgsql security definer set search_path = public as $$
begin update profiles set reputation = reputation + 2 where id = new.author_id; return new; end $$;
create trigger idea_created after insert on ideas for each row execute function on_idea_created();

create function on_like_change() returns trigger language plpgsql security definer set search_path = public as $$
declare a uuid; d int;
begin
  d := case tg_op when 'INSERT' then 1 else -1 end;
  update ideas set like_count = like_count + d where id = coalesce(new.idea_id, old.idea_id) returning author_id into a;
  update profiles set reputation = greatest(reputation + d, 0) where id = a;
  return null;
end $$;
create trigger like_changed after insert or delete on idea_likes for each row execute function on_like_change();

-- RLS
alter table profiles enable row level security;
alter table ideas enable row level security;
alter table idea_likes enable row level security;
alter table idea_comments enable row level security;
alter table projects enable row level security;
alter table products enable row level security;
alter table orders enable row level security;

create policy "profil herkese açık" on profiles for select using (true);
create policy "profilini düzenle" on profiles for update using (auth.uid() = id);
revoke update on profiles from authenticated;
grant update (display_name, bio) on profiles to authenticated;

create policy "fikirler herkese açık" on ideas for select using (true);
create policy "fikir ekle" on ideas for insert with check (auth.uid() = author_id);
create policy "fikir düzenle" on ideas for update using (auth.uid() = author_id);
create policy "fikir sil" on ideas for delete using (auth.uid() = author_id);

create policy "beğeniler okunur" on idea_likes for select using (true);
create policy "beğen" on idea_likes for insert with check (auth.uid() = user_id);
create policy "beğeniyi geri al" on idea_likes for delete using (auth.uid() = user_id);

create policy "yorumlar okunur" on idea_comments for select using (true);
create policy "yorum yaz" on idea_comments for insert with check (auth.uid() = author_id);
create policy "yorum sil" on idea_comments for delete using (auth.uid() = author_id);

create policy "projem" on projects for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

create policy "yayındaki ürünler" on products for select using (status = 'published' or auth.uid() = seller_id);
create policy "ürün ekle" on products for insert with check (auth.uid() = seller_id);
create policy "ürün düzenle" on products for update using (auth.uid() = seller_id);

create policy "siparişlerim" on orders for select using (
  auth.uid() = buyer_id or auth.uid() in (select seller_id from products where id = product_id));
create policy "sipariş ver" on orders for insert with check (auth.uid() = buyer_id);
