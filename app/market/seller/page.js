import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getServerDict, getServerLang } from '@/lib/i18n-server'
import { PCOLS, money } from '@/lib/format'
import ProductCard from '@/components/ProductCard'
import SellerProductControls from '@/components/SellerProductControls'
import RefundRequestControls from '@/components/RefundRequestControls'
import { getPageMetadata } from '@/lib/seo'
import LocalTime from '@/components/LocalTime'

export function generateMetadata() {
  return getPageMetadata('sellerDashboard', { path: '/market/seller', robots: { index: false, follow: false } })
}

export default async function SellerDashboard() {
  const supabase = createClient()
  const t = getServerDict().market
  const lang = getServerLang()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError) console.error('Seller dashboard auth check failed:', authError)
  if (!user) redirect(`/login?next=${encodeURIComponent('/market/seller')}`)

  const [productsResult, ordersResult, refundsResult] = await Promise.all([
    supabase
      .from('products')
      .select(PCOLS)
      .eq('seller_id', user.id)
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('orders')
      .select('id,product_id,buyer_id,amount_cents,currency,status,payment_verified,created_at,products!orders_product_id_fkey!inner(title,seller_id),profiles!orders_buyer_id_fkey(username)')
      .eq('products.seller_id', user.id)
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('product_refund_requests')
      .select('id,order_id,product_id,buyer_id,reason,status,seller_response,created_at,profiles!product_refund_requests_buyer_id_fkey(username),products!product_refund_requests_product_id_fkey(title)')
      .eq('seller_id', user.id)
      .order('created_at', { ascending: false })
      .limit(100),
  ])
  if (productsResult.error) console.error('Seller products query failed:', productsResult.error)
  if (ordersResult.error) console.error('Seller orders query failed:', ordersResult.error)
  if (refundsResult.error) console.error('Seller refund requests query failed:', refundsResult.error)
  const products = productsResult.data || []
  const orders = ordersResult.data || []
  const refunds = refundsResult.data || []
  const verifiedSales = orders.filter((order) => order.status === 'paid' && order.payment_verified)
  const revenueByCurrency = verifiedSales.reduce((totals, order) => {
    totals[order.currency] = (totals[order.currency] || 0) + order.amount_cents
    return totals
  }, {})
  const hasQueryError = productsResult.error || ordersResult.error || refundsResult.error

  return (
    <div className="mx-auto max-w-6xl space-y-7">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink">{t.seller.title}</h1>
          <p className="mt-2 text-sm text-steel">{t.seller.subtitle}</p>
        </div>
        <nav className="flex flex-wrap gap-2">
          <Link href="/market/new" className="btn min-h-11 rounded-full px-5">{t.newProduct.create}</Link>
          <Link href="/market/wishlist" className="min-h-11 rounded-full border border-line px-4 py-3 text-sm font-semibold text-ink">{t.wishlist.title}</Link>
        </nav>
      </header>

      {hasQueryError && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{t.seller.statusFailed}</p>}

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="card rounded-2xl p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-steel">{t.seller.products}</p>
          <p className="mt-2 font-mono text-2xl font-extrabold text-ink">{products.length}</p>
        </div>
        <div className="card rounded-2xl p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-steel">{t.seller.sales}</p>
          <p className="mt-2 font-mono text-2xl font-extrabold text-ink">{verifiedSales.length}</p>
        </div>
        <div className="card rounded-2xl p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-steel">{t.seller.revenue}</p>
          <div className="mt-2 space-y-1">
            {Object.keys(revenueByCurrency).length ? Object.entries(revenueByCurrency).map(([currency, cents]) => (
              <p key={currency} className="font-mono text-xl font-extrabold text-emerald-700">{money(cents, currency, lang, t.orders.free)}</p>
            )) : <p className="font-mono text-2xl font-extrabold text-ink">{money(0, 'TRY', lang, t.orders.free)}</p>}
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-extrabold text-ink">{t.seller.products}</h2>
        {products.length ? (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <li key={product.id} className="space-y-3">
                <ProductCard p={product} />
                <div className="card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
                  <span className="rounded-full bg-paper px-3 py-1 text-xs font-semibold text-ink">{t.seller.productStatus[product.status]}</span>
                  {product.status === 'draft' ? (
                    <Link href={`/market/${product.id}`} className="inline-flex min-h-11 items-center rounded-full bg-ink px-4 text-xs font-bold text-white">{t.seller.continueDraft}</Link>
                  ) : (
                    <SellerProductControls productId={product.id} status={product.status} />
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="card rounded-2xl p-6 text-sm text-steel">{t.seller.emptyProducts}</div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-extrabold text-ink">{t.seller.orders}</h2>
        {orders.length ? (
          <ul className="card divide-y divide-line rounded-2xl">
            {orders.map((order) => {
              const verified = order.status === 'paid' && order.payment_verified
              const free = order.status === 'fulfilled' && order.amount_cents === 0
              const label = verified ? t.orders.paid : free ? t.orders.free : t.orders.unverified
              return (
                <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <Link href={`/market/${order.product_id}`} className="break-words font-bold text-ink hover:underline">{order.products?.title}</Link>
                    <p className="mt-1 break-words text-xs text-steel">
                      @{order.profiles?.username} · <LocalTime value={order.created_at} mode="date" />
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-ink">{money(order.amount_cents, order.currency, lang, t.orders.free)}</p>
                    <p className="text-xs text-steel">{label}</p>
                  </div>
                </li>
              )
            })}
          </ul>
        ) : (
          <div className="card rounded-2xl p-6 text-sm text-steel">{t.seller.emptyOrders}</div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-extrabold text-ink">{t.seller.refunds}</h2>
        {refunds.length ? (
          <ul className="grid gap-4 md:grid-cols-2">
            {refunds.map((request) => (
              <li key={request.id} className="card min-w-0 rounded-2xl p-5">
                <p className="break-words font-bold text-ink">{request.products?.title}</p>
                <p className="mt-1 text-xs text-steel">@{request.profiles?.username} · <LocalTime value={request.created_at} mode="date" /></p>
                <p className="mt-3 whitespace-pre-wrap break-words text-sm text-steel">{request.reason}</p>
                {request.status === 'pending' ? (
                  <RefundRequestControls requestId={request.id} />
                ) : (
                  <div className="mt-3 rounded-xl bg-paper p-3 text-sm text-ink">
                    <p>{request.status === 'accepted' ? t.seller.refundAccepted : t.seller.refundDeclined}</p>
                    {request.seller_response && <p className="mt-2 whitespace-pre-wrap break-words text-steel">{request.seller_response}</p>}
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <div className="card rounded-2xl p-6 text-sm text-steel">{t.seller.emptyRefunds}</div>
        )}
      </section>
    </div>
  )
}
