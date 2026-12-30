-- 011: Project-sale metadata, private delivery files, verified reviews, wishlists,
-- seller responses, refund requests, and explicit test-mode order handling.
-- Run after schema.sql and 002-010 in numeric order. Do not execute this file
-- until reviewed and applied manually; this change has not been run here.

alter table public.products
  add column if not exists product_type text not null default 'template',
  add column if not exists demo_url text,
  add column if not exists technology_tags text[] not null default '{}',
  add column if not exists version_notes text not null default '';

update public.products
set product_type = case category
  when 'script' then 'source_code'
  when 'tool_pack' then 'source_code'
  else 'template'
end
where product_type = 'template';

create or replace function public.valid_product_technology_tags(p_tags text[])
returns boolean
language sql
immutable
set search_path = public
as $$
  select cardinality(coalesce(p_tags, '{}')) <= 15
    and not exists (
      select 1
      from unnest(coalesce(p_tags, '{}')) as tag
      where char_length(tag) not between 1 and 40
    );
$$;
revoke all on function public.valid_product_technology_tags(text[]) from public, anon, authenticated;
grant execute on function public.valid_product_technology_tags(text[]) to authenticated;

alter table public.products
  drop constraint if exists products_product_type_check,
  drop constraint if exists products_demo_url_check,
  drop constraint if exists products_technology_tags_check,
  drop constraint if exists products_version_notes_check,
  drop constraint if exists products_status_check;
alter table public.products
  add constraint products_product_type_check
    check (product_type in ('template', 'source_code', 'full_project', 'service_package')),
  add constraint products_demo_url_check
    check (demo_url is null or (char_length(demo_url) <= 2048 and demo_url ~ '^https://')),
  add constraint products_technology_tags_check
    check (public.valid_product_technology_tags(technology_tags)),
  add constraint products_version_notes_check
    check (char_length(version_notes) <= 5000),
  add constraint products_status_check
    check (status in ('draft', 'published', 'paused', 'archived'));
alter table public.products alter column delivery_url drop not null;

alter table public.orders
  add column if not exists payment_verified boolean not null default false;
alter table public.orders
  drop constraint if exists orders_status_check;
alter table public.orders
  add constraint orders_status_check
    check (status in ('pending', 'paid', 'fulfilled', 'refunded'));
alter table public.orders alter column status set default 'pending';
alter table public.orders alter column delivery_url drop not null;

create or replace function public.community_media_visible(
  p_entity_type text,
  p_entity_id uuid
) returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when p_entity_type = 'post' then coalesce((
      select p.community_id is null or public.can_view_community(p.community_id)
      from public.posts p
      where p.id = p_entity_id
    ), false)
    when p_entity_type = 'product' then coalesce((
      select p.status = 'published'
        or p.seller_id = auth.uid()
        or exists (
          select 1
          from public.orders o
          where o.product_id = p.id
            and o.buyer_id = auth.uid()
            and (
              (o.status = 'paid' and o.payment_verified)
              or (o.status = 'fulfilled' and o.amount_cents = 0)
            )
        )
      from public.products p
      where p.id = p_entity_id
    ), false)
    else true
  end;
$$;
revoke all on function public.community_media_visible(text, uuid) from public, anon, authenticated;
grant execute on function public.community_media_visible(text, uuid) to anon, authenticated;

create index if not exists products_seller_created_idx
  on public.products (seller_id, created_at desc);
create index if not exists orders_product_status_idx
  on public.orders (product_id, status, payment_verified);

