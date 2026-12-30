import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { PRODUCT_CATS } from '@/lib/categories'
import { PCOLS } from '@/lib/format'
import ProductCard from '@/components/ProductCard'
import PageBanner from '@/components/PageBanner'
import { PlusIcon, SearchIcon, StoreIcon } from '@/components/Icons'
import { fetchMediaByEntity } from '@/lib/media-data'
import { getServerDict } from '@/lib/i18n-server'
import { getPageMetadata } from '@/lib/seo'

export const dynamic = 'force-dynamic'

export function generateMetadata() {
  return getPageMetadata('market', { path: '/market' })
}

export default async function Market({ searchParams }) {
  const { q = '', kategori = '', sirala = 'yeni', ucretsiz = '' } = searchParams
  const dict = getServerDict()
  const marketText = dict.market
  const t = dict.marketBrowse
  const supabase = createClient()
  let query = supabase.from('products').select(`${PCOLS}, profiles!seller_id(username,badge,avatar_path)`).eq('status', 'published').limit(60)
  if (kategori) query = query.eq('category', kategori)
  if (ucretsiz === '1') query = query.eq('price_cents', 0)
  const term = q.replace(/[,()%*]/g, ' ').trim()
  if (term) query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%`)
  query = sirala === 'ucuz'
    ? query.order('price_cents')
    : sirala === 'pahali'
    ? query.order('price_cents', { ascending: false })
    : query.order('created_at', { ascending: false })

  const { data: productRows = [] } = await query
  const productMedia = await fetchMediaByEntity(supabase, 'product', productRows.map((product) => product.id))
  const products = productRows.map((product) => ({ ...product, media: productMedia[product.id] || [] }))

  const buildUrl = (overrides) => {
    const p = new URLSearchParams()
    const next = { q, kategori, sirala, ucretsiz, ...overrides }
    Object.entries(next).forEach(([k, v]) => { if (v && !(k === 'sirala' && v === 'yeni')) p.set(k, v) })
    const s = p.toString()
    return s ? `/market?${s}` : '/market'
  }

  return (
    <div className="space-y-6">
      <PageBanner
        title={t.title}
        subtitle={t.subtitle}
        icon={StoreIcon}
        action={
          <Link href="/market/new" className="btn-heat rounded-full px-5 py-2.5">
            <PlusIcon className="h-4 w-4" />
            <span>{t.sell}</span>
          </Link>
        }
      >
        <form className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <input type="hidden" name="kategori" value={kategori} />
          <input type="hidden" name="ucretsiz" value={ucretsiz} />
          <div className="relative min-w-0 flex-1 sm:min-w-[200px]">
            <SearchIcon className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-steel" />
            <input name="q" type="search" inputMode="search" enterKeyHint="search" autoComplete="off" defaultValue={q} placeholder={t.search} className="input min-w-0 rounded-full pl-10" />
          </div>
          <select name="sirala" defaultValue={sirala} className="input w-full max-w-none rounded-full sm:w-auto sm:max-w-[11rem]">
            <option value="yeni">{t.newest}</option>
            <option value="ucuz">{t.priceAsc}</option>
            <option value="pahali">{t.priceDesc}</option>
          </select>
          <button className="btn w-full rounded-full px-5 sm:w-auto">{t.apply}</button>
          {(q || kategori || ucretsiz || sirala !== 'yeni') && (
            <Link href="/market" className="btn-ghost rounded-full">{t.clear}</Link>
          )}
        </form>

        <div className="mt-3 flex flex-nowrap items-center gap-2 overflow-x-auto overscroll-x-contain pb-2 [scrollbar-width:none]">
          <Link href={buildUrl({ kategori: '' })} className={!kategori ? 'pill-active' : 'pill'}>{t.all}</Link>
          {PRODUCT_CATS.map((c) => (
            <Link key={c.value} href={buildUrl({ kategori: c.value })} className={kategori === c.value ? 'pill-active' : 'pill'}>
              {marketText.categories[c.value] || c.label}
            </Link>
          ))}
          <span className="mx-1 hidden h-4 w-px bg-ink/15 sm:inline-block" />
          <Link
            href={buildUrl({ ucretsiz: ucretsiz === '1' ? '' : '1' })}
            className={ucretsiz === '1' ? 'pill-active' : 'pill'}
          >
            {t.freeOnly}
          </Link>
        </div>
        <nav className="flex flex-wrap gap-2 border-t border-line/60 pt-3" aria-label={marketText.seller.title}>
          <Link href="/market/seller" className="inline-flex min-h-11 items-center rounded-full px-3 text-xs font-semibold text-ink hover:bg-white/70">{marketText.seller.title}</Link>
          <Link href="/market/wishlist" className="inline-flex min-h-11 items-center rounded-full px-3 text-xs font-semibold text-ink hover:bg-white/70">{marketText.wishlist.title}</Link>
        </nav>
      </PageBanner>

      <p role="note" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{marketText.detail.testBanner}</p>

      {products.length === 0 ? (
        <div className="card rounded-3xl p-12 text-center">
          <StoreIcon className="mx-auto h-10 w-10 text-steel/50" />
          <h2 className="mt-3 text-lg font-bold text-ink">{t.emptyTitle}</h2>
          <p className="mt-1 text-sm text-steel">{t.emptyBody}</p>
          <Link href="/market/new" className="btn mt-5 rounded-full">{t.emptyAction}</Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => <ProductCard key={p.id} p={p} />)}
        </div>
      )}
    </div>
  )
}
