import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import Hero3D from '@/components/Hero3D'
import VerifiedBadge from '@/components/VerifiedBadge'
import HeroPromptBox from '@/components/HeroPromptBox'
import { DartelmCloudMascot, PixelCloudsBackdrop } from '@/components/SkyClouds'
import { PCOLS, formatMoney } from '@/lib/format'
import { fetchMediaByEntity } from '@/lib/media-data'
import { getServerDict, getServerLang } from '@/lib/i18n-server'
import {
  ArrowRightIcon, CheckIcon, CompassIcon, FolderIcon, HeartIcon,
  LightbulbIcon, MessageIcon, SparklesIcon, StoreIcon, TrophyIcon, UploadIcon, UsersIcon
} from '@/components/Icons'
import { getPageMetadata } from '@/lib/seo'
import AvatarFill from '@/components/AvatarFill'
import LandingHome from '@/components/LandingHome'
import { getLandingDict } from '@/lib/i18n-landing'

export function generateMetadata() {
  return getPageMetadata('home', { path: '/', absoluteTitle: true })
}

const STEP_ICONS = [CompassIcon, LightbulbIcon, FolderIcon, StoreIcon]

function reportQueryError(name, result) {
  if (result?.error) console.error(`Home query failed (${name}):`, result.error)
}

function pluralLabel(count, labels, language) {
  const category = new Intl.PluralRules(language).select(count)
  return labels[category] || labels.other
}

function formatPrice(product, language, freeLabel) {
  return formatMoney(product.price_cents, product.currency, language, freeLabel)
}

function SectionHeading({ title, subtitle, href, viewAll }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-steel">{subtitle}</p>}
      </div>
      <Link href={href} className="inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-sm font-bold text-ink hover:bg-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink">
        {viewAll}<ArrowRightIcon className="h-4 w-4" />
      </Link>
    </div>
  )
}

function SectionState({ error, message, action, href }) {
  return (
    <div className="card rounded-2xl p-6 text-center sm:p-8">
      <p className="text-sm text-steel" role={error ? 'alert' : undefined}>{message}</p>
      {action && href && (
        <Link href={href} className="btn-ghost mt-3 inline-flex min-h-11 items-center justify-center px-4">
          {action}<ArrowRightIcon className="ml-1.5 h-4 w-4" />
        </Link>
      )}
    </div>
  )
}

function IdeaTile({ idea }) {
  return (
    <article className="card-hover flex min-h-48 flex-col rounded-2xl p-5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="line-clamp-2 min-w-0 text-lg font-extrabold text-ink">
          <Link href={`/ideas/${idea.id}`} className="hover:underline decoration-heat decoration-2 underline-offset-4">{idea.title}</Link>
        </h3>
        {idea.like_count > 0 && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-paper px-2.5 py-1 font-mono text-xs font-bold text-ink">
            <HeartIcon filled className="h-3.5 w-3.5 text-heat-dark" />{idea.like_count}
          </span>
        )}
      </div>
      <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-steel">{idea.description}</p>
      {idea.profiles?.username && (
        <Link href={`/u/${idea.profiles.username}`} className="mt-4 w-fit truncate text-xs font-semibold text-ink hover:underline">
          @{idea.profiles.username} <VerifiedBadge badge={idea.profiles.badge} className="h-3.5 w-3.5" />
        </Link>
      )}
    </article>
  )
}

