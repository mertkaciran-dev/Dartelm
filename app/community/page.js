import Link from 'next/link'
import VerifiedBadge from '@/components/VerifiedBadge'
import { createClient } from '@/lib/supabase/server'
import { TOPICS } from '@/lib/categories'
import PageBanner from '@/components/PageBanner'
import { CommentIcon, UsersIcon } from '@/components/Icons'
import CommunityComposer from '@/components/CommunityComposer'
import MediaCarousel from '@/components/MediaCarousel'
import { fetchMediaByEntity } from '@/lib/media-data'
import { getServerDict, getServerLang } from '@/lib/i18n-server'
import { getPageMetadata } from '@/lib/seo'
import LocalTime from '@/components/LocalTime'
import AvatarFill from '@/components/AvatarFill'

export const dynamic = 'force-dynamic'

export function generateMetadata() {
  return getPageMetadata('community', { path: '/community' })
}

export default async function Community({ searchParams }) {
  const { konu = '' } = searchParams
  const dict = getServerDict()
  const t = dict.publicCommunity
  const discoverLabel = dict.community.discover.title
  const lang = getServerLang()
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  let q = supabase.from('posts').select('*, profiles!author_id(username,badge,avatar_path), post_replies(count)').order('created_at', { ascending: false }).limit(50)
  if (konu) q = q.eq('topic', konu)
  const { data: posts = [] } = await q
  const postMedia = await fetchMediaByEntity(supabase, 'post', posts.map((post) => post.id))
  const postsWithMedia = posts.map((post) => ({ ...post, media: postMedia[post.id] || [] }))

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageBanner
        title={t.feed.title}
        subtitle={t.feed.subtitle}
        icon={UsersIcon}
        action={<Link href="/communities" className="btn inline-flex min-h-11 items-center rounded-full px-4">{discoverLabel}</Link>}
      >
        <div className="flex flex-nowrap gap-2 overflow-x-auto overscroll-x-contain pb-2 [scrollbar-width:none]">
          <Link href="/community" className={!konu ? 'pill-active' : 'pill'}>{t.feed.all}</Link>
          {TOPICS.map((t) => (
            <Link key={t.value} href={`/community?konu=${t.value}`} className={konu === t.value ? 'pill-active' : 'pill'}>
              {dict.publicCommunity.topics[t.value] || t.label}
            </Link>
          ))}
        </div>
      </PageBanner>

      {user ? (
        <CommunityComposer topic={konu} topics={TOPICS} />
      ) : (
        <div className="card flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-paper/60 p-5 text-sm">
          <span className="text-steel">{t.feed.loginPrompt}</span>
          <Link href="/login" className="btn rounded-full px-4 py-1.5 text-xs">{t.feed.signIn}</Link>
        </div>
      )}

      <div className="space-y-3">
        {posts.length === 0 && (
          <div className="card rounded-3xl p-10 text-center">
            <UsersIcon className="mx-auto h-10 w-10 text-steel/50" />
            <p className="mt-3 font-semibold text-ink">{t.feed.emptyTitle}</p>
            <p className="mt-1 text-sm text-steel">{t.feed.emptyBody}</p>
          </div>
        )}
        {postsWithMedia.map((p) => (
          <article key={p.id} className="card-hover rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-steel">
              <div className="flex items-center gap-2">
                <span className="tag">{t.topics[p.topic] || p.topic}</span>
                <Link href={`/u/${p.profiles.username}`} className="inline-flex items-center gap-1.5 font-semibold text-ink hover:underline">
                  <span className="relative overflow-hidden grid h-5 w-5 place-items-center rounded-full bg-ink text-[10px] font-bold text-heat">
                    <AvatarFill path={p.profiles?.avatar_path} letter={p.profiles.username[0].toUpperCase()} />
                  </span>
                  @{p.profiles.username}
                  <VerifiedBadge badge={p.profiles.badge} className="h-3.5 w-3.5" />
                </Link>
                <span>· <LocalTime value={p.created_at} mode="date" /></span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-paper px-2.5 py-0.5 font-mono font-semibold text-ink">
                <CommentIcon className="h-3.5 w-3.5 text-steel" />
                {p.post_replies[0]?.count ?? 0}
              </span>
            </div>
            <h2 className="mt-3 text-lg font-extrabold tracking-tight text-ink">
              <Link href={`/community/${p.id}`} className="hover:underline decoration-heat decoration-2 underline-offset-4">
                {p.title}
              </Link>
            </h2>
            <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-steel">{p.body}</p>
            <MediaCarousel images={p.media} className="mt-4 aspect-[16/9]" />
          </article>
        ))}
      </div>
    </div>
  )
}
