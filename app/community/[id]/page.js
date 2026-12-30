import Link from 'next/link'
import VerifiedBadge from '@/components/VerifiedBadge'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { addReply, deletePost } from '@/app/actions2'
import ShareButton from '@/components/ShareButton'
import MediaCarousel from '@/components/MediaCarousel'
import { fetchMediaByEntity } from '@/lib/media-data'
import { getServerDict, getServerLang } from '@/lib/i18n-server'
import { getPageMetadata } from '@/lib/seo'
import LocalTime from '@/components/LocalTime'
import AvatarFill from '@/components/AvatarFill'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }) {
  const supabase = createClient()
  const { data: post, error } = await supabase
    .from('posts')
    .select('title,body')
    .eq('id', params.id)
    .maybeSingle()
  if (error) console.error('Community post metadata lookup failed:', error)
  const path = `/community/${encodeURIComponent(params.id)}`
  if (!post) return getPageMetadata('communityPost', { path, robots: { index: false, follow: false } })
  return getPageMetadata('communityPost', {
    title: post.title,
    description: post.body?.trim().slice(0, 180) || undefined,
    path,
    type: 'article',
  })
}

export default async function PostPage({ params, searchParams }) {
  const rateLimited = searchParams?.hata === 'hiz'
  const dict = getServerDict()
  const t = dict.publicCommunity.post
  const lang = getServerLang()
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: post } = await supabase.from('posts').select('*, profiles!author_id(username,badge,avatar_path)').eq('id', params.id).single()
  if (!post) notFound()
  const [repliesResult, postMedia] = await Promise.all([
    supabase.from('post_replies').select('*, profiles!author_id(username,badge,avatar_path)').eq('post_id', post.id).order('created_at'),
    fetchMediaByEntity(supabase, 'post', [post.id]),
  ])
  const replies = repliesResult.data || []
  const media = postMedia[post.id] || []

  return (
    <article className="mx-auto max-w-3xl">
      <Link href="/community" className="text-sm font-medium text-steel hover:text-ink">← {t.back}</Link>

      <div className="card mt-4 p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-steel">
          <div className="flex flex-wrap items-center gap-2">
            <span className="tag">{dict.publicCommunity.topics[post.topic] || post.topic}</span>
            <span>· <LocalTime value={post.created_at} mode="date" /></span>
          </div>
          <ShareButton path={`/community/${post.id}`} label={dict.ui.share.share} />
        </div>

        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-ink">{post.title}</h1>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Link href={`/u/${post.profiles.username}`} className="inline-flex items-center gap-2 text-sm font-semibold text-ink hover:underline">
            <span className="relative overflow-hidden grid h-6 w-6 place-items-center rounded-full bg-ink text-[11px] font-bold text-heat">
              <AvatarFill path={post.profiles?.avatar_path} letter={post.profiles.username[0].toUpperCase()} />
            </span>
            @{post.profiles.username}
            <VerifiedBadge badge={post.profiles.badge} className="h-4 w-4" />
          </Link>
          {user && user.id !== post.author_id && (
            <Link href={`/messages/${post.profiles.username}`} className="btn-ghost px-2.5 py-1 text-xs">
              {t.message}
            </Link>
          )}
        </div>

        <p className="mt-6 whitespace-pre-wrap text-base leading-relaxed text-ink/90">{post.body}</p>
        <MediaCarousel images={media} className="mt-6 aspect-[16/9] max-h-[560px]" fit="contain" />

        {user?.id === post.author_id && (
          <form action={deletePost.bind(null, post.id)} className="mt-6 border-t border-line pt-4">
            <button className="text-xs font-medium text-red-600 hover:underline">{t.delete}</button>
          </form>
        )}
      </div>

      <section className="card mt-6 p-6 sm:p-8">
        <h2 className="text-lg font-extrabold text-ink">{t.replies} ({replies.length})</h2>
        <ul className="mt-4 space-y-4">
          {replies.map((r) => (
            <li key={r.id} className="rounded-xl border border-line bg-paper/50 p-4">
              <div className="flex items-center gap-2 text-xs text-steel">
                <Link href={`/u/${r.profiles.username}`} className="inline-flex items-center gap-1.5 font-semibold text-ink hover:underline">
                  <span className="relative overflow-hidden grid h-5 w-5 place-items-center rounded-full bg-ink text-[10px] font-bold text-heat">
                    <AvatarFill path={r.profiles?.avatar_path} letter={r.profiles.username[0].toUpperCase()} />
                  </span>
                  @{r.profiles.username}
                  <VerifiedBadge badge={r.profiles.badge} className="h-3.5 w-3.5" />
                </Link>
                <span>· <LocalTime value={r.created_at} mode="date" /></span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink">{r.body}</p>
            </li>
          ))}
          {replies.length === 0 && (
            <li className="py-6 text-center text-sm text-steel">{t.emptyReplies}</li>
          )}
        </ul>

        {user ? (
          <form action={addReply.bind(null, post.id)} className="mt-6 space-y-3 border-t border-line pt-5">
            {rateLimited ? <p role="alert" className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">{dict.limits.rateLimited}</p> : null}
            <textarea name="body" required rows={3} className="input" placeholder={t.replyPlaceholder} />
            <button className="btn">{t.sendReply}</button>
          </form>
        ) : (
          <p className="mt-5 border-t border-line pt-4 text-sm text-steel">
            <Link href="/login" className="font-semibold text-ink underline">{dict.nav.login}</Link>, {t.loginToReply}.
          </p>
        )}
      </section>
    </article>
  )
}
