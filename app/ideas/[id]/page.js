import Link from 'next/link'
import VerifiedBadge from '@/components/VerifiedBadge'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { toggleLike, addComment, deleteComment } from '@/app/actions'
import { createProjectFromIdea } from '@/app/actions4'
import { FolderIcon, HeartIcon } from '@/components/Icons'
import ShareButton from '@/components/ShareButton'
import MediaCarousel from '@/components/MediaCarousel'
import { fetchMediaByEntity } from '@/lib/media-data'
import { getServerDict, getServerLang } from '@/lib/i18n-server'
import { getPageMetadata } from '@/lib/seo'
import LocalTime from '@/components/LocalTime'
import AvatarFill from '@/components/AvatarFill'
import IdeaCard from '@/components/IdeaCard'
import StudyBuddyEntry from '@/components/StudyBuddyEntry'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }) {
  const supabase = createClient()
  const { data: idea, error } = await supabase
    .from('ideas')
    .select('title,description,profiles!author_id(username,badge,avatar_path)')
    .eq('id', params.id)
    .maybeSingle()
  if (error) console.error('Idea metadata lookup failed:', error)
  const path = `/ideas/${encodeURIComponent(params.id)}`
  if (!idea) return getPageMetadata('ideas', { path, robots: { index: false, follow: false } })
  const description = idea.description?.trim().slice(0, 180)
  const fallbackDescription = description || getServerDict().seo.ideas.description
  const title = idea.title
  return getPageMetadata('ideas', { title, description: fallbackDescription, path, type: 'article' })
}

