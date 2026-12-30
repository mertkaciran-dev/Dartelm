import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getServerDict, getServerLang } from '@/lib/i18n-server'
import { money } from '@/lib/format'
import { fetchSignedProductDeliverables } from '@/lib/product-delivery'
import { ShoppingBagIcon } from '@/components/Icons'
import { getPageMetadata } from '@/lib/seo'
import LocalTime from '@/components/LocalTime'

export function generateMetadata() {
  return getPageMetadata('orders', { path: '/orders', robots: { index: false, follow: false } })
}

function isEntitled(order) {
  return (order.status === 'paid' && order.payment_verified) ||
    (order.status === 'fulfilled' && order.amount_cents === 0)
}

export default async function Orders() {
  const supabase = createClient()
  const t = getServerDict().market
  const lang = getServerLang()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError) console.error('Orders auth check failed:', authError)
  if (!user) redirect(`/login?next=${encodeURIComponent('/orders')}`)

  const [boughtResult, soldResult] = await Promise.all([
    supabase
      .from('orders')
      .select('id,product_id,amount_cents,currency,status,payment_verified,created_at,products!orders_product_id_fkey(id,title,product_type)')
      .eq('buyer_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('orders')
      .select('id,product_id,buyer_id,amount_cents,currency,status,payment_verified,created_at,products!orders_product_id_fkey!inner(id,title,seller_id),profiles!orders_buyer_id_fkey(username)')
      .eq('products.seller_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50),
  ])
  if (boughtResult.error) console.error('Buyer order history query failed:', boughtResult.error)
  if (soldResult.error) console.error('Seller order history query failed:', soldResult.error)
  const bought = boughtResult.data || []
  const sold = soldResult.data || []
  const verifiedSales = sold.filter((order) => order.status === 'paid' && order.payment_verified)
  const revenueByCurrency = verifiedSales.reduce((totals, order) => {
    totals[order.currency] = (totals[order.currency] || 0) + order.amount_cents
    return totals
  }, {})
  const boughtWithFiles = await Promise.all(bought.map(async (order) => {
    if (!isEntitled(order)) return { ...order, files: [], deliveryError: false }
    try {
      const files = await fetchSignedProductDeliverables(supabase, order.product_id)
      return { ...order, files, deliveryError: false }
    } catch (deliveryError) {
      console.error('Buyer order delivery link creation failed:', deliveryError)
      return { ...order, files: [], deliveryError: true }
    }
  }))

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <header className="flex items-center gap-3">
        <ShoppingBagIcon className="h-8 w-8 text-heat-dark" />
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink">{t.orders.title}</h1>
          <p className="mt-1 text-sm text-steel">{t.orders.subtitle}</p>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="card rounded-2xl p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-steel">{t.orders.bought}</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-ink">{bought.length}</p>
        </div>
        <div className="card rounded-2xl p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-steel">{t.orders.sold}</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-ink">{verifiedSales.length}</p>
        </div>
        <div className="card rounded-2xl p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-steel">{t.orders.revenue}</p>
          <div className="mt-1 space-y-1">
            {Object.keys(revenueByCurrency).length ? Object.entries(revenueByCurrency).map(([currency, cents]) => (
              <p key={currency} className="font-mono text-xl font-extrabold text-emerald-700">{money(cents, currency, lang, t.orders.free)}</p>
            )) : <p className="font-mono text-2xl font-extrabold text-ink">{money(0, 'TRY', lang, t.orders.free)}</p>}
          </div>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-ink">{t.orders.bought}</h2>
        {boughtResult.error ? (
          <p role="alert" className="card mt-3 rounded-2xl p-5 text-sm text-red-700">{t.detail.checkoutError}</p>
        ) : boughtWithFiles.length === 0 ? (
          <div className="card mt-3 rounded-2xl p-6 text-sm text-steel">
            {t.orders.emptyBought} <Link href="/market" className="font-semibold text-ink underline">{t.wishlist.browse}</Link>
          </div>
        ) : (
          <ul className="card mt-3 divide-y divide-line rounded-2xl">
            {boughtWithFiles.map((order) => (
              <li key={order.id} className="space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/market/${order.product_id}`} className="break-words font-bold text-ink hover:underline">{order.products?.title}</Link>
                    <p className="mt-1 text-xs text-steel">
                      <LocalTime value={order.created_at} mode="date" /> · {money(order.amount_cents, order.currency, lang, t.orders.free)}
                    </p>
                  </div>
                  <span className="rounded-full bg-paper px-3 py-1 text-xs font-semibold text-ink">
                    {order.status === 'fulfilled' && order.amount_cents === 0
                      ? t.orders.free
                      : order.status === 'paid' && order.payment_verified
                        ? t.orders.paid
                        : t.orders.unverified}
                  </span>
                </div>
                {order.deliveryError ? (
                  <p role="alert" className="text-sm text-red-700">{t.orders.downloadFailed}</p>
                ) : order.files.length ? (
                  <ul className="flex flex-wrap gap-2">
                    {order.files.map((file) => (
                      <li key={file.id}>
                        <a href={file.url} target="_blank" rel="noopener noreferrer" className="btn-ghost inline-flex min-h-11 items-center rounded-full px-4 text-xs">
                          {t.orders.download}: {file.file_name}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : isEntitled(order) ? (
                  <p className="text-xs text-steel">{t.orders.noFiles}</p>
                ) : null}
                {order.status === 'paid' && order.payment_verified && (
                  <Link href={`/market/${order.product_id}`} className="inline-flex min-h-11 items-center rounded-full px-3 text-xs font-semibold text-ink hover:bg-paper">
                    {t.refunds.request}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold text-ink">{t.orders.sold}</h2>
          <Link href="/market/seller" className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-ink hover:bg-paper">{t.seller.title}</Link>
        </div>
        {soldResult.error ? (
          <p role="alert" className="card mt-3 rounded-2xl p-5 text-sm text-red-700">{t.seller.statusFailed}</p>
        ) : sold.length === 0 ? (
          <div className="card mt-3 rounded-2xl p-6 text-sm text-steel">
            {t.orders.emptySold} <Link href="/market/new" className="font-semibold text-ink underline">{t.newProduct.create}</Link>
          </div>
        ) : (
          <ul className="card mt-3 divide-y divide-line rounded-2xl">
            {sold.map((order) => (
              <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <Link href={`/market/${order.product_id}`} className="break-words font-bold text-ink hover:underline">{order.products?.title}</Link>
                  <p className="mt-1 text-xs text-steel">
                    @{order.profiles?.username} · <LocalTime value={order.created_at} mode="date" />
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-sm font-bold text-ink">{money(order.amount_cents, order.currency, lang, t.orders.free)}</p>
                  <p className="text-xs text-steel">
                    {order.status === 'fulfilled' && order.amount_cents === 0
                      ? t.orders.free
                      : order.status === 'paid' && order.payment_verified
                        ? t.orders.paid
                        : t.orders.unverified}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
