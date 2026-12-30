import Link from 'next/link'
import { redirect } from 'next/navigation'
import PageBanner from '@/components/PageBanner'
import MediaCarousel from '@/components/MediaCarousel'
import { CompassIcon, HeartIcon, LightbulbIcon } from '@/components/Icons'
import { createClient } from '@/lib/supabase/server'
import { fetchMediaByEntity } from '@/lib/media-data'
import { getServerDict, getServerLang } from '@/lib/i18n-server'
import { getPageMetadata } from '@/lib/seo'
import LocalTime from '@/components/LocalTime'

export function generateMetadata() {
  return getPageMetadata('following', { path: '/following', robots: { index: false, follow: false } })
}

const PAGE_SIZE = 25

function validCursor(value, id) {
  if (typeof value !== 'string' || value.length > 40 || typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : { createdAt: date.toISOString(), id: id.toLowerCase() }
}

function FeedItem({ item, t, lang }) {
  const creator = item.profiles?.display_name || `@${item.profiles?.username || ''}`
  return item.kind === 'idea' ? (
    <article className="card min-w-0 rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-steel">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1 font-semibold text-ink">
          <LightbulbIcon className="h-3.5 w-3.5 text-heat-dark" />{t.idea}
        </span>
        <LocalTime value={item.created_at} mode="datetime" />
      </div>
      <h2 className="mt-4 break-words text-xl font-extrabold text-ink [overflow-wrap:anywhere]">
        <Link href={`/ideas/${item.id}`} className="hover:underline">{item.title}</Link>
      </h2>
      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-steel [overflow-wrap:anywhere]">{item.description}</p>
      <MediaCarousel images={item.media || []} className="mt-4 aspect-[16/9]" />
      <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
        <Link href={`/u/${item.profiles?.username}`} className="min-h-11 inline-flex items-center text-sm font-semibold text-ink hover:underline">
          {creator}
        </Link>
        {item.like_count > 0 && <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-ink"><HeartIcon filled className="h-3.5 w-3.5 text-heat-dark" />{item.like_count}</span>}
      </div>
    </article>
  ) : (
    <article className="card min-w-0 overflow-hidden rounded-3xl">
      {item.video_url ? (
        <video src={item.video_url} controls playsInline preload="metadata" className="max-h-[70vh] w-full bg-black object-contain" />
      ) : (
        <MediaCarousel images={item.media || []} className="aspect-[9/12] max-h-[70vh]" fit="contain" />
      )}
      <div className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-steel">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1 font-semibold text-ink">
            <CompassIcon className="h-3.5 w-3.5 text-heat-dark" />{t.video}
          </span>
          <LocalTime value={item.created_at} mode="datetime" />
        </div>
        {item.caption && <p className="mt-3 whitespace-pre-wrap break-words text-sm text-ink [overflow-wrap:anywhere]">{item.caption}</p>}
        <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
          <Link href={`/u/${item.profiles?.username}`} className="min-h-11 inline-flex items-center text-sm font-semibold text-ink hover:underline">
            {creator}
          </Link>
          {item.like_count > 0 && <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-ink"><HeartIcon filled className="h-3.5 w-3.5 text-heat-dark" />{item.like_count}</span>}
        </div>
      </div>
    </article>
  )
}

export default async function FollowingFeed({ searchParams = {} }) {
  const supabase = createClient()
  const dict = getServerDict().platform.social
  const lang = getServerLang()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError) console.error('Following feed auth check failed:', authError)
  if (!user) redirect('/login')

  const cursor = validCursor(searchParams.before, searchParams.beforeId)
  const { data: follows, error: followsError } = await supabase
    .from('follows')
    .select('following_id')
    .eq('follower_id', user.id)
    .order('created_at', { ascending: false })
    .limit(1000)
  if (followsError) console.error('Following list query failed:', followsError)
  const followedIds = [...new Set((follows || []).map((follow) => follow.following_id))]

  let ideasResult = { data: [], error: null }
  let videosResult = { data: [], error: null }
  if (!followsError && followedIds.length) {
    let ideasQuery = supabase
      .from('ideas')
      .select('id,title,description,created_at,like_count,profiles!author_id(username,display_name,badge,avatar_path)')
      .in('author_id', followedIds)
      .neq('status', 'published')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(PAGE_SIZE + 1)
    let videosQuery = supabase
      .from('videos')
      .select('id,video_url,caption,created_at,like_count,profiles!author_id(username,display_name,badge,avatar_path)')
      .in('author_id', followedIds)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(PAGE_SIZE + 1)
    if (cursor) {
      const afterCursor = `created_at.lt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},id.lt.${cursor.id})`
      ideasQuery = ideasQuery.or(afterCursor)
      videosQuery = videosQuery.or(afterCursor)
    }
    ;[ideasResult, videosResult] = await Promise.all([ideasQuery, videosQuery])
    if (ideasResult.error) console.error('Following feed idea query failed:', ideasResult.error)
    if (videosResult.error) console.error('Following feed video query failed:', videosResult.error)
  }

  const feedItems = [
    ...(ideasResult.data || []).map((item) => ({ ...item, kind: 'idea' })),
    ...(videosResult.data || []).map((item) => ({ ...item, kind: 'video' })),
  ].sort((a, b) =>
    Date.parse(b.created_at) - Date.parse(a.created_at) ||
    b.id.localeCompare(a.id) ||
    a.kind.localeCompare(b.kind)
  )
  const hasNext = feedItems.length > PAGE_SIZE
  const visibleItems = feedItems.slice(0, PAGE_SIZE)
  const [ideaMedia, videoMedia] = await Promise.all([
    fetchMediaByEntity(supabase, 'idea', visibleItems.filter((item) => item.kind === 'idea').map((item) => item.id)),
    fetchMediaByEntity(supabase, 'video', visibleItems.filter((item) => item.kind === 'video').map((item) => item.id)),
  ])
  const items = visibleItems.map((item) => ({
    ...item,
    media: item.kind === 'idea' ? ideaMedia[item.id] || [] : videoMedia[item.id] || [],
  }))
  const nextItem = hasNext ? items[items.length - 1] : null
  const nextCursor = nextItem
  const feedError = Boolean(followsError || ideasResult.error || videosResult.error)

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageBanner title={dict.feedTitle} subtitle={dict.feedSubtitle} icon={CompassIcon} />
      {feedError && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{dict.feedError}</p>}
      {!feedError && items.length === 0 ? (
        <section className="card rounded-3xl p-8 text-center sm:p-12">
          <h2 className="text-xl font-extrabold text-ink">{dict.feedEmptyTitle}</h2>
          <p className="mt-2 text-sm text-steel">{dict.feedEmptyBody}</p>
          <Link href="/creators" className="btn mt-5 min-h-11 rounded-full px-5">{dict.exploreCreators}</Link>
        </section>
      ) : (
        <>
          <div className="space-y-4">
            {items.map((item) => <FeedItem key={`${item.kind}-${item.id}`} item={item} t={dict} lang={lang} />)}
          </div>
          {nextCursor && (
            <Link
              href={`/following?before=${encodeURIComponent(nextCursor.created_at)}&beforeId=${encodeURIComponent(nextCursor.id)}`}
              className="btn-ghost inline-flex min-h-11 w-full items-center justify-center rounded-full"
            >
              {dict.loadMore}
            </Link>
          )}
        </>
      )}
    </div>
  )
}
