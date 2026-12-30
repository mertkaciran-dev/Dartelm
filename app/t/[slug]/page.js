import Link from 'next/link'
import VerifiedBadge from '@/components/VerifiedBadge'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getServerDict, getServerLang } from '@/lib/i18n-server'
import { fetchMediaByEntity } from '@/lib/media-data'
import CommunityActions from '@/components/CommunityActions'
import CommunityComposer from '@/components/CommunityComposer'
import { CommunityMemberList, CommunityPostActions } from '@/components/CommunityModeration'
import MediaCarousel from '@/components/MediaCarousel'
import { getPageMetadata } from '@/lib/seo'
import LocalTime from '@/components/LocalTime'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const PAGE_SIZE = 20
const COMMUNITY_COLUMNS = 'id,owner_id,name,slug,description,avatar_url,cover_url,category,rules,visibility,created_at'

export async function generateMetadata({ params }) {
  const supabase = createClient()
  const { data: community, error } = await supabase
    .from('communities')
    .select('name,description,visibility')
    .eq('slug', params.slug)
    .maybeSingle()
  if (error) console.error('Community metadata lookup failed:', error)
  const path = `/t/${encodeURIComponent(params.slug)}`
  if (!community) {
    return getPageMetadata('communityDetail', { path, robots: { index: false, follow: false } })
  }
  const robots = community.visibility === 'public'
    ? undefined
    : { index: false, follow: false }
  return getPageMetadata('communityDetail', {
    title: community.name,
    description: community.description?.trim().slice(0, 180) || undefined,
    path,
    robots,
  })
}

