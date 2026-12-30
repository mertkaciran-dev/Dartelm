-- 005: Pazar. Önceki dosyalardan SONRA çalıştır.
-- Teslim bağlantısı (delivery_url) herkese açık değildir; yalnızca satın alma fonksiyonu siparişe kopyalar.
revoke select on products from anon, authenticated;
grant select (id, project_id, seller_id, title, description, category, price_cents, currency, license, status, created_at)
  on products to anon, authenticated;
create unique index on orders (product_id, buyer_id);
revoke insert on orders from authenticated;

create function buy_product(pid uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare p products; oid uuid;
begin
  if auth.uid() is null then raise exception 'Giriş gerekli'; end if;
  select * into p from products where id = pid and status = 'published';
  if not found then raise exception 'Ürün bulunamadı'; end if;
  if p.seller_id = auth.uid() then raise exception 'Kendi ürününü satın alamazsın'; end if;
  select id into oid from orders where product_id = pid and buyer_id = auth.uid();
  if found then return oid; end if;
  -- TEST MODU: ödeme sağlayıcısı bağlanana kadar sipariş doğrudan 'paid' kaydedilir.
  insert into orders (product_id, buyer_id, amount_cents, currency, status, delivery_url)
  values (p.id, auth.uid(), p.price_cents, p.currency, 'paid', p.delivery_url) returning id into oid;
  update profiles set reputation = reputation + 5 where id = p.seller_id;
  return oid;
end $$;
grant execute on function buy_product(uuid) to authenticated;
