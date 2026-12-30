import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import ProductCard from '@/components/ProductCard'
import { PCOLS } from '@/lib/format'
import IdeaCard from '@/components/IdeaCard'
import ShareButton from '@/components/ShareButton'
import { PixelCloudsBackdrop } from '@/components/SkyClouds'
import MediaCarousel from '@/components/MediaCarousel'
import { fetchMediaByEntity } from '@/lib/media-data'
import { getServerDict, getServerLang } from '@/lib/i18n-server'
import { getPageMetadata } from '@/lib/seo'
import { getCreatorLevel, getCreatorLevelProgress } from '@/lib/creator-levels'
import FollowButton from '@/components/FollowButton'
import VerifiedBadge, { BadgePill } from '@/components/VerifiedBadge'
import ProfileImageUploader from '@/components/ProfileImageUploader'
import { profileImageUrl } from '@/lib/profile-media'
import {
  CalendarIcon, CheckIcon, CompassIcon, HeartIcon, LightbulbIcon, MessageIcon,
  PlusIcon, SettingsIcon, StoreIcon, TrophyIcon, UsersIcon
} from '@/components/Icons'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }) {
  const supabase = createClient()
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('username,display_name,bio,avatar_path,banner_path')
    .eq('username', params.username)
    .maybeSingle()
  if (error) console.error('Profile metadata lookup failed:', error)
  const path = `/u/${encodeURIComponent(params.username)}`
  if (!profile) return getPageMetadata('profile', { path, robots: { index: false, follow: false } })
  const title = profile.display_name || `@${profile.username}`
  const description = profile.bio?.trim().slice(0, 180) || getServerDict().seo.profile.description
  const image = profileImageUrl(profile.banner_path) || profileImageUrl(profile.avatar_path)
  return getPageMetadata('profile', { title, description, path, type: 'profile', image })
}

function pluralLabel(count, labels, language) {
  const category = new Intl.PluralRules(language).select(count)
  return labels[category] || labels.other
}