function safeSearch(value) {
  return String(value || '')
    .replace(/[^\p{L}\p{N}\s_-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
}

function pageHref(slug, query, page) {
  const params = new URLSearchParams()
  if (query) params.set('q', query)
  params.set('page', String(page))
  return `/t/${slug}?${params.toString()}`
}

export default async function CommunityPage({ params, searchParams = {} }) {
  const { slug } = params
  if (!SLUG_PATTERN.test(slug)) notFound()

  const dict = getServerDict().community
  const t = dict.detail
  const lang = getServerLang()
  const query = safeSearch(searchParams.q)
  const requestedPage = Number.parseInt(searchParams.page, 10)
  const page = Number.isInteger(requestedPage) && requestedPage > 0
    ? Math.min(requestedPage, 1000)
    : 1
  const inviteToken = typeof searchParams.invite === 'string' && UUID_PATTERN.test(searchParams.invite)
    ? searchParams.invite
    : null
  const supabase = createClient()

  const [
    { data: { user }, error: authError },
    communityResult,
    inviteResult,
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from('communities')
      .select(COMMUNITY_COLUMNS)
      .eq('slug', slug)
      .maybeSingle(),
    inviteToken
      ? supabase.rpc('get_invited_community', { p_slug: slug, p_token: inviteToken })
      : Promise.resolve({ data: null, error: null }),
  ])
  if (authError) console.error('Community page auth check failed:', authError)
  if (communityResult.error) console.error('Community lookup failed:', communityResult.error)
  if (inviteResult.error) console.error('Community invite lookup failed:', inviteResult.error)
  const community = communityResult.data || inviteResult.data?.[0] || null
  if (!community) notFound()

  if (!user && community.visibility === 'private' && inviteToken && inviteResult.data?.length) {
    const destination = `/t/${slug}?invite=${encodeURIComponent(inviteToken)}`
    redirect(`/login?next=${encodeURIComponent(destination)}`)
  }

  const membershipResult = user
    ? await supabase
      .from('community_members')
      .select('role,status')
      .eq('community_id', community.id)
      .eq('user_id', user.id)
      .maybeSingle()
    : { data: null, error: null }
  if (membershipResult.error) console.error('Community membership lookup failed:', membershipResult.error)
  const membership = membershipResult.data
  const activeMember = membership?.status === 'active'
  const canModerate = activeMember && ['owner', 'moderator'].includes(membership.role)
  const canViewContent = community.visibility === 'public' || activeMember
  const canShowMembers = community.visibility !== 'private' || activeMember

  const postsPromise = canViewContent
    ? (async () => {
      let request = supabase
        .from('posts')
        .select('id,author_id,topic,title,body,community_id,pinned_at,created_at,profiles!author_id(username,badge,avatar_path),post_replies(count)')
        .eq('community_id', community.id)
        .order('pinned_at', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false })
        .range((page - 1) * PAGE_SIZE, (page - 1) * PAGE_SIZE + PAGE_SIZE)
      if (query) request = request.ilike('title', `%${query}%`)
      return request
    })()
    : Promise.resolve({ data: [], error: null })
  const membersPromise = canShowMembers
    ? supabase
      .from('community_members')
      .select('user_id,role,profiles!community_members_user_id_fkey(username)')
      .eq('community_id', community.id)
      .eq('status', 'active')
      .order('created_at', { ascending: true })
      .limit(50)
    : Promise.resolve({ data: [], error: null })
  const pendingPromise = canModerate
    ? supabase
      .from('community_members')
      .select('user_id,role,profiles!community_members_user_id_fkey(username)')
      .eq('community_id', community.id)
      .eq('status', 'pending')
      .order('created_at', { ascending: true })
      .limit(50)
    : Promise.resolve({ data: [], error: null })
  const memberCountPromise = canShowMembers
    ? supabase
      .from('community_members')
      .select('user_id', { count: 'exact', head: true })
      .eq('community_id', community.id)
      .eq('status', 'active')
    : Promise.resolve({ count: null, error: null })

  const [postsResult, membersResult, pendingResult, memberCountResult] = await Promise.all([
    postsPromise,
    membersPromise,
    pendingPromise,
    memberCountPromise,
  ])
  if (postsResult.error) console.error('Community feed query failed:', postsResult.error)
  if (membersResult.error) console.error('Community member list query failed:', membersResult.error)
  if (pendingResult.error) console.error('Community join requests query failed:', pendingResult.error)
  if (memberCountResult.error) console.error('Community member count query failed:', memberCountResult.error)

  const posts = postsResult.data || []
  const hasNext = posts.length > PAGE_SIZE
  const visiblePosts = posts.slice(0, PAGE_SIZE)
  const mediaByPost = postsResult.error
    ? {}
    : await fetchMediaByEntity(supabase, 'post', visiblePosts.map((post) => post.id))
  const members = membersResult.data || []
  const pendingMembers = pendingResult.data || []
  const privacyLabel = community.visibility === 'approval'
    ? t.approval
    : community.visibility === 'private'
      ? t.private
      : t.public
  const loginDestination = `/t/${slug}${inviteToken ? `?invite=${encodeURIComponent(inviteToken)}` : ''}`
  const countText = memberCountResult.count === null
    ? null
    : (memberCountResult.count === 1 ? t.memberCountOne : t.memberCount)
      .replace('{count}', String(memberCountResult.count))

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Link href="/communities" className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-steel hover:bg-paper">
        ← {t.back}
      </Link>

      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-ink via-[#25324C] to-[#3E3154] text-white">
        {community.cover_url && <img src={community.cover_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-20" />}
        <div className="relative z-10 grid gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">{privacyLabel}</span>
              <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">{community.category}</span>
              {countText && <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">{countText}</span>}
            </div>
            <div className="mt-5 flex min-w-0 items-center gap-4">
              {community.avatar_url ? (
                <img src={community.avatar_url} alt="" className="h-16 w-16 shrink-0 rounded-2xl border border-white/20 object-cover sm:h-20 sm:w-20" />
              ) : (
                <span aria-hidden="true" className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-heat text-2xl font-extrabold text-ink sm:h-20 sm:w-20">
                  {community.name[0]?.toUpperCase()}
                </span>
              )}
              <div className="min-w-0">
                <h1 className="break-words text-3xl font-extrabold tracking-tight sm:text-4xl">{community.name}</h1>
                <p className="mt-2 break-words text-sm leading-relaxed text-white/75">{community.description}</p>
              </div>
            </div>
          </div>
          <div className="min-w-0">
            {user ? (
              <CommunityActions
                communityId={community.id}
                slug={slug}
                visibility={community.visibility}
                membership={membership}
                inviteToken={inviteToken}
                canModerate={canModerate}
                t={t}
              />
            ) : community.visibility !== 'private' ? (
              <Link href={`/login?next=${encodeURIComponent(loginDestination)}`} className="btn inline-flex min-h-11 items-center justify-center rounded-full px-5">
                {t.loginToJoin}
              </Link>
            ) : (
              <p className="rounded-xl bg-white/10 px-4 py-3 text-sm">{t.inviteRequired}</p>
            )}
          </div>
        </div>
      </section>

      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <main className="min-w-0 space-y-5">
          {community.rules && (
            <section className="card rounded-2xl p-5">
              <h2 className="text-lg font-extrabold text-ink">{t.rules}</h2>
              <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-steel">{community.rules}</p>
            </section>
          )}

          {!canViewContent ? (
            <div className="card rounded-2xl p-8 text-center">
              <p className="font-semibold text-ink">{membership?.status === 'pending' ? t.pending : t.contentMembersOnly}</p>
            </div>
          ) : (
            <>
              {activeMember && <CommunityComposer topic="genel" communityId={community.id} />}
              <section className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <h2 className="text-xl font-extrabold text-ink">{t.posts}</h2>
                  <form action={`/t/${slug}`} className="flex min-w-0 gap-2">
                    <label htmlFor="community-post-search" className="sr-only">{t.searchLabel}</label>
                    <input id="community-post-search" name="q" type="search" inputMode="search" maxLength={80} defaultValue={query} placeholder={t.searchPlaceholder} className="input min-w-0 flex-1" />
                    <button className="btn min-h-11 shrink-0 rounded-full px-4">{t.searchButton}</button>
                    {page > 1 && <input type="hidden" name="page" value="1" />}
                  </form>
                </div>
                {postsResult.error ? (
                  <p role="alert" className="card p-5 text-sm text-red-700">{t.loadFailed}</p>
                ) : visiblePosts.length ? (
                  visiblePosts.map((post) => (
                    <article key={post.id} className="card-hover min-w-0 rounded-2xl p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-steel">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          {post.pinned_at && <span className="rounded-full bg-heat/30 px-2.5 py-1 font-bold text-ink">{t.pinned}</span>}
                          {post.profiles?.username && (
                            <Link href={`/u/${post.profiles.username}`} className="max-w-full truncate font-semibold text-ink hover:underline">
                              @{post.profiles.username}
                              <VerifiedBadge badge={post.profiles.badge} className="ml-1 h-3.5 w-3.5" />
                            </Link>
                          )}
                          <span><LocalTime value={post.created_at} mode="date" /></span>
                        </div>
                        {canModerate && (
                          <CommunityPostActions
                            communityId={community.id}
                            postId={post.id}
                            slug={slug}
                            isPinned={Boolean(post.pinned_at)}
                            t={t}
                          />
                        )}
                      </div>
                      <h3 className="mt-3 break-words text-lg font-extrabold tracking-tight text-ink">{post.title}</h3>
                      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-steel">{post.body}</p>
                      <MediaCarousel images={mediaByPost[post.id] || []} className="mt-4 aspect-[16/9]" />
                      <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs text-steel">
                        <span>{post.post_replies?.[0]?.count ?? 0}</span>
                        <Link href={`/community/${post.id}`} className="inline-flex min-h-11 items-center rounded-full px-3 font-semibold text-ink hover:bg-paper">
                          {t.viewDiscussion} →
                        </Link>
                      </div>
                    </article>
                  ))
                ) : (
                  <div className="card rounded-2xl p-8 text-center">
                    <p className="font-semibold text-ink">{query ? t.noSearchResults : t.emptyPosts}</p>
                  </div>
                )}
                {!postsResult.error && (page > 1 || hasNext) && (
                  <nav className="flex items-center justify-between gap-3" aria-label={t.posts}>
                    {page > 1 ? (
                      <Link href={pageHref(slug, query, page - 1)} className="min-h-11 rounded-full border border-line px-4 py-3 text-sm font-semibold text-ink">{t.previous}</Link>
                    ) : <span />}
                    <span className="text-sm text-steel">{dict.discover.page.replace('{page}', String(page))}</span>
                    {hasNext ? (
                      <Link href={pageHref(slug, query, page + 1)} className="min-h-11 rounded-full border border-line px-4 py-3 text-sm font-semibold text-ink">{t.next}</Link>
                    ) : <span />}
                  </nav>
                )}
              </section>
            </>
          )}
        </main>

        {canShowMembers && (
          <aside className="min-w-0 space-y-4">
            {membersResult.error ? (
              <p role="alert" className="card p-5 text-sm text-red-700">{t.membersFailed}</p>
            ) : (
              <CommunityMemberList
                communityId={community.id}
                slug={slug}
                members={members}
                pendingMembers={pendingMembers}
                canModerate={canModerate}
                t={t}
              />
            )}
          </aside>
        )}
      </div>
    </div>
  )
}