function ProductTile({ product, language, freeLabel }) {
  const image = product.media?.[0]
  return (
    <article className="card-hover w-[min(82vw,19rem)] shrink-0 snap-start overflow-hidden rounded-2xl">
      <Link href={`/market/${product.id}`} className="block">
        {image ? (
          <img src={image.url} alt={image.alt || ''} loading="lazy" className="aspect-[16/10] w-full bg-paper object-cover" />
        ) : (
          <div className="grid aspect-[16/10] place-items-center bg-gradient-to-br from-ink to-slate-700 text-heat" aria-hidden="true">
            <StoreIcon className="h-9 w-9" />
          </div>
        )}
        <div className="p-4">
          <h3 className="line-clamp-2 min-h-12 font-extrabold text-ink hover:underline decoration-heat decoration-2 underline-offset-4">{product.title}</h3>
          <p className="mt-1 line-clamp-2 min-h-10 text-sm text-steel">{product.description}</p>
          <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3">
            {product.profiles?.username && <span className="inline-flex min-w-0 items-center gap-1 truncate text-xs text-steel">@{product.profiles.username}<VerifiedBadge badge={product.profiles.badge} className="h-3.5 w-3.5" /></span>}
            <span className="shrink-0 font-mono text-sm font-extrabold text-ink">{formatPrice(product, language, freeLabel)}</span>
          </div>
        </div>
      </Link>
    </article>
  )
}