const Grid = ({ videos, own, openVideoLabel, t, isSaved = false }) =>
  videos.length === 0 ? (
    <div className="card mt-4 rounded-3xl p-10 text-center">
      <CompassIcon className="mx-auto h-9 w-9 text-steel/50" />
      <p className="mt-3 font-bold text-ink">{isSaved ? t.noSavedVideos : t.noVideos}</p>
      {!isSaved && <p className="mt-1 text-sm text-steel">{t.videoPrompt}</p>}
      {own && !isSaved && <Link href="/discover/upload" className="btn mt-4 min-h-11">{t.uploadVideo}</Link>}
    </div>
  ) : (
    <div className="mt-4 grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4">
      {videos.map((v) => (
        <div key={v.id} className="group relative aspect-[9/16] overflow-hidden rounded-2xl border border-line bg-ink shadow-soft transition-all hover:-translate-y-1 hover:shadow-elevated">
          {v.video_url ? (
            <Link href="/discover" aria-label={openVideoLabel} className="block h-full w-full">
              <video src={`${v.video_url}#t=0.5`} muted preload="metadata" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
            </Link>
          ) : (
            <MediaCarousel images={v.media} className="h-full w-full rounded-none" />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent opacity-80" />
          <span className="pointer-events-none absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur-sm">
            <HeartIcon filled className="h-3 w-3 text-heat" />
            {v.like_count}
          </span>
        </div>
      ))}
    </div>
  )

export default async function Profile({ params, searchParams }) {
  const serverDict = getServerDict()
  const mediaText = serverDict.media
  const collaborationT = serverDict.projects.profile
  const platformT = serverDict.platform
  const t = platformT.profile
  const pm = serverDict.profileMedia
  const st = serverDict.studio
  const lang = getServerLang()
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: profile } = await supabase.from('profiles').select('*').eq('username', params.username).single()
  if (!profile) notFound()

  const own = user?.id === profile.id
  const TAB_ALIASES = { fikirler: 'ideas', videolar: 'videos', urunler: 'products', kaydedilenler: 'saved' }
  const sekme = TAB_ALIASES[searchParams.sekme] || (['ideas', 'videos', 'products', 'saved'].includes(searchParams.tab) ? searchParams.tab : 'ideas')
  const savedQuery = own && sekme === 'saved'
    ? supabase.from('video_saves').select('videos(*)').eq('user_id', user.id).order('created_at', { ascending: false })
    : Promise.resolve({ data: [] })
  const [ideasResult, videosResult, productsResult, savedResult, followersResult, followingCountResult, followResult] = await Promise.all([
    supabase.from('ideas').select('*, profiles!author_id(username,badge,avatar_path)').eq('author_id', profile.id).order('created_at', { ascending: false }),
    supabase.from('videos').select('*').eq('author_id', profile.id).order('created_at', { ascending: false }),
    supabase.from('products').select(`${PCOLS}, profiles!seller_id(username,badge,avatar_path)`).eq('seller_id', profile.id).eq('status', 'published').order('created_at', { ascending: false }),
    savedQuery,
    supabase.from('follows').select('follower_id', { count: 'exact', head: true }).eq('following_id', profile.id),
    supabase.from('follows').select('following_id', { count: 'exact', head: true }).eq('follower_id', profile.id),
    user && !own
      ? supabase.from('follows').select('follower_id').eq('follower_id', user.id).eq('following_id', profile.id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ])
  if (followersResult.error) console.error('Profile follower count query failed:', followersResult.error)
  if (followingCountResult.error) console.error('Profile following count query failed:', followingCountResult.error)
  if (followResult.error) console.error('Profile follow status query failed:', followResult.error)
  const ideaRows = ideasResult.data || []
  const videoRows = videosResult.data || []
  const productRows = productsResult.data || []
  const savedRows = (savedResult.data || []).map((item) => item.videos).filter(Boolean)
  const allVideoIds = [...new Set([...videoRows, ...savedRows].map((video) => video.id))]
  const [ideaMedia, videoMedia, productMedia] = await Promise.all([
    fetchMediaByEntity(supabase, 'idea', ideaRows.map((idea) => idea.id)),
    fetchMediaByEntity(supabase, 'video', allVideoIds),
    fetchMediaByEntity(supabase, 'product', productRows.map((product) => product.id)),
  ])
  const ideas = ideaRows.map((idea) => ({ ...idea, media: ideaMedia[idea.id] || [] }))
  const videos = videoRows.map((video) => ({ ...video, media: videoMedia[video.id] || [] }))
  const prods = productRows.map((product) => ({ ...product, media: productMedia[product.id] || [] }))
  const saved = savedRows.map((video) => ({ ...video, media: videoMedia[video.id] || [] }))
  const followStatsError = Boolean(followersResult.error || followingCountResult.error || followResult.error)

  const tabs = [
    ['ideas', `${new Intl.NumberFormat(lang).format(ideas.length)} ${pluralLabel(ideas.length, t.counts.ideas, lang)}`],
    ['videos', `${new Intl.NumberFormat(lang).format(videos.length)} ${pluralLabel(videos.length, t.counts.videos, lang)}`],
    ['products', `${new Intl.NumberFormat(lang).format(prods.length)} ${pluralLabel(prods.length, t.counts.products, lang)}`],
    ...(own ? [['saved', t.tabs.saved]] : []),
  ]

  const tier = getCreatorLevel(profile.reputation)
  const tierPct = getCreatorLevelProgress(profile.reputation, tier)

  const statCards = [
    { label: t.stats.ideas, val: ideas.length, icon: LightbulbIcon },
    { label: t.stats.videos, val: videos.length, icon: CompassIcon },
    { label: t.stats.products, val: prods.length, icon: StoreIcon },
    { label: t.stats.reputation, val: profile.reputation, icon: TrophyIcon },
    { label: t.stats.followers, val: followersResult.error ? t.countUnavailable : followersResult.count || 0, icon: UsersIcon, href: `/u/${profile.username}/followers` },
    { label: t.stats.following, val: followingCountResult.error ? t.countUnavailable : followingCountResult.count || 0, icon: UsersIcon, href: `/u/${profile.username}/following` },
  ]

  const bannerSrc = profileImageUrl(profile.banner_path)
  const avatarSrc = profileImageUrl(profile.avatar_path)
  const joinedLabel = profile.created_at
    ? pm.joined.replace('{date}', new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric' }).format(new Date(profile.created_at)))
    : null
  const completeness = own ? [
    ['avatar', Boolean(profile.avatar_path), '/settings#profile-images'],
    ['banner', Boolean(profile.banner_path), '/settings#profile-images'],
    ['bio', Boolean(profile.bio?.trim()), '/settings'],
    ['skills', (profile.skills?.length || 0) > 0, '/settings'],
    ['links', (profile.portfolio_links?.length || 0) > 0, '/settings'],
  ] : []
  const completePct = own ? Math.round((completeness.filter(([, done]) => done).length / completeness.length) * 100) : 0

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Studio Cover & Identity Card */}
      <div className="card overflow-hidden rounded-3xl shadow-elevated">
        <div className="relative aspect-[3/1] max-h-72 min-h-32 w-full overflow-hidden bg-gradient-to-r from-[#66ACF6] via-[#89C3FA] to-[#0F172A]">
          {bannerSrc ? (
            <img src={bannerSrc} alt="" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <PixelCloudsBackdrop />
          )}
          {!bannerSrc && (
            <div className="absolute right-4 top-4 rounded-full bg-white/20 px-3 py-1 font-mono text-[11px] font-bold text-white backdrop-blur-md">
              {t.creator}
            </div>
          )}
          {own && (
            <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4">
              <ProfileImageUploader kind="banner" variant="bannerButton" userId={profile.id} currentPath={profile.banner_path} />
            </div>
          )}
        </div>

        <div className="px-6 pb-7 sm:px-8">
          <div className="-mt-12 flex flex-wrap items-end justify-between gap-4 sm:-mt-16">
            <div className="relative">
              <div className="relative grid h-24 w-24 place-items-center overflow-hidden rounded-3xl border-4 border-white bg-ink text-4xl font-extrabold text-heat shadow-lg sm:h-32 sm:w-32 sm:text-5xl">
                <span aria-hidden={avatarSrc ? 'true' : undefined}>{profile.username[0].toUpperCase()}</span>
                {avatarSrc && (
                  <img src={avatarSrc} alt={profile.display_name || profile.username} className="absolute inset-0 h-full w-full object-cover" />
                )}
              </div>
              {own && <ProfileImageUploader kind="avatar" variant="avatarButton" userId={profile.id} currentPath={profile.avatar_path} />}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <ShareButton path={`/u/${profile.username}`} className="btn-ghost rounded-full" />
              {own ? (
                <>
                  <Link href="/settings" className="btn-ghost min-h-11 rounded-full">
                    <SettingsIcon className="h-4 w-4" />
                    <span>{t.edit}</span>
                  </Link>
                  <Link href="/dashboard" className="btn-ghost min-h-11 rounded-full">
                    <span>{serverDict.dashboard.title}</span>
                  </Link>
                  <Link href="/ideas/new" className="btn-heat min-h-11 rounded-full">
                    <PlusIcon className="h-4 w-4" />
                    <span>{t.newIdea}</span>
                  </Link>
                </>
              ) : (
                user && (
                  <Link href={`/messages/${profile.username}`} className="btn min-h-11 rounded-full">
                    <MessageIcon className="h-4 w-4" />
                    <span>{t.message}</span>
                  </Link>
                )
              )}
              {!own && user && !followStatsError && (
                <FollowButton targetId={profile.id} initialFollowing={Boolean(followResult.data)} />
              )}
              {!own && user && followStatsError && (
                <span role="alert" className="text-sm text-red-700">{t.followStatsError}</span>
              )}
              {!own && !user && (
                <Link href="/login" className="btn min-h-11 rounded-full">{platformT.social.loginToFollow}</Link>
              )}
            </div>
          </div>

          <div className="mt-5 grid gap-6 md:grid-cols-[1fr_18rem]">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                  {profile.display_name || profile.username}
                  <VerifiedBadge badge={profile.badge} lang={lang} className="ml-1.5 h-6 w-6 sm:h-7 sm:w-7" />
                </h1>
                <BadgePill badge={profile.badge} lang={lang} />
                <span className={`rounded-full px-3 py-0.5 text-xs font-bold shadow-sm ${tier.cls}`}>{t.levels[tier.key]}</span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-steel">
                <p className="font-mono font-medium">@{profile.username}</p>
                {joinedLabel && (
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium">
                    <CalendarIcon className="h-3.5 w-3.5" />
                    <span>{joinedLabel}</span>
                  </p>
                )}
              </div>
              {profile.status_text ? (
                <p className="mt-3 inline-flex max-w-full items-center gap-2 rounded-full border border-heat/40 bg-heat/10 px-3 py-1.5 text-sm text-ink">
                  <span className="relative flex h-2 w-2 shrink-0"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-heat opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-heat-dark" /></span>
                  <span className="font-bold">{st.statusNow}:</span>
                  <span className="min-w-0 break-words">{profile.status_text}</span>
                  {own ? <Link href="/settings#status" className="shrink-0 text-xs font-semibold text-steel underline hover:text-ink">{pm.change || '✎'}</Link> : null}
                </p>
              ) : null}
              {profile.bio ? (
                <p className="mt-3 max-w-prose text-sm leading-relaxed text-ink/90">{profile.bio}</p>
              ) : own ? (
                <p className="mt-3 text-sm text-steel">
                  {t.bioEmpty} <Link href="/settings" className="font-semibold text-ink underline">{t.introduce}</Link>.
                </p>
              ) : null}
              {profile.collaboration_open && (
                <span className="mt-3 inline-flex rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                  {collaborationT.openBadge}
                </span>
              )}
              {profile.skills?.length > 0 && (
                <div className="mt-4">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-steel">{collaborationT.skills}</h2>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {profile.skills.map((skill) => (
                      <li key={skill} className="rounded-full bg-paper px-3 py-1 text-xs font-medium text-ink">{skill}</li>
                    ))}
                  </ul>
                </div>
              )}
              {profile.portfolio_links?.length > 0 && (
                <div className="mt-4">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-steel">{collaborationT.portfolio}</h2>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {profile.portfolio_links.map((url) => (
                      <li key={url}>
                        <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-full border border-line px-3 text-xs font-semibold text-ink hover:bg-paper">
                          {new URL(url).hostname}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Reputation Level Progress Card */}
            <div className="space-y-3">
            <div className="rounded-2xl border border-line bg-paper/70 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-ink">{t.levelProgress}</span>
                <span className="font-mono font-bold text-steel">
                  {tier.next ? `${profile.reputation} / ${tier.next}` : `${profile.reputation} · ${t.levels.max}`}
                </span>
              </div>
              <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-white">
                <div className="h-full rounded-full bg-heat transition-all duration-500" style={{ width: `${tierPct}%` }} />
              </div>
              <p className="mt-2 text-[11px] text-steel">
                {tier.next
                  ? t.nextLevel.replace('{count}', new Intl.NumberFormat(lang).format(tier.next - profile.reputation))
                  : t.maxLevel}
              </p>
            </div>
            {own && completePct < 100 && (
              <div className="rounded-2xl border border-heat/40 bg-heat/10 p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-ink">{pm.completeTitle}</span>
                  <span className="font-mono font-bold text-steel">{pm.completePct.replace('{pct}', completePct)}</span>
                </div>
                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-white">
                  <div className="h-full rounded-full bg-ink transition-all duration-500" style={{ width: `${completePct}%` }} />
                </div>
                <ul className="mt-3 space-y-1">
                  {completeness.map(([key, done, href]) => (
                    <li key={key}>
                      {done ? (
                        <span className="flex min-h-8 items-center gap-2 text-xs text-steel line-through decoration-steel/50">
                          <CheckIcon className="h-3.5 w-3.5 text-emerald-600" />{pm.tasks[key]}
                        </span>
                      ) : (
                        <Link href={href} className="flex min-h-8 items-center gap-2 text-xs font-semibold text-ink hover:underline">
                          <span className="h-3.5 w-3.5 rounded-full border-2 border-ink/40" aria-hidden="true" />{pm.tasks[key]}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[11px] text-steel">{pm.completeHint}</p>
              </div>
            )}
            </div>
          </div>

          {/* 4 Stat Bento Mini-Cards */}
          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-line pt-6 sm:grid-cols-3 xl:grid-cols-6">
            {statCards.map((s) => {
              const Icon = s.icon
              const body = (
                <>
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-steel">{s.label}</p>
                    <Icon className="h-4 w-4 text-heat-dark" />
                  </div>
                  <p className="mt-2 font-mono text-2xl font-extrabold text-ink">{typeof s.val === 'number' ? new Intl.NumberFormat(lang).format(s.val) : s.val}</p>
                </>
              )
              return s.href ? (
                <Link key={s.label} href={s.href} className="block rounded-2xl border border-line bg-paper/60 p-4 transition-colors hover:border-ink/30 hover:bg-white">
                  {body}
                </Link>
              ) : (
                <div key={s.label} className="rounded-2xl border border-line bg-paper/60 p-4 transition-colors hover:bg-white">
                  {body}
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-nowrap gap-2 overflow-x-auto overscroll-x-contain pb-2 [scrollbar-width:none]">
        {tabs.map(([k, l]) => (
          <Link key={k} href={`?tab=${k}`} className={sekme === k ? 'pill-active px-4 py-1.5 text-sm' : 'pill px-4 py-1.5 text-sm'}>
            {l}
          </Link>
        ))}
      </div>

      {sekme === 'ideas' && (
        ideas.length === 0 ? (
          <div className="card rounded-3xl p-10 text-center text-sm text-steel">
            {t.noIdeas} {own && <Link href="/ideas/new" className="font-semibold text-ink underline">{t.firstIdea}</Link>}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">{ideas.map((i) => <IdeaCard key={i.id} idea={i} />)}</div>
        )
      )}
      {sekme === 'videos' && <Grid videos={videos} own={own} openVideoLabel={mediaText.openVideo} t={t} />}
      {sekme === 'products' && (
        prods.length === 0 ? (
          <div className="card rounded-3xl p-10 text-center text-sm text-steel">
            {t.noProducts} {own && <Link href="/market/new" className="font-semibold text-ink underline">{t.firstProduct}</Link>}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">{prods.map((x) => <ProductCard key={x.id} p={x} />)}</div>
        )
      )}
      {sekme === 'saved' && own && <Grid videos={saved} own={own} openVideoLabel={mediaText.openVideo} t={t} isSaved />}
    </div>
  )
}
