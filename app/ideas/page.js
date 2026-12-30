import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { CATEGORIES } from '@/lib/categories'
import IdeaCard from '@/components/IdeaCard'
import PageBanner from '@/components/PageBanner'
import { LightbulbIcon, PlusIcon, SearchIcon } from '@/components/Icons'
import { fetchMediaByEntity } from '@/lib/media-data'
import { getServerDict } from '@/lib/i18n-server'
import { getPageMetadata } from '@/lib/seo'

export const dynamic = 'force-dynamic'

export function generateMetadata() {
  return getPageMetadata('ideas', { path: '/ideas' })
}

export default async function Fikirler({ searchParams }) {
  const t = getServerDict().ideas
  const listT = t.list
  const sp = searchParams || {}
  const q = sp.q || ''
  const category = sp.category || sp.kategori || ''
  const status = sp.status || sp.durum || ''
  const sort = ['popular', 'populer'].includes(sp.sort || sp.sirala) ? 'popular' : 'new'
  const supabase = createClient()
  let query = supabase.from('ideas').select('*, profiles!author_id(username,badge,avatar_path)').limit(60)

  if (category) query = query.eq('category', category)
  if (status) query = query.eq('status', status)
  const term = q.replace(/[,()%*]/g, ' ').trim()
  if (term) query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%`)
  query = sort === 'popular'
    ? query.order('like_count', { ascending: false })
    : query.order('created_at', { ascending: false })

  const { data: ideasData, error } = await query
  if (error) throw new Error(error.message)
  const ideaRows = ideasData ?? []
  const ideaMedia = await fetchMediaByEntity(supabase, 'idea', ideaRows.map((idea) => idea.id))
  const ideas = ideaRows.map((idea) => ({ ...idea, media: ideaMedia[idea.id] || [] }))

  const buildUrl = (overrides) => {
    const p = new URLSearchParams()
    const next = { q, category, status, sort, ...overrides }
    Object.entries(next).forEach(([k, v]) => { if (v && !(k === 'sort' && v === 'new')) p.set(k, v) })
    const s = p.toString()
    return s ? `/ideas?${s}` : '/ideas'
  }

  return (
    <div className="space-y-6">
      <PageBanner
        title={listT.title}
        subtitle={listT.subtitle}
        icon={LightbulbIcon}
        action={
          <Link href="/ideas/new" className="btn-heat rounded-full px-5 py-2.5">
            <PlusIcon className="h-4 w-4" />
            <span>{listT.newIdea}</span>
          </Link>
        }
      >
        <form className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <input type="hidden" name="category" value={category} />
          <input type="hidden" name="status" value={status} />
          <div className="relative min-w-0 flex-1 sm:min-w-[200px]">
            <SearchIcon className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-steel" />
            <input name="q" type="search" inputMode="search" enterKeyHint="search" autoComplete="off" defaultValue={q} placeholder={listT.search} className="input min-w-0 rounded-full pl-10" />
          </div>
          <select name="sort" defaultValue={sort} className="input w-full max-w-none rounded-full sm:w-auto sm:max-w-[11rem]">
            <option value="new">{listT.newest}</option>
            <option value="popular">{listT.popular}</option>
          </select>
          <button className="btn w-full rounded-full px-5 sm:w-auto">{listT.filter}</button>
          {(q || category || status || sort !== 'new') && (
            <Link href="/ideas" className="btn-ghost rounded-full">{listT.clear}</Link>
          )}
        </form>

        <div className="mt-3 flex flex-nowrap items-center gap-2 overflow-x-auto overscroll-x-contain pb-2 [scrollbar-width:none]">
          <Link href={buildUrl({ category: '' })} className={!category ? 'pill-active' : 'pill'}>{listT.all}</Link>
          {CATEGORIES.map((c) => (
            <Link key={c.value} href={buildUrl({ category: c.value })} className={category === c.value ? 'pill-active' : 'pill'}>
              {t.categories[c.value] || c.label}
            </Link>
          ))}
          <span className="mx-1 hidden h-4 w-px bg-ink/15 sm:inline-block" />
          {[
            ['', listT.allStatuses],
            ['open', t.statuses.open],
            ['building', t.statuses.building],
          ].map(([val, lbl]) => (
            <Link key={val} href={buildUrl({ status: val })} className={status === val ? 'pill-active' : 'pill'}>
              {lbl}
            </Link>
          ))}
        </div>
      </PageBanner>

      {ideas.length === 0 ? (
        <div className="card rounded-3xl p-12 text-center">
          <LightbulbIcon className="mx-auto h-10 w-10 text-steel/50" />
          <h2 className="mt-3 text-lg font-bold text-ink">{listT.emptyTitle}</h2>
          <p className="mt-1 text-sm text-steel">{listT.emptyBody}</p>
          <Link href="/ideas/new" className="btn mt-5 rounded-full">{listT.emptyAction}</Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {ideas.map((i) => <IdeaCard key={i.id} idea={i} />)}
        </div>
      )}
    </div>
  )
}