function VideoTile({ video }) {
  return (
    <Link href="/discover" className="group relative block w-[min(78vw,17rem)] shrink-0 snap-start overflow-hidden rounded-2xl border border-line bg-ink shadow-soft">
      {video.video_url ? (
        <video src={`${video.video_url}#t=0.1`} muted playsInline preload="metadata" aria-hidden="true" className="aspect-[9/12] w-full object-cover opacity-80 transition-opacity group-hover:opacity-100" />
      ) : video.media?.[0] ? (
        <img src={video.media[0].url} alt={video.media[0].alt || ''} loading="lazy" className="aspect-[9/12] w-full object-cover opacity-80 transition-opacity group-hover:opacity-100" />
      ) : (
        <div className="grid aspect-[9/12] place-items-center text-heat" aria-hidden="true">
          <CompassIcon className="h-9 w-9" />
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 text-white">
        {video.caption && <p className="line-clamp-2 text-sm font-semibold">{video.caption}</p>}
        <div className="mt-2 flex items-center justify-between gap-2 text-xs">
          {video.profiles?.username && <span className="inline-flex min-w-0 items-center gap-1 truncate font-semibold">@{video.profiles.username}<VerifiedBadge badge={video.profiles.badge} className="h-3.5 w-3.5" /></span>}
          {video.like_count > 0 && <span className="inline-flex shrink-0 items-center gap-1"><HeartIcon filled className="h-3.5 w-3.5 text-heat" />{video.like_count}</span>}
        </div>
      </div>
    </Link>
  )
}

function MakerTile({ maker }) {
  const name = maker.display_name || maker.username
  return (
    <Link href={`/u/${maker.username}`} className="card-hover flex min-w-0 items-center gap-3 rounded-2xl p-4">
      <span className="relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-ink text-sm font-extrabold text-heat">
        <AvatarFill path={maker.avatar_path} letter={maker.username?.[0]?.toUpperCase()} />
      </span>
      <span className="min-w-0">
        <span className="flex min-w-0 items-center gap-1 font-bold text-ink"><span className="truncate">{name}</span><VerifiedBadge badge={maker.badge} className="h-4 w-4" /></span>
        <span className="block truncate font-mono text-xs text-steel">@{maker.username}</span>
        {maker.bio && <span className="mt-1 block line-clamp-2 text-xs text-steel">{maker.bio}</span>}
      </span>
    </Link>
  )
}

function GuestHome({ t, language, counts, ideas, products, videos, makers, ideaMedia, productMedia, queryErrors }) {
  const searchTabs = [
    { href: '/ideas', label: t.hero.searchTabs.ideas },
    { href: '/market', label: t.hero.searchTabs.products },
    { href: '/creators', label: t.hero.searchTabs.creators },
  ]
  const statItems = [
    { count: counts.ideas, labels: t.counts.ideas },
    { count: counts.products, labels: t.counts.products },
    { count: counts.makers, labels: t.counts.makers },
  ].filter((item) => item.count !== null && item.count > 0)
  const featuredIdeas = ideas.map((idea) => ({ ...idea, media: ideaMedia[idea.id] || [] }))
  const newProducts = products.map((product) => ({ ...product, media: productMedia[product.id] || [] }))

  return (
    <>
      <section className="relative -mx-4 -mt-8 overflow-hidden bg-gradient-to-br from-[#241708] via-[#111827] to-[#17100a] px-4 pb-14 pt-12 text-white sm:-mx-6 sm:px-6 sm:pb-20 sm:pt-16">
        <PixelCloudsBackdrop />
        <div className="relative z-10 mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(19rem,0.9fr)]">
          <div className="text-center lg:text-left">
            <DartelmCloudMascot className="lg:mx-0" />
            <h1 className="mx-auto mt-3 max-w-4xl text-4xl font-extrabold leading-[1.06] tracking-tight text-white sm:text-6xl md:text-[64px] lg:mx-0">
              {t.hero.title}
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base font-medium leading-relaxed text-white/75 sm:text-lg lg:mx-0">{t.hero.subtitle}</p>
            <HeroPromptBox searchTabs={searchTabs} />
            <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
              <Link href="/signup" className="btn-heat inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-sm">
                {t.hero.primary}<ArrowRightIcon className="h-4 w-4" />
              </Link>
              <Link href="/discover" className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/20 bg-white/10 px-6 text-sm font-bold text-white backdrop-blur transition-colors hover:bg-white/20">
                {t.hero.secondary}
              </Link>
            </div>
            {statItems.length > 0 && (
              <div className="mx-auto mt-8 inline-flex flex-wrap items-center justify-center gap-x-5 gap-y-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3 text-xs font-semibold text-white backdrop-blur-md lg:mx-0 lg:justify-start">
                {statItems.map((item, index) => (
                  <span key={index} className="inline-flex items-center gap-1.5">
                    <strong className="font-mono text-sm text-heat">{new Intl.NumberFormat(language).format(item.count)}</strong>
                    {pluralLabel(item.count, item.labels, language)}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="relative mx-auto hidden w-full max-w-md lg:block" aria-hidden="true">
            <div className="absolute -inset-8 rounded-full bg-heat/15 blur-3xl" />
            <div className="relative rotate-1 rounded-[2rem] border border-white/15 bg-ink/60 p-4 shadow-2xl backdrop-blur-xl">
              <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-heat shadow-[0_0_16px_rgba(227,167,47,0.8)]" />
                  <span className="text-xs font-bold tracking-wide text-white">{t.flow.badge}</span>
                </span>
                <span className="font-mono text-[10px] text-white/55">DARTELM</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                {t.flow.steps.map((step, index) => {
                  const Icon = STEP_ICONS[index]
                  return (
                    <div key={step.href} className="min-h-32 rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                      <div className="flex items-center justify-between">
                        <Icon className="h-5 w-5 text-heat" />
                        <span className="font-mono text-[10px] font-bold text-white/50">{String(index + 1).padStart(2, '0')}</span>
                      </div>
                      <p className="mt-5 text-sm font-extrabold text-white">{step.title}</p>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-white/60">{step.text}</p>
                    </div>
                  )
                })}
              </div>
              <div className="mt-3 flex items-center justify-between rounded-2xl bg-heat px-4 py-3 text-ink">
                <span className="text-xs font-extrabold">{t.hero.primary}</span>
                <ArrowRightIcon className="h-4 w-4" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-6xl space-y-16">
        <section>
          <SectionHeading title={t.sections.ideas.title} subtitle={t.sections.ideas.subtitle} href="/ideas" viewAll={t.viewAll} />
          {queryErrors.ideas ? (
            <div className="mt-5"><SectionState error message={t.sections.ideas.error} /></div>
          ) : featuredIdeas.length ? (
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {featuredIdeas.map((idea) => <IdeaTile key={idea.id} idea={idea} />)}
            </div>
          ) : (
            <div className="mt-5"><SectionState message={t.sections.ideas.empty} action={t.sections.ideas.action} href="/ideas/new" /></div>
          )}
        </section>

        <section>
          <SectionHeading title={t.sections.products.title} subtitle={t.sections.products.subtitle} href="/market" viewAll={t.viewAll} />
          {queryErrors.products ? (
            <div className="mt-5"><SectionState error message={t.sections.products.error} /></div>
          ) : newProducts.length ? (
            <ul className="mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 [scrollbar-width:thin]">
              {newProducts.map((product) => (
                <li key={product.id}><ProductTile product={product} language={language} freeLabel={t.free} /></li>
              ))}
            </ul>
          ) : (
            <div className="mt-5"><SectionState message={t.sections.products.empty} action={t.sections.products.action} href="/market/new" /></div>
          )}
        </section>

        <section>
          <SectionHeading title={t.sections.videos.title} subtitle={t.sections.videos.subtitle} href="/discover" viewAll={t.viewAll} />
          {queryErrors.videos ? (
            <div className="mt-5"><SectionState error message={t.sections.videos.error} /></div>
          ) : videos.length ? (
            <ul className="mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 [scrollbar-width:thin]">
              {videos.map((video) => <li key={video.id}><VideoTile video={video} /></li>)}
            </ul>
          ) : (
            <div className="mt-5"><SectionState message={t.sections.videos.empty} action={t.sections.videos.action} href="/discover/upload" /></div>
          )}
        </section>

        <section>
          <SectionHeading title={t.sections.makers.title} subtitle={t.sections.makers.subtitle} href="/creators" viewAll={t.viewAll} />
          {queryErrors.makers ? (
            <div className="mt-5"><SectionState error message={t.sections.makers.error} /></div>
          ) : makers.length ? (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {makers.map((maker) => <MakerTile key={maker.username} maker={maker} />)}
            </div>
          ) : (
            <div className="mt-5"><SectionState message={t.sections.makers.empty} action={t.hero.primary} href="/signup" /></div>
          )}
        </section>

        <section className="card bg-studio-grid overflow-hidden p-6 sm:p-10">
          <div className="grid items-center gap-8 md:grid-cols-2">
            <div>
              <span className="tag">{t.flow.badge}</span>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">{t.flow.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-steel">{t.flow.subtitle}</p>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {t.flow.steps.map((step, index) => {
                  const Icon = STEP_ICONS[index]
                  return (
                    <Link key={step.href} href={step.href} className="rounded-xl border border-line bg-white p-4 transition-all hover:-translate-y-0.5 hover:border-ink/30 hover:shadow-soft">
                      <div className="flex items-center justify-between">
                        <Icon className="h-4 w-4 text-heat-dark" />
                        <span className="font-mono text-[11px] font-bold text-steel">{String(index + 1).padStart(2, '0')}</span>
                      </div>
                      <h3 className="mt-2 font-extrabold text-ink">{step.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-steel">{step.text}</p>
                    </Link>
                  )
                })}
              </div>
            </div>
            <Hero3D labels={t.flow.scene} />
          </div>
        </section>

        <section className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{t.trust.title}</h2>
            <p className="mt-2 text-sm text-steel">{t.trust.subtitle}</p>
            <ul className="mt-5 space-y-3">
              {t.trust.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2.5 text-sm font-medium text-ink">
                  <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{feature}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-ink">{t.trust.faqTitle}</h2>
            <div className="mt-3 space-y-2">
              {t.trust.faqs.map(([question, answer]) => (
                <details key={question} className="card rounded-2xl p-4">
                  <summary className="flex min-h-11 cursor-pointer items-center font-bold text-ink">{question}</summary>
                  <p className="mt-2 text-sm leading-relaxed text-steel">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden rounded-3xl bg-ink p-7 text-white shadow-elevated sm:p-10">
          <div className="pointer-events-none absolute -right-12 -top-12 h-64 w-64 rounded-full bg-heat/25 blur-3xl" />
          <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t.trust.ctaTitle}</h2>
              <p className="mt-2 text-sm text-white/75">{t.trust.ctaSubtitle}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/signup" className="btn-heat inline-flex min-h-11 items-center gap-2 rounded-full px-5">
                {t.trust.ctaPrimary}<ArrowRightIcon className="h-4 w-4" />
              </Link>
              <Link href="/discover" className="inline-flex min-h-11 items-center rounded-full border border-white/20 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/10">
                {t.trust.ctaSecondary}
              </Link>
            </div>
          </div>
        </section>
      </div>
    </>
  )
}

function MemberHome({ t, L, projectsT, language, profile, project, projectError, notifications, notificationsError, notificationCount, notificationCountError, unreadMessages, unreadMessagesError, ideas, ideasError, videos, videosError, makers, makersError, ideaMedia }) {
  const name = profile?.display_name || profile?.username || t.personal.defaultName
  const greeting = t.personal.greeting.replace('{name}', name)
  const tasks = Array.isArray(project?.tasks) ? project.tasks : []
  const completedTasks = tasks.filter((task) => task?.done).length
  const progress = tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0
  const suggestedMakers = makers.filter((maker) => maker.username !== profile?.username).slice(0, 4)
  const quickActions = [
    { href: '/ideas/new', label: t.personal.actions.idea, Icon: LightbulbIcon },
    { href: '/discover/upload', label: t.personal.actions.video, Icon: UploadIcon },
    { href: '/market/new', label: t.personal.actions.product, Icon: StoreIcon },
    { href: '/community', label: t.personal.actions.community, Icon: UsersIcon },
    { href: '/following', label: getServerDict().nav.following, Icon: UsersIcon },
    { href: '/creators', label: getServerDict().nav.creators, Icon: TrophyIcon },
    { href: '/studybuddy', label: L.member.studyTitle, Icon: SparklesIcon },
  ]
  const readableNotificationHref = (link) => typeof link === 'string' && link.startsWith('/') && !link.startsWith('//') ? link : null
  const notificationAmount = notificationCountError ? null : notificationCount ?? 0
  const messageAmount = unreadMessagesError ? null : unreadMessages ?? 0

  return (
    <div className="mx-auto w-full max-w-6xl space-y-10">
      <section className="relative overflow-hidden rounded-3xl bg-[#070B14] p-6 text-white shadow-elevated sm:p-10">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="lp-blob lp-blob-a -left-20 -top-24 h-72 w-72 bg-heat/30" />
          <div className="lp-blob lp-blob-b -right-16 -bottom-24 h-72 w-72 bg-indigo-600/30" />
          <div className="lp-grid absolute inset-0" />
        </div>
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-5">
          <div>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-5xl">{greeting}</h1>
            <Link href="/studybuddy" className="group mt-4 inline-flex items-center gap-2 rounded-full border border-heat/40 bg-heat/10 py-1 pl-1 pr-3 text-xs font-semibold text-heat transition-colors hover:bg-heat/20">
              <span className="rounded-full bg-heat px-2 py-0.5 text-[10px] font-black uppercase text-ink">{L.hero.newTag}</span>
              {L.hero.newText}<ArrowRightIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
          {profile?.reputation !== null && profile?.reputation !== undefined && (
            <div className="rounded-2xl border border-white/15 bg-white/5 px-4 py-3 backdrop-blur">
              <p className="text-xs font-semibold text-white/60">{t.personal.reputation}</p>
              <p className="mt-0.5 font-mono text-2xl font-extrabold text-heat">{new Intl.NumberFormat(language).format(profile.reputation)}</p>
            </div>
          )}
        </div>
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-ink">{t.personal.quickTitle}</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {quickActions.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className="card-hover flex min-h-24 items-center gap-3 rounded-2xl p-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-heat/25 text-ink"><Icon className="h-5 w-5" /></span>
              <span className="text-sm font-bold text-ink">{label}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <article className="card rounded-3xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-extrabold text-ink">{t.personal.continueTitle}</h2>
            {project && <span className="font-mono text-sm font-bold text-ink">{progress}%</span>}
          </div>
          {projectError ? (
            <p role="alert" className="mt-4 text-sm text-steel">{t.personal.dataError}</p>
          ) : project ? (
            <Link href={`/projects/${project.id}`} className="mt-4 block rounded-2xl border border-line bg-paper/60 p-4 transition-colors hover:bg-paper">
              <h3 className="truncate text-lg font-extrabold text-ink">{project.title}</h3>
              <p className="mt-1 text-xs text-steel">{t.personal.taskCount.replace('{done}', String(completedTasks)).replace('{total}', String(tasks.length))}</p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label={t.personal.progress}>
                <div className="h-full rounded-full bg-heat transition-all" style={{ width: `${progress}%` }} />
              </div>
            </Link>
          ) : (
            <div className="mt-4 rounded-2xl border border-dashed border-line bg-paper/50 p-5 text-center">
              <p className="text-sm text-steel">{t.personal.continueEmpty}</p>
              <Link href="/projects" className="btn-ghost mt-3 inline-flex min-h-11 items-center px-4">{t.personal.continueAction}</Link>
            </div>
          )}
        </article>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <article className="card rounded-3xl p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-extrabold text-ink">{t.personal.notificationsTitle}</h2>
              {notificationAmount > 0 && <span className="rounded-full bg-heat px-2.5 py-1 font-mono text-xs font-bold text-ink">{new Intl.NumberFormat(language).format(notificationAmount)}</span>}
            </div>
            {notificationsError || notificationCountError ? (
              <p role="alert" className="mt-3 text-sm text-steel">{t.personal.dataError}</p>
            ) : notifications.length ? (
              <ul className="mt-3 space-y-2">
                {notifications.map((notification) => {
                  const href = readableNotificationHref(notification.link)
                  const titleByType = {
                    project_application: projectsT.notifications.application,
                    project_application_accepted: projectsT.notifications.accepted,
                    project_application_rejected: projectsT.notifications.rejected,
                  }
                  const title = titleByType[notification.type] || notification.title
                  return (
                    <li key={notification.id} className="rounded-xl bg-paper/70 p-3">
                      {href ? <Link href={href} className="font-semibold text-ink hover:underline">{title}</Link> : <p className="font-semibold text-ink">{title}</p>}
                      {notification.body && <p className="mt-1 line-clamp-2 text-xs text-steel">{notification.body}</p>}
                    </li>
                  )
                })}
              </ul>
            ) : <p className="mt-3 text-sm text-steel">{t.personal.notificationsEmpty}</p>}
          </article>

          <article className="card rounded-3xl p-5">
            <div className="flex items-center gap-2">
              <MessageIcon className="h-4 w-4 text-heat-dark" />
              <h2 className="font-extrabold text-ink">{t.personal.messagesTitle}</h2>
            </div>
            {unreadMessagesError ? (
              <p role="alert" className="mt-3 text-sm text-steel">{t.personal.dataError}</p>
            ) : (
              <>
                <p className="mt-2 text-sm text-steel">
                  {messageAmount > 0 ? `${new Intl.NumberFormat(language).format(messageAmount)} ${pluralLabel(messageAmount, t.personal.unreadMessages, language)}` : t.personal.noUnreadMessages}
                </p>
                <Link href="/messages" className="btn-ghost mt-3 inline-flex min-h-11 items-center px-4">{t.personal.openMessages}</Link>
              </>
            )}
          </article>
        </div>
      </section>

      <section>
        <SectionHeading title={t.personal.ideasTitle} subtitle="" href="/ideas" viewAll={t.personal.openIdeas} />
        {ideasError ? <div className="mt-4"><SectionState error message={t.personal.dataError} /></div>
          : ideas.length ? <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{ideas.map((idea) => <IdeaTile key={idea.id} idea={{ ...idea, media: ideaMedia[idea.id] || [] }} />)}</div>
            : <div className="mt-4"><SectionState message={t.personal.ideasEmpty} /></div>}
      </section>

      <section>
        <SectionHeading title={t.personal.videosTitle} subtitle="" href="/discover" viewAll={t.personal.openVideos} />
        {videosError ? <div className="mt-4"><SectionState error message={t.personal.dataError} /></div>
          : videos.length ? <ul className="mt-4 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 [scrollbar-width:thin]">{videos.map((video) => <li key={video.id}><VideoTile video={video} /></li>)}</ul>
            : <div className="mt-4"><SectionState message={t.personal.videosEmpty} /></div>}
      </section>

      <section>
        <SectionHeading title={t.personal.creatorsTitle} subtitle="" href="/creators" viewAll={t.personal.openCreators} />
        {makersError ? <div className="mt-4"><SectionState error message={t.personal.dataError} /></div>
          : makers.length ? <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{makers.map((maker) => <MakerTile key={maker.username} maker={maker} />)}</div>
          : <div className="mt-4"><SectionState message={t.personal.creatorsEmpty} /></div>}
      </section>
    </div>
  )
}

export default async function Home() {
  const language = getServerLang()
  const serverDict = getServerDict()
  const t = serverDict.home
  const projectsT = serverDict.projects
  const supabase = createClient()
  const [
    authResult,
    ideaCountResult,
    productCountResult,
    makerCountResult,
    featuredIdeasResult,
    productsResult,
    trendingVideosResult,
    makersResult,
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from('ideas').select('id', { count: 'exact', head: true }).neq('status', 'published'),
    supabase.from('products').select('id', { count: 'exact', head: true }).eq('status', 'published'),
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('ideas')
      .select('id,title,description,like_count,profiles!author_id(username,badge,avatar_path)')
      .neq('status', 'published')
      .order('like_count', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(8),
    supabase.from('products')
      .select(`${PCOLS}, profiles!seller_id(username,display_name,badge,avatar_path)`)
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .limit(6),
    supabase.from('videos')
      .select('id,video_url,caption,like_count,profiles!author_id(username,badge,avatar_path)')
      .order('like_count', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(6),
    supabase.from('profiles')
      .select('username,display_name,bio,reputation,badge,avatar_path')
      .order('reputation', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(5),
  ])
  if (authResult.error && authResult.error.name !== 'AuthSessionMissingError') {
    console.error('Home query failed (auth):', authResult.error)
  }
  reportQueryError('open idea count', ideaCountResult)
  reportQueryError('published product count', productCountResult)
  reportQueryError('maker count', makerCountResult)
  reportQueryError('featured ideas', featuredIdeasResult)
  reportQueryError('new products', productsResult)
  reportQueryError('trending videos', trendingVideosResult)
  reportQueryError('active makers', makersResult)

  const user = authResult.data?.user || null
  const ideas = featuredIdeasResult.data || []
  const products = productsResult.data || []
  const videoRows = trendingVideosResult.data || []
  const makers = makersResult.data || []
  const memberPromise = user ? Promise.all([
    supabase.from('profiles').select('username,display_name,reputation,avatar_path').eq('id', user.id).maybeSingle(),
    supabase.from('project_members').select('projects!project_members_project_id_fkey(id,title,tasks,created_at,updated_at)').eq('user_id', user.id).order('created_at', { ascending: false }).limit(100),
    supabase.from('notifications').select('id,type,title,body,link,created_at').eq('user_id', user.id).is('read_at', null).order('created_at', { ascending: false }).limit(4),
    supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', user.id).is('read_at', null),
    supabase.from('messages').select('id', { count: 'exact', head: true }).eq('recipient_id', user.id).is('read_at', null),
    supabase.from('ideas').select('id,title,description,like_count,profiles!author_id(username,badge,avatar_path)').neq('status', 'published').order('created_at', { ascending: false }).limit(4),
    supabase.from('videos').select('id,video_url,caption,like_count,profiles!author_id(username,badge,avatar_path)').not('video_url', 'is', null).order('created_at', { ascending: false }).limit(4),
  ]) : Promise.resolve(null)
  const [ideaMedia, productMedia, videoMedia, memberResults] = await Promise.all([
    fetchMediaByEntity(supabase, 'idea', ideas.map((idea) => idea.id)),
    fetchMediaByEntity(supabase, 'product', products.map((product) => product.id)),
    fetchMediaByEntity(supabase, 'video', videoRows.map((video) => video.id)),
    memberPromise,
  ])
  const videos = videoRows.map((video) => ({ ...video, media: videoMedia[video.id] || [] }))

  if (!user) {
    const [videoCountResult, buildingCountResult, communityCountResult] = await Promise.all([
      supabase.from('videos').select('id', { count: 'exact', head: true }),
      supabase.from('ideas').select('id', { count: 'exact', head: true }).eq('status', 'building'),
      supabase.from('communities').select('id', { count: 'exact', head: true }),
    ])
    reportQueryError('video count', videoCountResult)
    reportQueryError('building idea count', buildingCountResult)
    reportQueryError('community count', communityCountResult)
    const countOf = (result) => (result.error ? null : result.count ?? 0)
    return (
      <div>
        <LandingHome
          t={t}
          L={getLandingDict(language)}
          language={language}
          counts={{
            ideas: countOf(ideaCountResult),
            products: countOf(productCountResult),
            makers: countOf(makerCountResult),
            videos: countOf(videoCountResult),
            building: countOf(buildingCountResult),
            communities: countOf(communityCountResult),
          }}
          ideas={ideas}
          products={products}
          videos={videos}
          makers={makers.slice(0, 4)}

          productMedia={productMedia}
          queryErrors={{
            ideas: Boolean(featuredIdeasResult.error),
            products: Boolean(productsResult.error),
            videos: Boolean(trendingVideosResult.error),
            makers: Boolean(makersResult.error),
          }}
        />
      </div>
    )
  }

  const [profileResult, memberProjectsResult, notificationsResult, notificationCountResult, unreadMessagesResult, latestIdeasResult, latestVideosResult] = memberResults
  reportQueryError('member profile', profileResult)
  reportQueryError('recent project', memberProjectsResult)
  reportQueryError('notifications', notificationsResult)
  reportQueryError('unread notifications count', notificationCountResult)
  reportQueryError('unread messages count', unreadMessagesResult)
  reportQueryError('recent member ideas', latestIdeasResult)
  reportQueryError('recent member videos', latestVideosResult)
  const memberIdeaMedia = await fetchMediaByEntity(supabase, 'idea', (latestIdeasResult.data || []).map((idea) => idea.id))
  const project = (memberProjectsResult.data || [])
    .map((membership) => membership.projects)
    .filter(Boolean)
    .sort((a, b) => Date.parse(b.updated_at || b.created_at) - Date.parse(a.updated_at || a.created_at))[0] || null

  return (
    <div className="space-y-12">
      <MemberHome
        t={t}
        L={getLandingDict(language)}
        projectsT={projectsT}
        language={language}
        profile={profileResult.data}
        project={project}
        projectError={Boolean(memberProjectsResult.error)}
        notifications={notificationsResult.data || []}
        notificationsError={Boolean(notificationsResult.error)}
        notificationCount={notificationCountResult.count}
        notificationCountError={Boolean(notificationCountResult.error)}
        unreadMessages={unreadMessagesResult.count}
        unreadMessagesError={Boolean(unreadMessagesResult.error)}
        ideas={latestIdeasResult.data || []}
        ideasError={Boolean(latestIdeasResult.error)}
        videos={latestVideosResult.data || []}
        videosError={Boolean(latestVideosResult.error)}
        makers={makers.filter((maker) => maker.username !== profileResult.data?.username).slice(0, 4)}
        makersError={Boolean(makersResult.error)}
        ideaMedia={memberIdeaMedia}
      />
    </div>
  )
}