export default async function IdeaPage({ params, searchParams }) {
  const rateLimited = searchParams?.hata === 'hiz'
  const dict = getServerDict()
  const t = dict.ideas.detail
  const lang = getServerLang()
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: idea } = await supabase.from('ideas').select('*, profiles!author_id(username,badge,avatar_path)').eq('id', params.id).single()
  if (!idea) notFound()
  const [commentsResult, ideaMedia, likeResult, relatedResult] = await Promise.all([
    supabase
      .from('idea_comments')
      .select('*, profiles!author_id(username,badge,avatar_path)')
      .eq('idea_id', idea.id)
      .order('created_at'),
    fetchMediaByEntity(supabase, 'idea', [idea.id]),
    user
      ? supabase.from('idea_likes').select('idea_id').match({ idea_id: idea.id, user_id: user.id }).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from('ideas')
      .select('*, profiles!author_id(username,badge,avatar_path)')
      .eq('category', idea.category)
      .neq('id', idea.id)
      .order('like_count', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(3),
  ])
  if (relatedResult.error) console.error('Related ideas lookup failed:', relatedResult.error)
  const related = relatedResult.data || []
  const comments = commentsResult.data || []
  const media = ideaMedia[idea.id] || []
  const liked = !!likeResult.data

  return (
    <article className="mx-auto max-w-3xl">
      <Link href="/ideas" className="inline-flex items-center gap-1 text-sm font-medium text-steel hover:text-ink">
        ← {t.back}
      </Link>

      <div className="card mt-4 p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="tag">{dict.ideas.categories[idea.category] || idea.category}</span>
            {idea.status !== 'open' && (
              <span className="rounded-full border border-line bg-paper px-2.5 py-0.5 font-semibold text-ink">
                {idea.status === 'building' ? t.building : t.shipped}
              </span>
            )}
            <span className="text-steel">· <LocalTime value={idea.created_at} mode="date" /></span>
          </div>
          <ShareButton path={`/ideas/${idea.id}`} label={dict.ui.share.share} />
        </div>

        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">{idea.title}</h1>

        <Link href={`/u/${idea.profiles.username}`} className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-ink hover:underline">
          <span className="relative overflow-hidden grid h-6 w-6 place-items-center rounded-full bg-ink text-[11px] font-bold text-heat">
            <AvatarFill path={idea.profiles?.avatar_path} letter={idea.profiles.username[0].toUpperCase()} />
          </span>
          <span>@{idea.profiles.username}</span>
          <VerifiedBadge badge={idea.profiles.badge} className="h-4 w-4" />
        </Link>

        <p className="mt-6 whitespace-pre-wrap text-base leading-relaxed text-ink/90">{idea.description}</p>
        <MediaCarousel images={media} className="mt-6 aspect-[16/9] max-h-[560px]" fit="contain" />

        <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-line pt-5">
          {user ? (
            <form action={toggleLike.bind(null, idea.id, liked)}>
              <button className={liked ? 'btn-heat' : 'btn-ghost'}>
                <HeartIcon filled={liked} className="h-4 w-4" />
                <span>{liked ? t.liked : t.like}</span>
                <span className="count-metric font-mono font-bold">({idea.like_count})</span>
              </button>
            </form>
          ) : (
            <Link href="/login" className="btn-ghost">
              <HeartIcon className="h-4 w-4" />
              <span>{t.like} <span className="count-metric">({idea.like_count})</span></span>
            </Link>
          )}

          {user && (
            <form action={createProjectFromIdea.bind(null, idea.id, idea.title)} className="ml-auto">
              <button className="btn">
                <FolderIcon className="h-4 w-4 text-heat" />
                <span>{t.toProject}</span>
              </button>
            </form>
          )}
        </div>
      </div>

      <section className="card mt-6 p-6 sm:p-8">
        <h2 className="text-lg font-extrabold text-ink">{t.feedback} ({comments.length})</h2>
        <ul className="mt-4 space-y-4">
          {comments.map((c) => (
            <li key={c.id} className="rounded-xl border border-line bg-paper/50 p-4">
              <div className="flex items-center justify-between text-xs text-steel">
                <div className="flex items-center gap-2">
                  <Link href={`/u/${c.profiles.username}`} className="inline-flex items-center gap-1.5 font-semibold text-ink hover:underline">
                    <span className="relative overflow-hidden grid h-5 w-5 place-items-center rounded-full bg-ink text-[10px] font-bold text-heat">
                      <AvatarFill path={c.profiles?.avatar_path} letter={c.profiles.username[0].toUpperCase()} />
                    </span>
                    @{c.profiles.username}
                    <VerifiedBadge badge={c.profiles.badge} className="h-3.5 w-3.5" />
                  </Link>
                  <span>· <LocalTime value={c.created_at} mode="date" /></span>
                </div>
                {user?.id === c.author_id && (
                  <form action={deleteComment.bind(null, idea.id, c.id)}>
                    <button className="text-red-600 hover:underline">{t.delete}</button>
                  </form>
                )}
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink">{c.body}</p>
            </li>
          ))}
          {comments.length === 0 && (
            <li className="py-6 text-center text-sm text-steel">{t.noComments}</li>
          )}
        </ul>

        {user ? (
          <form action={addComment.bind(null, idea.id)} className="mt-6 space-y-3 border-t border-line pt-5">
            {rateLimited ? <p role="alert" className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">{dict.limits.rateLimited}</p> : null}
            <textarea name="body" required rows={3} maxLength={2000} className="input" placeholder={t.commentPlaceholder} />
            <button className="btn">{t.sendComment}</button>
          </form>
        ) : (
          <p className="mt-5 border-t border-line pt-4 text-sm text-steel">
            <Link href="/login" className="font-semibold text-ink underline">{dict.nav.login}</Link>, {t.loginToComment}.
          </p>
        )}
      </section>

      <StudyBuddyEntry
        href={`/studybuddy?idea=${idea.id}`}
        title={dict.studyBuddy.entry.cta}
        hint={dict.studyBuddy.entry.idea}
        className="mt-6"
      />

      {related.length > 0 && (
        <section className="mt-8" aria-labelledby="related-ideas">
          <div className="flex items-center justify-between gap-3">
            <h2 id="related-ideas" className="text-lg font-extrabold tracking-tight text-ink">{dict.profileMedia.relatedIdeas}</h2>
            <Link href={`/ideas?category=${encodeURIComponent(idea.category)}`} className="text-sm font-semibold text-ink hover:underline">{dict.profileMedia.relatedAll} →</Link>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {related.map((item) => <IdeaCard key={item.id} idea={item} compact />)}
          </div>
        </section>
      )}
    </article>
  )
}
