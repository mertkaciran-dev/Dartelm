import Link from 'next/link'
import VerifiedBadge from '@/components/VerifiedBadge'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { PCOLS, money } from '@/lib/format'
import { getServerDict, getServerLang } from '@/lib/i18n-server'
import { fetchMediaByEntity } from '@/lib/media-data'
import { fetchSignedProductDeliverables } from '@/lib/product-delivery'
import { startProductCheckout } from '@/app/actions5'
import MediaCarousel from '@/components/MediaCarousel'
import ProductDeliveryManager from '@/components/ProductDeliveryManager'
import ProductWishlistButton from '@/components/ProductWishlistButton'
import ProductReviewForm from '@/components/ProductReviewForm'
import ProductRefundRequestForm from '@/components/ProductRefundRequestForm'
import SellerReviewReplyForm from '@/components/SellerReviewReplyForm'
import SellerProductControls from '@/components/SellerProductControls'
import { MessageIcon, ShoppingBagIcon } from '@/components/Icons'
import ShareButton from '@/components/ShareButton'
import { getPageMetadata } from '@/lib/seo'
import LocalTime from '@/components/LocalTime'
import AvatarFill from '@/components/AvatarFill'

function isEntitled(order) {
  return Boolean(order && (
    (order.status === 'paid' && order.payment_verified) ||
    (order.status === 'fulfilled' && order.amount_cents === 0)
  ))
}

function statusMessage(checkout, t) {
  if (checkout === 'disabled') return t.detail.paymentUnavailable
  if (checkout === 'error') return t.detail.checkoutError
  if (checkout === 'free') return t.detail.freeClaimed
  return ''
}

export async function generateMetadata({ params }) {
  const supabase = createClient()
  const { data: product, error } = await supabase
    .from('products')
    .select('title,description,status')
    .eq('id', params.id)
    .maybeSingle()
  if (error) console.error('Product metadata lookup failed:', error)
  const path = `/market/${encodeURIComponent(params.id)}`
  if (!product || product.status !== 'published') {
    return getPageMetadata('product', { path, robots: { index: false, follow: false } })
  }
  const title = product.title
  const description = product.description?.trim().slice(0, 180) || getServerDict().seo.product.description
  return getPageMetadata('product', { title, description, path, type: 'article' })
}

