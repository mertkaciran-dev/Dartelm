import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getServerDict } from '@/lib/i18n-server'
import { PCOLS } from '@/lib/format'
import ProductCard from '@/components/ProductCard'
import ProductWishlistButton from '@/components/ProductWishlistButton'
import { getPageMetadata } from '@/lib/seo'

export function generateMetadata() {
  return getPageMetadata('wishlist', { path: '/market/wishlist', robots: { index: false, follow: false } })
}

export default async function ProductWishlistPage() {
  const supabase = createClient()
  const t = getServerDict().market
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError) console.error('Product wishlist auth check failed:', authError)
  if (!user) redirect(`/login?next=${encodeURIComponent('/market/wishlist')}`)

  const { data: wishlist, error } = await supabase
    .from('product_wishlists')
    .select(`created_at,products!product_wishlists_product_id_fkey!inner(${PCOLS},profiles!seller_id(username,badge,avatar_path))`)
    .eq('user_id', user.id)
    .eq('products.status', 'published')
    .order('created_at', { ascending: false })
    .limit(100)
  if (error) console.error('Product wishlist query failed:', error)
  const products = (wishlist || []).map((entry) => entry.products).filter(Boolean)

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink">{t.wishlist.title}</h1>
        <Link href="/market" className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-ink hover:bg-paper">{t.wishlist.browse}</Link>
      </header>
      {error ? (
        <p role="alert" className="card rounded-2xl p-5 text-sm text-red-700">{t.wishlist.failed}</p>
      ) : products.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <li key={product.id} className="space-y-3">
              <ProductCard p={product} />
              <ProductWishlistButton productId={product.id} saved />
            </li>
          ))}
        </ul>
      ) : (
        <div className="card rounded-2xl p-8 text-center">
          <p className="text-sm text-steel">{t.wishlist.empty}</p>
          <Link href="/market" className="btn mt-4 inline-flex min-h-11 items-center rounded-full px-5">{t.wishlist.browse}</Link>
        </div>
      )}
    </div>
  )
}
