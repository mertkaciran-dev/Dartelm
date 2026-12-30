import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { PCOLS } from '@/lib/format'
import IdeaCard from '@/components/IdeaCard'
import ProductCard from '@/components/ProductCard'
import { SearchIcon } from '@/components/Icons'
import VerifiedBadge from '@/components/VerifiedBadge'
import { getServerDict } from '@/lib/i18n-server'
import { getPageMetadata } from '@/lib/seo'
import AvatarFill from '@/components/AvatarFill'

export const dynamic = 'force-dynamic'

export function generateMetadata() {
  return getPageMetadata('search', { path: '/search', robots: { index: false, follow: false } })
}

export default async function Search({ searchParams }) {
  const t = getServerDict().searchPage
  const q = (searchParams.q || '').replace(/[,()%*]/g, ' ').trim()
  let r = { ideas: [], posts: [], products: [], people: [] }
  if (q) {
    const s = createClient(), like = `%${q}%`
    const [a, b, c, d] = await Promise.all([
      s.from('ideas').select('*, profiles!author_id(username,badge,avatar_path)').or(`title.ilike.${like},description.ilike.${like}`).limit(8),
      s.from('posts').select('id,title,topic').ilike('title', like).limit(8),
      s.from('products').select(`${PCOLS}, profiles!seller_id(username,badge,avatar_path)`).eq('status', 'published').or(`title.ilike.${like},description.ilike.${like}`).limit(6),
      s.from('profiles').select('username,display_name,badge,avatar_path').or(`username.ilike.${like},display_name.ilike.${like}`).limit(8)
    ])
    r = { ideas: a.data || [], posts: b.data || [], products: c.data || [], people: d.data || [] }
  }
  const empty = q && !r.ideas.length && !r.posts.length && !r.products.length && !r.people.length

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="flex items-center gap-2.5 text-3xl font-extrabold tracking-tight text-ink">
        <SearchIcon className="h-7 w-7 text-heat-dark" />
        <span>{t.title}</span>
      </h1>
      <p className="mt-1 text-sm text-steel">{t.subtitle}</p>

      <form className="mt-5 flex gap-2">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-steel" />
          <input name="q" type="search" inputMode="search" autoComplete="off" defaultValue={q} autoFocus placeholder={t.placeholder} className="input min-w-0 pl-10" />
        </div>
        <button className="btn px-5">{t.submit}</button>
      </form>

      {!q && (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-steel">
          <span>{t.popular}</span>
          {t.quick.map((term) => (
            <Link key={term} href={`/search?q=${encodeURIComponent(term)}`} className="pill">{term}</Link>
          ))}
        </div>
      )}

      {empty && (
        <div className="card mt-8 p-10 text-center">
          <p className="font-bold text-ink">{t.emptyTitle.replace('{query}', q)}</p>
          <p className="mt-1 text-sm text-steel">{t.emptyBody}</p>
        </div>
      )}

      {r.people.length > 0 && (
        <section className="mt-8">
          <h2 className="text-sm font-bold uppercase tracking-wider text-steel">{t.sections.makers} ({r.people.length})</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {r.people.map((u) => (
              <Link key={u.username} href={`/u/${u.username}`} className="card-hover inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold">
                <span className="relative overflow-hidden grid h-6 w-6 place-items-center rounded-full bg-ink text-[11px] font-bold text-heat">
                  <AvatarFill path={u?.avatar_path} letter={u.username[0].toUpperCase()} />
                </span>
                <span>@{u.username}</span>
                <VerifiedBadge badge={u.badge} className="h-4 w-4" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {r.ideas.length > 0 && (
        <section className="mt-8">
          <h2 className="text-sm font-bold uppercase tracking-wider text-steel">{t.sections.ideas} ({r.ideas.length})</h2>
          <div className="mt-3 grid gap-4 md:grid-cols-2">{r.ideas.map((i) => <IdeaCard key={i.id} idea={i} />)}</div>
        </section>
      )}

      {r.products.length > 0 && (
        <section className="mt-8">
          <h2 className="text-sm font-bold uppercase tracking-wider text-steel">{t.sections.products} ({r.products.length})</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 md:grid-cols-3">{r.products.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        </section>
      )}

      {r.posts.length > 0 && (
        <section className="mt-8">
          <h2 className="text-sm font-bold uppercase tracking-wider text-steel">{t.sections.community} ({r.posts.length})</h2>
          <ul className="card mt-3 divide-y divide-line">
            {r.posts.map((p) => (
              <li key={p.id}>
                <Link href={`/community/${p.id}`} className="block p-4 font-semibold text-ink hover:bg-paper/60 hover:underline">
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
