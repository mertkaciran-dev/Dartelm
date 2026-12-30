import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import PageBanner from '@/components/PageBanner'
import { getServerDict } from '@/lib/i18n-server'
import { getPageMetadata } from '@/lib/seo'

const PAGE_SIZE = 24
const COMMUNITY_COLUMNS = 'id,name,slug,description,avatar_url,cover_url,category,visibility,created_at'

export function generateMetadata() {
  return getPageMetadata('communities', { path: '/communities' })
}

function safeSearch(value) {
  return String(value || '')
    .replace(/[^\p{L}\p{N}\s_-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
}

function pageHref(query, page) {
  const params = new URLSearchParams()
  if (query) params.set('q', query)
  params.set('page', String(page))
  return `/communities?${params.toString()}`
}

export default async function CommunitiesPage({ searchParams = {} }) {
  const t = getServerDict().community.discover
  const query = safeSearch(searchParams.q)
  const requestedPage = Number.parseInt(searchParams.page, 10)
  const page = Number.isInteger(requestedPage) && requestedPage > 0
    ? Math.min(requestedPage, 1000)
    : 1
  const supabase = createClient()
  let request = supabase
    .from('communities')
    .select(COMMUNITY_COLUMNS)
    .in('visibility', ['public', 'approval'])
    .order('created_at', { ascending: false })
    .range((page - 1) * PAGE_SIZE, (page - 1) * PAGE_SIZE + PAGE_SIZE)

  if (query) {
    request = request.or(`name.ilike.%${query}%,category.ilike.%${query}%`)
  }
  const { data: rows, error } = await request
  if (error) console.error('Community discovery query failed:', error)
  const communities = (rows || []).slice(0, PAGE_SIZE)
  const hasNext = (rows || []).length > PAGE_SIZE
  const emptyLabel = query ? t.noResults : t.emptyTitle

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageBanner title={t.title} subtitle={t.subtitle}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <form action="/communities" className="flex min-w-0 flex-1 gap-2">
            <label htmlFor="community-search" className="sr-only">{t.searchLabel}</label>
            <input id="community-search" name="q" type="search" inputMode="search" maxLength={80} defaultValue={query} placeholder={t.searchPlaceholder} className="input min-w-0 flex-1" />
            <button className="btn min-h-11 shrink-0 rounded-full px-4">{t.searchButton}</button>
          </form>
          <Link href="/communities/new" className="btn min-h-11 shrink-0 justify-center rounded-full px-5">{t.create}</Link>
        </div>
      </PageBanner>

      {error ? (
        <p role="alert" className="card p-6 text-sm text-red-700">{t.loadFailed}</p>
      ) : communities.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {communities.map((community) => (
            <li key={community.id}>
              <article className="card-hover h-full overflow-hidden rounded-2xl">
                <Link href={`/t/${community.slug}`} className="block h-full">
                  {community.cover_url ? (
                    <img src={community.cover_url} alt="" className="aspect-[16/7] w-full object-cover" />
                  ) : (
                    <div aria-hidden="true" className="aspect-[16/7] bg-gradient-to-br from-ink via-[#25324C] to-[#3E3154]" />
                  )}
                  <div className="p-5">
                    <div className="flex items-start gap-3">
                      {community.avatar_url ? (
                        <img src={community.avatar_url} alt="" className="h-12 w-12 shrink-0 rounded-2xl object-cover" />
                      ) : (
                        <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-heat font-extrabold text-ink">
                          {community.name[0]?.toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <h2 className="break-words text-lg font-extrabold text-ink">{community.name}</h2>
                        <p className="mt-1 truncate text-xs text-steel">{community.category}</p>
                      </div>
                    </div>
                    <p className="mt-4 line-clamp-3 break-words text-sm leading-relaxed text-steel">{community.description}</p>
                    <span className="mt-4 inline-flex rounded-full bg-paper px-3 py-1 text-[11px] font-semibold text-ink">
                      {community.visibility === 'approval' ? t.approval : t.public}
                    </span>
                  </div>
                </Link>
              </article>
            </li>
          ))}
        </ul>
      ) : (
        <div className="card rounded-3xl p-10 text-center">
          <h2 className="font-bold text-ink">{emptyLabel}</h2>
          {!query && <p className="mt-2 text-sm text-steel">{t.emptyBody}</p>}
        </div>
      )}

      {(page > 1 || hasNext) && (
        <nav className="flex items-center justify-between gap-3" aria-label={t.title}>
          {page > 1 ? (
            <Link href={pageHref(query, page - 1)} className="min-h-11 rounded-full border border-line px-4 py-3 text-sm font-semibold text-ink">{t.previous}</Link>
          ) : <span />}
          <span className="text-sm text-steel">{t.page.replace('{page}', String(page))}</span>
          {hasNext ? (
            <Link href={pageHref(query, page + 1)} className="min-h-11 rounded-full border border-line px-4 py-3 text-sm font-semibold text-ink">{t.next}</Link>
          ) : <span />}
        </nav>
      )}
    </div>
  )
}