export default async function Product({ params, searchParams = {} }) {
  const supabase = createClient()
  const t = getServerDict().market
  const lang = getServerLang()
  const [{ data: { user }, error: authError }, productResult] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from('products')
      .select(`${PCOLS},profiles!seller_id(username,badge,avatar_path)`)
      .eq('id', params.id)
      .maybeSingle(),
  ])
  if (authError) console.error('Product detail auth check failed:', authError)
  if (productResult.error) console.error('Product detail lookup failed:', productResult.error)
  const product = productResult.data
  if (!product) notFound()

  const [
    mediaByProduct,
    reviewsResult,
    orderResult,
    wishlistResult,
  ] = await Promise.all([
    fetchMediaByEntity(supabase, 'product', [product.id]),
    supabase
      .from('product_reviews')
      .select('id,reviewer_username,rating,title,body,seller_response,seller_responded_at,created_at')
      .eq('product_id', product.id)
      .order('created_at', { ascending: false }),
    user
      ? supabase
        .from('orders')
        .select('id,status,payment_verified,amount_cents,currency,created_at')
        .eq('product_id', product.id)
        .eq('buyer_id', user.id)
        .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    user
      ? supabase
        .from('product_wishlists')
        .select('product_id')
        .eq('user_id', user.id)
        .eq('product_id', product.id)
        .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ])
  if (reviewsResult.error) console.error('Product reviews query failed:', reviewsResult.error)
  if (orderResult.error) console.error('Product order lookup failed:', orderResult.error)
  if (wishlistResult.error) console.error('Product wishlist lookup failed:', wishlistResult.error)

  const own = user?.id === product.seller_id
  const order = orderResult.data
  const entitled = isEntitled(order)
  const hasAccess = own || entitled
  const media = mediaByProduct[product.id] || []
  let deliveryFiles = []
  let deliveryLoadFailed = false
  if (hasAccess) {
    try {
      deliveryFiles = await fetchSignedProductDeliverables(supabase, product.id)
    } catch (deliveryError) {
      console.error('Authorized product delivery retrieval failed:', deliveryError)
      deliveryLoadFailed = true
    }
  }

  const { data: hasReviewed, error: reviewStatusError } = user && order && entitled
    ? await supabase.rpc('has_product_review', { p_product_id: product.id })
    : { data: false, error: null }
  if (reviewStatusError) console.error('Product review status lookup failed:', reviewStatusError)

  const { data: refundRequest, error: refundRequestError } = user && order && order.status === 'paid' && order.payment_verified
    ? await supabase
      .from('product_refund_requests')
      .select('id,status,seller_response')
      .eq('order_id', order.id)
      .maybeSingle()
    : { data: null, error: null }
  if (refundRequestError) console.error('Product refund status lookup failed:', refundRequestError)

  const message = statusMessage(searchParams.checkout, t) ||
    (searchParams.yayinda === '1' ? t.detail.published : '')
  const unverifiedLegacyOrder = order?.status === 'paid' && !order.payment_verified
  const reviewT = t.reviews
  const refundT = t.refunds
  const sellerCanRespond = own

  return (
    <article className="mx-auto max-w-5xl space-y-5">
      <Link href="/market" className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium text-steel hover:bg-paper">
        ← {t.detail.back}
      </Link>

      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <main className="card min-w-0 rounded-3xl p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="tag">{t.categories[product.category] || product.category}</span>
            <ShareButton path={`/market/${product.id}`} />
          </div>
          <h1 className="mt-4 break-words text-3xl font-extrabold tracking-tight text-ink">{product.title}</h1>
          {product.profiles?.username && (
            <Link href={`/u/${product.profiles.username}`} className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-ink hover:underline">
              <span className="relative overflow-hidden grid h-7 w-7 place-items-center rounded-full bg-ink text-[11px] font-bold text-heat">
                <AvatarFill path={product.profiles?.avatar_path} letter={product.profiles.username[0].toUpperCase()} />
              </span>
              <span>@{product.profiles.username}</span>
              <VerifiedBadge badge={product.profiles.badge} className="h-4 w-4" />
            </Link>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="rounded-full bg-paper px-3 py-1 text-xs font-semibold text-ink">{t.productTypes[product.product_type]}</span>
            <span className="rounded-full bg-paper px-3 py-1 text-xs font-semibold text-ink">{t.licenses[product.license] || product.license}</span>
          </div>
          <MediaCarousel images={media} className="mt-5 aspect-[16/9] max-h-[560px]" fit="contain" />

          <section className="mt-6 border-t border-line pt-6">
            <h2 className="text-sm font-bold uppercase tracking-wider text-steel">{t.detail.details}</h2>
            <p className="mt-3 whitespace-pre-wrap break-words text-base leading-relaxed text-ink/90 [overflow-wrap:anywhere]">{product.description}</p>
            {product.demo_url && (
              <a href={product.demo_url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-paper px-4 text-sm font-semibold text-ink">
                {t.detail.demo}
              </a>
            )}
            {product.technology_tags?.length > 0 && (
              <div className="mt-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-steel">{t.detail.technologies}</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {product.technology_tags.map((tag) => <li key={tag} className="rounded-full bg-paper px-3 py-1 text-xs font-medium text-ink">{tag}</li>)}
                </ul>
              </div>
            )}
            {product.version_notes && (
              <div className="mt-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-steel">{t.detail.versionNotes}</h3>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink/80">{product.version_notes}</p>
              </div>
            )}
          </section>

          {own && product.status === 'draft' && (
            <section className="mt-6 border-t border-line pt-6">
              <p className="mb-4 rounded-xl bg-amber-50 p-4 text-sm font-medium text-amber-900">{t.detail.draft}</p>
              <ProductDeliveryManager productId={product.id} productType={product.product_type} />
            </section>
          )}

          {hasAccess && (
            <section className="mt-6 border-t border-line pt-6">
              <h2 className="text-lg font-extrabold text-ink">{t.delivery.title}</h2>
              {deliveryLoadFailed ? (
                <p role="alert" className="mt-3 text-sm text-red-700">{t.delivery.publishFailed}</p>
              ) : deliveryFiles.length ? (
                <ul className="mt-3 space-y-2">
                  {deliveryFiles.map((file) => (
                    <li key={file.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-paper p-3">
                      <span className="min-w-0 flex-1 break-all text-sm font-medium text-ink">{file.file_name}</span>
                      <a href={file.url} target="_blank" rel="noopener noreferrer" className="btn-ghost min-h-11 rounded-full px-4 text-xs">
                        <ShoppingBagIcon className="h-4 w-4" />
                        {t.detail.download}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : product.product_type !== 'service_package' ? (
                <p className="mt-3 text-sm text-steel">{t.detail.noFiles}</p>
              ) : null}
            </section>
          )}
        </main>

        <aside className="card h-fit min-w-0 space-y-5 rounded-3xl p-5 sm:p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-steel">{t.newProduct.price}</p>
            <p className={`mt-1 break-words font-mono text-3xl font-extrabold ${product.price_cents === 0 ? 'text-emerald-600' : 'text-ink'}`}>
              {money(product.price_cents, product.currency, lang, t.detail.freePrice)}
            </p>
          </div>

          <p className="rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">{t.detail.testBanner}</p>
          {message && <p role="status" aria-live="polite" className="rounded-lg bg-paper px-3 py-2 text-sm text-ink">{message}</p>}
          {unverifiedLegacyOrder && <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{t.detail.legacyOrder}</p>}

          <div className="space-y-2.5">
            {own ? (
              <div className="rounded-lg border border-line bg-paper p-3 text-center text-xs font-semibold text-steel">
                {product.status === 'draft' ? t.detail.draft : t.detail.own}
              </div>
            ) : product.status !== 'published' ? (
              <p className="rounded-lg border border-line bg-paper p-3 text-center text-xs font-semibold text-steel">{t.detail.paused}</p>
            ) : entitled ? (
              <p className="rounded-lg bg-emerald-50 p-3 text-center text-xs font-semibold text-emerald-800">
                {order.status === 'fulfilled' ? t.orders.free : t.orders.paid}
              </p>
            ) : user ? (
              <form action={startProductCheckout.bind(null, product.id)}>
                <button className="btn min-h-11 w-full rounded-full py-2.5">
                  {product.price_cents === 0 ? t.detail.free : t.detail.buy}
                </button>
              </form>
            ) : (
              <Link href={`/login?next=${encodeURIComponent(`/market/${product.id}`)}`} className="btn inline-flex min-h-11 w-full items-center justify-center rounded-full py-2.5">
                {t.detail.signIn}
              </Link>
            )}

            {user && !own && product.status === 'published' && (
              <ProductWishlistButton productId={product.id} saved={Boolean(wishlistResult.data)} />
            )}
            {!user && !own && <p className="text-center text-xs text-steel">{t.detail.loginToWishlist}</p>}

            {!own && user && product.profiles?.username && (
              <Link href={`/messages/${product.profiles.username}`} className="btn-ghost min-h-11 w-full rounded-full">
                <MessageIcon className="h-4 w-4" />
                <span>{t.detail.contactSeller}</span>
              </Link>
            )}
            {own && product.status !== 'draft' && <SellerProductControls productId={product.id} status={product.status} />}
          </div>
        </aside>
      </div>

      {entitled && !hasReviewed && (
        <section className="card space-y-3 rounded-3xl p-5 sm:p-7">
          <h2 className="text-lg font-extrabold text-ink">{t.detail.reviewSection}</h2>
          {reviewStatusError ? (
            <p role="alert" className="text-sm text-red-700">{reviewT.failed}</p>
          ) : (
            <ProductReviewForm productId={product.id} />
          )}
        </section>
      )}

      {order && order.status === 'paid' && order.payment_verified && (
        refundRequest ? (
          <section className="card space-y-2 rounded-3xl p-5">
            <h2 className="text-lg font-extrabold text-ink">{refundT.request}</h2>
            <p role="status" className="text-sm text-steel">
              {refundRequest.status === 'pending'
                ? refundT.pending
                : refundRequest.status === 'accepted'
                  ? refundT.accepted
                  : refundT.declined}
            </p>
            {refundRequest.seller_response && <p className="rounded-xl bg-paper p-3 text-sm text-ink">{refundRequest.seller_response}</p>}
          </section>
        ) : (
          <section className="card space-y-3 rounded-3xl p-5 sm:p-7">
            <h2 className="text-lg font-extrabold text-ink">{refundT.request}</h2>
            <p className="text-xs text-amber-800">{t.seller.noRefundPayment}</p>
            <ProductRefundRequestForm orderId={order.id} />
          </section>
        )
      )}

      <section className="card space-y-4 rounded-3xl p-5 sm:p-7">
        <h2 className="text-lg font-extrabold text-ink">{t.detail.reviewSection}</h2>
        {reviewsResult.error ? (
          <p role="alert" className="text-sm text-red-700">{reviewT.failed}</p>
        ) : reviewsResult.data?.length ? (
          <ul className="space-y-3">
            {reviewsResult.data.map((review) => (
              <li key={review.id} className="rounded-2xl border border-line p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-words font-bold text-ink">{review.title || review.body.slice(0, 80)}</p>
                    <p className="mt-1 text-xs text-steel">@{review.reviewer_username} · <LocalTime value={review.created_at} mode="date" /></p>
                  </div>
                  <span className="shrink-0 rounded-full bg-heat/30 px-3 py-1 text-xs font-bold text-ink" aria-label={`${review.rating}/5`}>★ {review.rating}/5</span>
                </div>
                <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-steel">{review.body}</p>
                <span className="mt-3 inline-flex rounded-full bg-paper px-3 py-1 text-[11px] font-semibold text-ink">{reviewT.verified}</span>
                {review.seller_response ? (
                  <div className="mt-3 rounded-xl bg-paper p-3">
                    <h3 className="text-xs font-bold text-ink">{reviewT.sellerReply}</h3>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-steel">{review.seller_response}</p>
                  </div>
                ) : sellerCanRespond ? (
                  <SellerReviewReplyForm reviewId={review.id} productId={product.id} response="" />
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-steel">{t.detail.noReviews}</p>
        )}
      </section>
    </article>
  )
}