create table if not exists public.product_deliverables (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  storage_path text not null unique
    check (storage_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(zip|pdf)$'),
  file_name text not null check (char_length(file_name) between 1 and 200),
  mime_type text not null check (mime_type in ('application/zip', 'application/pdf')),
  size_bytes bigint not null check (size_bytes between 1 and 104857600),
  position smallint not null check (position between 0 and 4),
  created_at timestamptz not null default now(),
  unique (product_id, position),
  constraint product_deliverables_path_product_check
    check (split_part(storage_path, '/', 2) = product_id::text)
);

create table if not exists public.product_wishlists (
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create table if not exists public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  order_id uuid not null unique references public.orders(id) on delete cascade,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  reviewer_username text not null default '',
  rating smallint not null check (rating between 1 and 5),
  title text not null default '' check (char_length(title) <= 100),
  body text not null check (char_length(body) between 3 and 3000),
  seller_response text check (seller_response is null or char_length(seller_response) <= 3000),
  seller_responded_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.product_refund_requests (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  seller_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (char_length(reason) between 10 and 2000),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  seller_response text check (seller_response is null or char_length(seller_response) <= 2000),
  created_at timestamptz not null default now(),
  responded_at timestamptz
);

create index if not exists product_reviews_product_created_idx
  on public.product_reviews (product_id, created_at desc);
create index if not exists product_refund_requests_seller_status_idx
  on public.product_refund_requests (seller_id, status, created_at desc);
create index if not exists product_wishlists_user_created_idx
  on public.product_wishlists (user_id, created_at desc);

create or replace function public.product_delivery_allowed(p_product_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and (
    exists (
      select 1 from public.products p
      where p.id = p_product_id and p.seller_id = auth.uid()
    )
    or exists (
      select 1
      from public.orders o
      where o.product_id = p_product_id
        and o.buyer_id = auth.uid()
        and (
          (o.status = 'paid' and o.payment_verified)
          or (o.status = 'fulfilled' and o.amount_cents = 0)
        )
    )
  );
$$;

create or replace function public.publish_product(p_product_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_file_count integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select * into v_product
  from public.products p
  where p.id = p_product_id and p.seller_id = auth.uid()
  for update;
  if not found or v_product.status <> 'draft' then return false; end if;

  select count(*) into v_file_count
  from public.product_deliverables d
  where d.product_id = p_product_id;
  if v_product.product_type <> 'service_package' and v_file_count = 0 then
    raise exception 'A delivery file is required' using errcode = '22023';
  end if;

  update public.products
  set status = 'published'
  where id = p_product_id and seller_id = auth.uid();
  return true;
end;
$$;

create or replace function public.set_product_status(p_product_id uuid, p_status text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_file_count integer;
begin
  if auth.uid() is null or p_status not in ('published', 'paused', 'archived') then
    return false;
  end if;
  select * into v_product
  from public.products p
  where p.id = p_product_id and p.seller_id = auth.uid()
  for update;
  if not found or v_product.status = 'draft' then return false; end if;

  if p_status = 'published' then
    select count(*) into v_file_count
    from public.product_deliverables d
    where d.product_id = p_product_id;
    if v_product.product_type <> 'service_package' and v_file_count = 0 then
      return false;
    end if;
  end if;

  update public.products
  set status = p_status
  where id = p_product_id and seller_id = auth.uid();
  return true;
end;
$$;

create or replace function public.claim_free_product(p_product_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_order_id uuid;
  v_existing_status text;
  v_existing_payment_verified boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select * into v_product
  from public.products p
  where p.id = p_product_id and p.status = 'published'
  for update;
  if not found or v_product.price_cents <> 0 then
    raise exception 'This is not an available free product' using errcode = '22023';
  end if;
  if v_product.seller_id = auth.uid() then
    raise exception 'Sellers cannot claim their own product' using errcode = '42501';
  end if;

  select o.id, o.status, o.payment_verified
    into v_order_id, v_existing_status, v_existing_payment_verified
  from public.orders o
  where o.product_id = p_product_id and o.buyer_id = auth.uid();
  if found then
    if v_existing_status = 'refunded' then
      raise exception 'This order is not eligible for free fulfillment' using errcode = '22023';
    end if;
    if v_existing_status = 'paid' and v_existing_payment_verified then
      return v_order_id;
    end if;
    update public.orders
    set amount_cents = 0, status = 'fulfilled', payment_verified = false, delivery_url = null
    where id = v_order_id;
    return v_order_id;
  end if;

  insert into public.orders (
    product_id, buyer_id, amount_cents, currency, status, delivery_url, payment_verified
  ) values (
    v_product.id, auth.uid(), 0, v_product.currency, 'fulfilled', null, false
  ) returning id into v_order_id;
  return v_order_id;
end;
$$;

create or replace function public.set_product_review_response(
  p_review_id uuid,
  p_response text
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_changed integer;
begin
  if auth.uid() is null or char_length(trim(coalesce(p_response, ''))) not between 3 and 3000 then
    return false;
  end if;
  update public.product_reviews r
  set seller_response = trim(p_response), seller_responded_at = now()
  from public.products p
  where r.id = p_review_id
    and p.id = r.product_id
    and p.seller_id = auth.uid();
  get diagnostics v_changed = row_count;
  return v_changed = 1;
end;
$$;

create or replace function public.has_product_review(p_product_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.product_reviews r
    where r.product_id = p_product_id
      and r.buyer_id = auth.uid()
  );
$$;

create or replace function public.decide_product_refund(
  p_request_id uuid,
  p_decision text,
  p_response text
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_changed integer;
begin
  if auth.uid() is null
     or p_decision not in ('accepted', 'declined')
     or char_length(trim(coalesce(p_response, ''))) > 2000 then
    return false;
  end if;
  update public.product_refund_requests r
  set status = p_decision,
      seller_response = nullif(trim(coalesce(p_response, '')), ''),
      responded_at = now()
  where r.id = p_request_id
    and r.seller_id = auth.uid()
    and r.status = 'pending';
  get diagnostics v_changed = row_count;
  return v_changed = 1;
end;
$$;

create or replace function public.request_product_refund(
  p_order_id uuid,
  p_reason text
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product_id uuid;
  v_seller_id uuid;
  v_request_id uuid;
begin
  if auth.uid() is null
     or char_length(trim(coalesce(p_reason, ''))) not between 10 and 2000 then
    raise exception 'Invalid refund request' using errcode = '22023';
  end if;

  select o.product_id, p.seller_id into v_product_id, v_seller_id
  from public.orders o
  join public.products p on p.id = o.product_id
  where o.id = p_order_id
    and o.buyer_id = auth.uid()
    and o.status = 'paid'
    and o.payment_verified
  for update of o;
  if not found then
    raise exception 'A verified paid order is required' using errcode = '42501';
  end if;

  insert into public.product_refund_requests (
    order_id, product_id, buyer_id, seller_id, reason
  ) values (
    p_order_id, v_product_id, auth.uid(), v_seller_id, trim(p_reason)
  ) returning id into v_request_id;
  return v_request_id;
end;
$$;

create or replace function public.set_product_review_username()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  select p.username into new.reviewer_username
  from public.profiles p
  where p.id = new.buyer_id;
  return new;
end;
$$;

drop trigger if exists product_review_username on public.product_reviews;
create trigger product_review_username
before insert on public.product_reviews
for each row execute function public.set_product_review_username();

revoke all on function public.product_delivery_allowed(uuid) from public, anon, authenticated;
revoke all on function public.publish_product(uuid) from public, anon, authenticated;
revoke all on function public.set_product_status(uuid, text) from public, anon, authenticated;
revoke all on function public.claim_free_product(uuid) from public, anon, authenticated;
revoke all on function public.set_product_review_response(uuid, text) from public, anon, authenticated;
revoke all on function public.has_product_review(uuid) from public, anon, authenticated;
revoke all on function public.decide_product_refund(uuid, text, text) from public, anon, authenticated;
revoke all on function public.request_product_refund(uuid, text) from public, anon, authenticated;
revoke all on function public.set_product_review_username() from public, anon, authenticated;
revoke all on function public.buy_product(uuid) from public, anon, authenticated;
grant execute on function public.product_delivery_allowed(uuid) to anon, authenticated;
grant execute on function public.publish_product(uuid) to authenticated;
grant execute on function public.set_product_status(uuid, text) to authenticated;
grant execute on function public.claim_free_product(uuid) to authenticated;
grant execute on function public.set_product_review_response(uuid, text) to authenticated;
grant execute on function public.has_product_review(uuid) to authenticated;
grant execute on function public.decide_product_refund(uuid, text, text) to authenticated;
grant execute on function public.request_product_refund(uuid, text) to authenticated;

alter table public.product_deliverables enable row level security;
alter table public.product_wishlists enable row level security;
alter table public.product_reviews enable row level security;
alter table public.product_refund_requests enable row level security;

drop policy if exists product_deliverables_access on public.product_deliverables;
create policy product_deliverables_access on public.product_deliverables
  for select to authenticated
  using (public.product_delivery_allowed(product_id));
drop policy if exists product_deliverables_seller_insert on public.product_deliverables;
create policy product_deliverables_seller_insert on public.product_deliverables
  for insert to authenticated
  with check (
    split_part(storage_path, '/', 1) = auth.uid()::text
    and split_part(storage_path, '/', 2) = product_id::text
    and exists (
      select 1 from public.products p
      where p.id = product_id and p.seller_id = auth.uid() and p.status = 'draft'
    )
  );
drop policy if exists product_deliverables_seller_delete on public.product_deliverables;
create policy product_deliverables_seller_delete on public.product_deliverables
  for delete to authenticated
  using (
    exists (
      select 1 from public.products p
      where p.id = product_id and p.seller_id = auth.uid() and p.status = 'draft'
    )
  );

drop policy if exists product_wishlists_owner_select on public.product_wishlists;
create policy product_wishlists_owner_select on public.product_wishlists
  for select to authenticated using (user_id = auth.uid());
drop policy if exists product_wishlists_owner_insert on public.product_wishlists;
create policy product_wishlists_owner_insert on public.product_wishlists
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.products p
      where p.id = product_id and p.status = 'published'
    )
  );
drop policy if exists product_wishlists_owner_delete on public.product_wishlists;
create policy product_wishlists_owner_delete on public.product_wishlists
  for delete to authenticated using (user_id = auth.uid());

drop policy if exists product_reviews_public_read on public.product_reviews;
create policy product_reviews_public_read on public.product_reviews
  for select to anon, authenticated using (true);
drop policy if exists product_reviews_verified_buyer_insert on public.product_reviews;
create policy product_reviews_verified_buyer_insert on public.product_reviews
  for insert to authenticated
  with check (
    buyer_id = auth.uid()
    and exists (
      select 1
      from public.orders o
      where o.id = order_id
        and o.product_id = product_id
        and o.buyer_id = auth.uid()
        and (
          (o.status = 'paid' and o.payment_verified)
          or (o.status = 'fulfilled' and o.amount_cents = 0)
        )
    )
  );

drop policy if exists product_refund_requests_participant_read on public.product_refund_requests;
create policy product_refund_requests_participant_read on public.product_refund_requests
  for select to authenticated
  using (buyer_id = auth.uid() or seller_id = auth.uid());
drop policy if exists product_refund_requests_verified_buyer_insert on public.product_refund_requests;

drop policy if exists products_visible_or_owned on public.products;
drop policy if exists "yayındaki ürünler" on public.products;
create policy products_visible_or_owned on public.products
  for select to anon, authenticated
  using (
    status = 'published'
    or auth.uid() = seller_id
    or public.product_delivery_allowed(id)
  );
drop policy if exists products_create_draft on public.products;
drop policy if exists "ürün ekle" on public.products;
create policy products_create_draft on public.products
  for insert to authenticated
  with check (
    auth.uid() = seller_id
    and status = 'draft'
    and (
      project_id is null
      or exists (
        select 1 from public.projects pr
        where pr.id = project_id and pr.owner_id = auth.uid()
      )
    )
  );
drop policy if exists products_delete_draft on public.products;
drop policy if exists "ürün düzenle" on public.products;
create policy products_delete_draft on public.products
  for delete to authenticated
  using (auth.uid() = seller_id and status = 'draft');

drop policy if exists orders_participant_read on public.orders;
drop policy if exists "siparişlerim" on public.orders;
create policy orders_participant_read on public.orders
  for select to authenticated
  using (
    buyer_id = auth.uid()
    or exists (
      select 1 from public.products p
      where p.id = product_id and p.seller_id = auth.uid()
    )
  );
drop policy if exists "sipariş ver" on public.orders;

drop policy if exists product_deliverables_no_direct_write on public.product_deliverables;
create policy product_deliverables_no_direct_write on public.product_deliverables
  for all to anon, authenticated using (false) with check (false);
drop policy if exists product_wishlists_no_direct_access on public.product_wishlists;
create policy product_wishlists_no_direct_access on public.product_wishlists
  for all to anon, authenticated using (false) with check (false);
drop policy if exists product_reviews_no_direct_mutation on public.product_reviews;
create policy product_reviews_no_direct_mutation on public.product_reviews
  for all to anon, authenticated using (false) with check (false);
drop policy if exists product_refund_requests_no_direct_mutation on public.product_refund_requests;
create policy product_refund_requests_no_direct_mutation on public.product_refund_requests
  for all to anon, authenticated using (false) with check (false);

revoke all on public.products from public, anon, authenticated;
grant select (
  id, project_id, seller_id, title, description, category, price_cents, currency,
  license, status, product_type, demo_url, technology_tags, version_notes, created_at
) on public.products to anon, authenticated;
grant insert (
  project_id, seller_id, title, description, category, price_cents, currency,
  license, product_type, demo_url, technology_tags, version_notes, status
) on public.products to authenticated;
grant delete on public.products to authenticated;

revoke all on public.orders from public, anon, authenticated;
grant select (
  id, product_id, buyer_id, amount_cents, currency, status, payment_verified, created_at
) on public.orders to authenticated;

revoke all on public.product_deliverables from public, anon, authenticated;
grant select (
  id, product_id, storage_path, file_name, mime_type, size_bytes, position, created_at
) on public.product_deliverables to authenticated;
grant insert (
  product_id, storage_path, file_name, mime_type, size_bytes, position
) on public.product_deliverables to authenticated;
grant delete on public.product_deliverables to authenticated;

revoke all on public.product_wishlists from public, anon, authenticated;
grant select (user_id, product_id, created_at) on public.product_wishlists to authenticated;
grant insert (user_id, product_id) on public.product_wishlists to authenticated;
grant delete on public.product_wishlists to authenticated;

revoke all on public.product_reviews from public, anon, authenticated;
grant select (
  id, product_id, reviewer_username, rating, title, body,
  seller_response, seller_responded_at, created_at
) on public.product_reviews to anon, authenticated;
grant insert (product_id, order_id, buyer_id, rating, title, body)
  on public.product_reviews to authenticated;

revoke all on public.product_refund_requests from public, anon, authenticated;
grant select (
  id, order_id, product_id, buyer_id, seller_id, reason, status,
  seller_response, created_at, responded_at
) on public.product_refund_requests to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-deliverables',
  'product-deliverables',
  false,
  104857600,
  array['application/zip', 'application/pdf']
)
on conflict (id) do update
set name = excluded.name,
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists product_deliverables_private_read on storage.objects;
create policy product_deliverables_private_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'product-deliverables'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1
        from public.product_deliverables d
        where d.storage_path = storage.objects.name
          and public.product_delivery_allowed(d.product_id)
      )
    )
  );

drop policy if exists product_deliverables_owner_upload on storage.objects;
create policy product_deliverables_owner_upload on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'product-deliverables'
    and (storage.foldername(name))[1] = auth.uid()::text
    and array_length(storage.foldername(name), 1) = 2
    and (storage.foldername(name))[2] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and storage.filename(name) ~* '^[0-9a-f-]{36}\.(zip|pdf)$'
    and exists (
      select 1
      from public.products p
      where p.id::text = (storage.foldername(name))[2]
        and p.seller_id = auth.uid()
        and p.status = 'draft'
    )
  );

drop policy if exists product_deliverables_owner_delete on storage.objects;
create policy product_deliverables_owner_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'product-deliverables'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1
      from public.products p
      where p.id::text = (storage.foldername(name))[2]
        and p.seller_id = auth.uid()
        and p.status = 'draft'
    )
  );

notify pgrst, 'reload schema';
