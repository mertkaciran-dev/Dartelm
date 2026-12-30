// The public home page for signed-out visitors (app/page.js renders it). Every number and list here comes from real data.
import Link from 'next/link'
import VerifiedBadge from '@/components/VerifiedBadge'
import { badgeLabel } from '@/lib/badge-labels'
import Reveal from '@/components/Reveal'
import StudyBuddyDemo from './StudyBuddyDemo'
import { formatMoney } from '@/lib/format'
import {
  ArrowRightIcon, CheckIcon, CompassIcon, FolderIcon, HeartIcon,
  LightbulbIcon, MessageIcon, PlusIcon, SearchIcon, SparklesIcon, StoreIcon, UsersIcon
} from '@/components/Icons'
import AvatarFill from '@/components/AvatarFill'

const STEP_ICONS = [CompassIcon, LightbulbIcon, FolderIcon, StoreIcon]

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

const BENTO_LINKS = {
  ideas: '/ideas', team: '/find-team', studio: '/projects', buddy: '/studybuddy',
  discover: '/discover', market: '/market', communities: '/communities', badges: '/creators', palette: '/search',
}
const STEP_LINKS = ['/discover', '/ideas', '/find-team', '/market']

function Eyebrow({ children, dark = false }) {
  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] ${dark ? 'border-white/15 bg-white/5 text-heat' : 'border-heat/40 bg-heat/10 text-heat-dark'}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-heat" aria-hidden="true" />{children}
    </span>
  )
}

function BentoTile({ href, title, text, className = '', dark = false, badge, open, children }) {
  return (
    <Link
      href={href}
      className={`group relative flex flex-col overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-heat ${dark ? 'border-white/10 bg-[#0B1220] text-white hover:shadow-[0_30px_60px_-20px_rgba(227,167,47,0.45)]' : 'border-line bg-white text-ink shadow-soft hover:border-ink/25 hover:shadow-elevated'} ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-xl font-extrabold tracking-tight">{title}</h3>
        {badge && <span className="shrink-0 rounded-full bg-heat px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-ink">{badge}</span>}
      </div>
      <p className={`mt-2 max-w-md text-sm leading-relaxed ${dark ? 'text-white/70' : 'text-steel'}`}>{text}</p>
      {children && <div className="relative mt-6 flex-1">{children}</div>}
      <span className={`mt-5 inline-flex items-center gap-1 text-sm font-bold ${dark ? 'text-heat' : 'text-ink'}`}>
        {open}<ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-1" />
      </span>
    </Link>
  )
}

function CodeLine({ indent = 0, parts }) {
  return (
    <div className="whitespace-nowrap" style={{ paddingLeft: `${indent * 14}px` }}>
      {parts.map(([cls, text], index) => <span key={index} className={cls}>{text}</span>)}
    </div>
  )
}

function StudioVisual({ compact = false }) {
  return (
    <div className={`grid overflow-hidden rounded-2xl border border-white/10 bg-[#0B1220] text-left ${compact ? '' : 'sm:grid-cols-[1.25fr_1fr]'}`} aria-hidden="true">
      <div className="p-4 font-mono text-[11px] leading-6 text-white/80 sm:text-xs">
        <div className="mb-3 flex gap-1.5">
          <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] text-white">index.html</span>
          <span className="rounded-md px-2 py-0.5 text-[10px] text-white/45">style.css</span>
          <span className="rounded-md px-2 py-0.5 text-[10px] text-white/45">app.js</span>
        </div>
        <CodeLine parts={[['text-sky-300', '<section '], ['text-heat', 'class'], ['text-white/60', '="'], ['text-emerald-300', 'hero'], ['text-white/60', '">']]} />
        <CodeLine indent={1} parts={[['text-sky-300', '<h1>'], ['text-white', 'Ship it together'], ['text-sky-300', '</h1>']]} />
        <CodeLine indent={1} parts={[['text-sky-300', '<button>'], ['text-white', 'Join beta'], ['text-sky-300', '</button>']]} />
        <CodeLine parts={[['text-sky-300', '</section>']]} />
        <div className="lp-caret text-white/40">{'// '}</div>
      </div>
      {!compact && (
        <div className="hidden border-l border-white/10 bg-gradient-to-br from-[#FFF7E6] to-white p-4 sm:block">
          <div className="h-2 w-10 rounded-full bg-ink/80" />
          <p className="mt-4 text-sm font-black leading-tight text-ink">Ship it together</p>
          <div className="mt-2 h-1.5 w-24 rounded-full bg-ink/15" />
          <div className="mt-1.5 h-1.5 w-16 rounded-full bg-ink/15" />
          <span className="mt-4 inline-block rounded-lg bg-heat px-3 py-1.5 text-[11px] font-bold text-ink">Join beta</span>
        </div>
      )}
    </div>
  )
}

function LandingIdeaCard({ idea, index }) {
  return (
    <Reveal delay={index * 80} className="h-full">
      <article className="lp-card flex h-full min-h-52 flex-col p-6">
        <span className="font-mono text-xs font-bold text-heat-dark">#{String(index + 1).padStart(2, '0')}</span>
        <h3 className="mt-2 line-clamp-2 text-lg font-extrabold leading-snug text-ink">
          <Link href={`/ideas/${idea.id}`} className="after:absolute after:inset-0 hover:underline decoration-heat decoration-2 underline-offset-4">{idea.title}</Link>
        </h3>
        <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-steel">{idea.description}</p>
        <div className="mt-5 flex items-center justify-between gap-2 border-t border-line pt-4">
          {idea.profiles?.username ? (
            <span className="inline-flex min-w-0 items-center gap-1 truncate text-xs font-semibold text-ink">@{idea.profiles.username}<VerifiedBadge badge={idea.profiles.badge} className="h-3.5 w-3.5" /></span>
          ) : <span />}
          {idea.like_count > 0 && (
            <span className="count-metric inline-flex shrink-0 items-center gap-1 rounded-full bg-paper px-2.5 py-1 font-mono text-xs font-bold text-ink">
              <HeartIcon filled className="h-3.5 w-3.5 text-heat-dark" />{idea.like_count}
            </span>
          )}
        </div>
      </article>
    </Reveal>
  )
}

export default function LandingHome({ t, L, language, counts, ideas, products, videos, makers, productMedia, queryErrors }) {
  const nf = new Intl.NumberFormat(language)
  const statItems = [
    { count: counts.ideas, labels: L.stats.ideas },
    { count: counts.videos, labels: L.stats.videos },
    { count: counts.building, labels: L.stats.building },
    { count: counts.communities, labels: L.stats.communities },
  ].filter((item) => item.count !== null && item.count > 0)
  const topIdea = ideas[0] || null
  const official = makers.find((maker) => maker.badge) || makers[0] || null
  const newProducts = products.map((product) => ({ ...product, media: productMedia[product.id] || [] }))
  const marqueeIdeas = ideas.length ? [...ideas, ...ideas] : []
  const B = L.bento

  return (
    <div className="-mt-8">
      {/* HERO */}
      <section className="lp-bleed overflow-hidden bg-[#070B14] text-white">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="lp-blob lp-blob-a -left-32 -top-24 h-[28rem] w-[28rem] bg-heat/30" />
          <div className="lp-blob lp-blob-b right-[-10rem] top-24 h-[32rem] w-[32rem] bg-indigo-600/25" />
          <div className="lp-blob lp-blob-a bottom-[-14rem] left-1/3 h-[26rem] w-[26rem] bg-orange-600/20" />
          <div className="lp-grid absolute inset-0" />
        </div>
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:pb-28 lg:pt-24">
          <div className="text-center lg:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 lg:justify-start">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/80 backdrop-blur">
                <span className="relative flex h-2 w-2"><span className="lp-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" /></span>
                {L.hero.beta}
              </span>
              <Link href="/studybuddy" className="group inline-flex items-center gap-2 rounded-full border border-heat/40 bg-heat/10 py-1 pl-1 pr-3 text-xs font-semibold text-heat transition-colors hover:bg-heat/20">
                <span className="rounded-full bg-heat px-2 py-0.5 text-[10px] font-black uppercase text-ink">{L.hero.newTag}</span>
                {L.hero.newText}<ArrowRightIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
            <h1 className="mx-auto mt-7 max-w-3xl text-[2.6rem] font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-6xl lg:mx-0 lg:text-[4.4rem]">
              <span className="block text-white">{L.hero.titleA}</span>
              <span className="lp-gradient-text block pb-2">{L.hero.titleB}</span>
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-white/70 sm:text-lg lg:mx-0">{L.hero.subtitle}</p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
              <Link href="/signup" className="lp-glow-btn group inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-heat px-7 text-base font-extrabold text-ink transition-transform hover:scale-[1.03] active:scale-[0.98]">
                {L.hero.primary}<ArrowRightIcon className="h-5 w-5 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link href="/ideas" className="inline-flex min-h-14 items-center justify-center rounded-full border border-white/20 bg-white/5 px-7 text-base font-bold text-white backdrop-blur transition-colors hover:bg-white/15">
                {L.hero.secondary}
              </Link>
            </div>
            {statItems.length > 0 && (
              <div className="mt-10">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/45">{L.hero.live}</p>
                <dl className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-center lg:justify-start">
                  {statItems.map((item, index) => (
                    <div key={index} className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left backdrop-blur">
                      <dt className="sr-only">{pluralLabel(item.count, item.labels, language)}</dt>
                      <dd className="flex items-baseline gap-2">
                        <span className="font-mono text-2xl font-extrabold text-heat">{nf.format(item.count)}</span>
                        <span className="text-xs font-semibold text-white/70">{pluralLabel(item.count, item.labels, language)}</span>
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>

          {/* Product visual */}
          <div className="relative mx-auto w-full max-w-lg" aria-hidden="true">
            <div className="absolute -inset-10 rounded-full bg-heat/20 blur-3xl" />
            <div className="lp-float relative rounded-[1.75rem] border border-white/15 bg-white/[0.06] p-2 shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9)] backdrop-blur-xl">
              <div className="flex items-center gap-2 rounded-t-[1.3rem] bg-black/40 px-4 py-3">
                <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F57]" /><span className="h-2.5 w-2.5 rounded-full bg-[#FEBC2E]" /><span className="h-2.5 w-2.5 rounded-full bg-[#28C840]" />
                <span className="ml-3 flex-1 truncate rounded-md bg-white/5 px-3 py-1 font-mono text-[10px] text-white/50">{L.mock.url}</span>
              </div>
              <div className="space-y-3 rounded-b-[1.3rem] bg-[#0A0F1C] p-3 sm:p-4">
                {topIdea && (
                  <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-heat"><LightbulbIcon className="h-3.5 w-3.5" />{L.mock.topIdea}</span>
                      {topIdea.like_count > 0 && <span className="count-metric inline-flex items-center gap-1 font-mono text-[11px] text-white/60"><HeartIcon filled className="h-3 w-3 text-heat" />{topIdea.like_count}</span>}
                    </div>
                    <p className="mt-2 line-clamp-2 text-sm font-bold text-white">{topIdea.title}</p>
                    {topIdea.profiles?.username && <p className="mt-2 inline-flex items-center gap-1 text-[11px] text-white/55">@{topIdea.profiles.username}<VerifiedBadge badge={topIdea.profiles.badge} className="h-3 w-3" /></p>}
                  </div>
                )}
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/50"><FolderIcon className="h-3.5 w-3.5" />{L.mock.studio}</p>
                  <StudioVisual compact />
                </div>
                <div className="rounded-2xl border border-heat/25 bg-heat/[0.07] p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-heat"><SparklesIcon className="h-3.5 w-3.5" />StudyBuddy AI</p>
                  <p className="mt-2 ml-auto w-fit max-w-[90%] rounded-xl rounded-br-sm bg-white/10 px-3 py-1.5 text-[11px] text-white">{L.mock.buddyQ}</p>
                  <p className="mt-1.5 max-w-[92%] rounded-xl rounded-tl-sm bg-black/30 px-3 py-1.5 text-[11px] leading-relaxed text-white/80">{L.mock.buddyA}</p>
                </div>
              </div>
            </div>
            <div className="lp-float-late absolute -bottom-7 -left-6 hidden rounded-2xl border border-white/15 bg-[#111827]/90 px-4 py-3 shadow-2xl backdrop-blur sm:block">
              <p className="flex items-center gap-2 text-xs font-bold text-white"><span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-500/20 text-emerald-300"><CheckIcon className="h-3.5 w-3.5" /></span>{L.mock.launch}</p>
            </div>
            {official?.username && (
              <div className="lp-float absolute -right-4 -top-5 hidden items-center gap-2 rounded-2xl border border-white/15 bg-[#111827]/90 px-3 py-2 shadow-2xl backdrop-blur sm:flex">
                <span className="relative grid h-8 w-8 place-items-center overflow-hidden rounded-full bg-ink text-xs font-extrabold text-heat ring-2 ring-heat/60">
                  <AvatarFill path={official.avatar_path} letter={official.username[0]?.toUpperCase()} />
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-white">@{official.username}<VerifiedBadge badge={official.badge} className="h-3.5 w-3.5" /></span>
              </div>
            )}
          </div>
        </div>

        {/* Marquee of real open ideas */}
        {marqueeIdeas.length > 0 && (
          <div className="relative border-t border-white/10 bg-black/30 py-4">
            <p className="sr-only">{L.marquee}</p>
            <div className="lp-fade-x overflow-hidden">
              <ul className="lp-marquee">
                {marqueeIdeas.map((idea, index) => (
                  <li key={`${idea.id}-${index}`} className="pr-3" aria-hidden={index >= ideas.length ? 'true' : undefined}>
                    <Link href={`/ideas/${idea.id}`} tabIndex={index >= ideas.length ? -1 : undefined} className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-semibold text-white/80 transition-colors hover:border-heat/50 hover:text-white">
                      <span className="h-1.5 w-1.5 rounded-full bg-heat" aria-hidden="true" />{idea.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>

      <div className="mx-auto w-full max-w-6xl space-y-24 pt-20 sm:space-y-28 sm:pt-24">
        {/* HOW IT WORKS */}
        <section>
          <Reveal className="mx-auto max-w-2xl text-center">
            <Eyebrow>{L.steps.eyebrow}</Eyebrow>
            <h2 className="mt-4 text-3xl font-extrabold tracking-[-0.02em] text-ink sm:text-5xl">{L.steps.title}</h2>
            <p className="mt-3 text-base text-steel sm:text-lg">{L.steps.subtitle}</p>
          </Reveal>
          <div className="relative mt-12">
            <div className="lp-line absolute left-[12%] right-[12%] top-7 hidden h-px lg:block" aria-hidden="true" />
            <ol className="relative grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {L.steps.items.map((step, index) => {
                const Icon = STEP_ICONS[index]
                return (
                  <li key={step.title}>
                    <Reveal delay={index * 110} className="h-full">
                      <Link href={STEP_LINKS[index]} className="lp-card group flex h-full flex-col p-6">
                        <span className="relative grid h-14 w-14 place-items-center rounded-2xl bg-ink text-heat shadow-lg transition-transform group-hover:-rotate-6">
                          <Icon className="h-6 w-6" />
                          <span className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-heat font-mono text-[11px] font-black text-ink">{index + 1}</span>
                        </span>
                        <h3 className="mt-5 text-lg font-extrabold text-ink">{step.title}</h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-steel">{step.text}</p>
                      </Link>
                    </Reveal>
                  </li>
                )
              })}
            </ol>
          </div>
        </section>

        {/* BENTO */}
        <section>
          <Reveal className="max-w-3xl">
            <Eyebrow>{B.eyebrow}</Eyebrow>
            <h2 className="mt-4 text-3xl font-extrabold tracking-[-0.02em] text-ink sm:text-5xl">{B.title}</h2>
            <p className="mt-3 text-base text-steel sm:text-lg">{B.subtitle}</p>
          </Reveal>
          <div className="mt-10 grid gap-4 md:grid-cols-6">
            <BentoTile href={BENTO_LINKS.ideas} title={B.ideas.title} text={B.ideas.text} open={B.open} className="md:col-span-3">
              <div className="space-y-2" aria-hidden="true">
                {(ideas.length ? ideas.slice(0, 3) : [{ id: 'a', title: '…' }]).map((idea, index) => (
                  <div key={idea.id} className="flex items-center gap-3 rounded-xl border border-line bg-paper/70 px-3 py-2.5 transition-transform duration-300 group-hover:translate-x-1" style={{ transitionDelay: `${index * 60}ms` }}>
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-heat/25 text-ink"><LightbulbIcon className="h-3.5 w-3.5" /></span>
                    <span className="truncate text-sm font-semibold text-ink">{idea.title}</span>
                  </div>
                ))}
              </div>
            </BentoTile>
            <BentoTile href={BENTO_LINKS.buddy} title={B.buddy.title} text={B.buddy.text} open={B.open} badge={B.newTag} dark className="md:col-span-3">
              <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-heat/30 blur-3xl" aria-hidden="true" />
              <div className="relative space-y-2" aria-hidden="true">
                <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-white/10 px-3 py-2 text-xs text-white">{L.mock.buddyQ}</p>
                <p className="max-w-[90%] rounded-2xl rounded-tl-md bg-heat/15 px-3 py-2 text-xs leading-relaxed text-white/90 ring-1 ring-heat/30">{L.mock.buddyA}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {L.buddy.tabs.map((tab) => <span key={tab} className="rounded-full border border-white/15 px-2.5 py-1 text-[11px] font-semibold text-white/70">{tab}</span>)}
                </div>
              </div>
            </BentoTile>
            <BentoTile href={BENTO_LINKS.studio} title={B.studio.title} text={B.studio.text} open={B.open} className="md:col-span-4">
              <StudioVisual />
            </BentoTile>
            <BentoTile href={BENTO_LINKS.team} title={B.team.title} text={B.team.text} open={B.open} className="md:col-span-2">
              <div className="flex items-center" aria-hidden="true">
                {['bg-heat', 'bg-sky-400', 'bg-emerald-400', 'bg-violet-400'].map((color, index) => (
                  <span key={color} className={`-ml-2 grid h-12 w-12 place-items-center rounded-full border-4 border-white ${color} text-ink shadow-soft first:ml-0`} style={{ zIndex: 5 - index }}>
                    <UsersIcon className="h-5 w-5" />
                  </span>
                ))}
                <span className="-ml-2 grid h-12 w-12 place-items-center rounded-full border-4 border-white bg-ink text-lg font-black text-heat">+</span>
              </div>
            </BentoTile>
            <BentoTile href={BENTO_LINKS.discover} title={B.discover.title} text={B.discover.text} open={B.open} className="md:col-span-2">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-ink text-heat" aria-hidden="true"><CompassIcon className="h-6 w-6" /></span>
            </BentoTile>
            <BentoTile href={BENTO_LINKS.market} title={B.market.title} text={B.market.text} open={B.open} className="md:col-span-2">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-ink text-heat" aria-hidden="true"><StoreIcon className="h-6 w-6" /></span>
            </BentoTile>
            <BentoTile href={BENTO_LINKS.communities} title={B.communities.title} text={B.communities.text} open={B.open} className="md:col-span-2">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-ink text-heat" aria-hidden="true"><MessageIcon className="h-6 w-6" /></span>
            </BentoTile>
            <BentoTile href={BENTO_LINKS.badges} title={B.badges.title} text={B.badges.text} open={B.open} className="md:col-span-3">
              <div className="flex items-end gap-3" aria-hidden="true">
                {[['h-16', 2], ['h-24', 1], ['h-12', 3]].map(([height, place]) => (
                  <div key={place} className="flex flex-1 flex-col items-center gap-2">
                    <span className="font-mono text-xs font-bold text-steel">#{place}</span>
                    <div className={`w-full rounded-t-xl ${height} ${place === 1 ? 'bg-gradient-to-t from-heat-dark to-heat' : 'bg-paper'}`} />
                  </div>
                ))}
                <div className="flex flex-col gap-2 pb-1">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[11px] font-bold text-ink"><VerifiedBadge badge="official" className="h-3.5 w-3.5" />{badgeLabel('official', language, true)}</span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[11px] font-bold text-ink"><VerifiedBadge badge="verified" className="h-3.5 w-3.5" />{badgeLabel('verified', language, true)}</span>
                </div>
              </div>
            </BentoTile>
            <BentoTile href={BENTO_LINKS.palette} title={B.palette.title} text={B.palette.text} open={B.open} className="md:col-span-3">
              <div className="rounded-2xl border border-line bg-paper/70 p-3" aria-hidden="true">
                <div className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 shadow-soft">
                  <SearchIcon className="h-4 w-4 text-steel" />
                  <span className="lp-caret text-sm text-steel">Study</span>
                  <span className="ml-auto flex gap-1"><kbd className="rounded-md border border-line bg-paper px-1.5 font-mono text-[11px] text-ink">⌘</kbd><kbd className="rounded-md border border-line bg-paper px-1.5 font-mono text-[11px] text-ink">K</kbd></span>
                </div>
                <div className="mt-2 flex items-center gap-2 rounded-xl bg-heat/15 px-3 py-2 text-sm font-semibold text-ink"><SparklesIcon className="h-4 w-4" />StudyBuddy AI</div>
                <div className="mt-1 flex items-center gap-2 px-3 py-2 text-sm text-steel"><FolderIcon className="h-4 w-4" />{B.studio.title}</div>
              </div>
            </BentoTile>
          </div>
        </section>
      </div>

      {/* STUDYBUDDY SPOTLIGHT */}
      <section className="lp-bleed mt-24 overflow-hidden bg-[#070B14] py-20 text-white sm:mt-28 sm:py-28">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="lp-blob lp-blob-b -right-20 top-0 h-[26rem] w-[26rem] bg-heat/25" />
          <div className="lp-blob lp-blob-a -left-24 bottom-0 h-[22rem] w-[22rem] bg-indigo-600/25" />
          <div className="lp-grid absolute inset-0" />
        </div>
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
          <Reveal>
            <Eyebrow dark>{L.buddy.eyebrow}</Eyebrow>
            <h2 className="mt-4 text-3xl font-extrabold tracking-[-0.02em] sm:text-5xl">{L.buddy.title}</h2>
            <p className="mt-4 text-base leading-relaxed text-white/70 sm:text-lg">{L.buddy.subtitle}</p>
            <div className="mt-6 grid grid-cols-2 gap-2 sm:max-w-md">
              {L.buddy.tabs.map((tab, index) => (
                <span key={tab} className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm font-semibold text-white/85">
                  <span className="grid h-6 w-6 place-items-center rounded-lg bg-heat/20 font-mono text-[11px] font-black text-heat">{index + 1}</span>{tab}
                </span>
              ))}
            </div>
            <Link href="/studybuddy" className="lp-glow-btn group mt-8 inline-flex min-h-14 items-center gap-2 rounded-full bg-heat px-7 text-base font-extrabold text-ink transition-transform hover:scale-[1.03]">
              <SparklesIcon className="h-5 w-5" />{L.buddy.cta}<ArrowRightIcon className="h-5 w-5 transition-transform group-hover:translate-x-1" />
            </Link>
            <p className="mt-3 text-xs text-white/45">{L.buddy.note}</p>
          </Reveal>
          <Reveal delay={150}>
            <StudyBuddyDemo t={L.buddy} />
          </Reveal>
        </div>
      </section>

      <div className="mx-auto w-full max-w-6xl space-y-24 pt-24 sm:space-y-28 sm:pt-28">
        {/* LIVE FROM THE COMMUNITY */}
        <section className="space-y-14">
          <Reveal className="max-w-3xl">
            <Eyebrow>{L.live.eyebrow}</Eyebrow>
            <h2 className="mt-4 text-3xl font-extrabold tracking-[-0.02em] text-ink sm:text-5xl">{L.live.title}</h2>
          </Reveal>

          <div>
            <SectionHeading title={L.live.ideas} href="/ideas" viewAll={L.live.viewAll} />
            {queryErrors.ideas ? (
              <div className="mt-5"><SectionState error message={L.live.error} /></div>
            ) : ideas.length ? (
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {ideas.slice(0, 6).map((idea, index) => <LandingIdeaCard key={idea.id} idea={idea} index={index} />)}
              </div>
            ) : (
              <div className="mt-5"><SectionState message={L.live.emptyIdeas} action={L.live.shareIdea} href="/ideas/new" /></div>
            )}
          </div>

          <div>
            <SectionHeading title={L.live.videos} href="/discover" viewAll={L.live.viewAll} />
            {queryErrors.videos ? (
              <div className="mt-5"><SectionState error message={L.live.error} /></div>
            ) : videos.length ? (
              <ul className="mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 [scrollbar-width:thin]">
                {videos.map((video) => <li key={video.id}><VideoTile video={video} /></li>)}
              </ul>
            ) : (
              <div className="mt-5"><SectionState message={L.live.emptyVideos} action={L.live.uploadVideo} href="/discover/upload" /></div>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <SectionHeading title={L.live.makers} href="/creators" viewAll={L.live.viewAll} />
              {queryErrors.makers ? (
                <div className="mt-5"><SectionState error message={L.live.error} /></div>
              ) : makers.length ? (
                <div className="mt-6 grid gap-3">
                  {makers.slice(0, 3).map((maker) => <MakerTile key={maker.username} maker={maker} />)}
                  <Link href="/signup" className="flex min-h-16 items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line text-sm font-bold text-steel transition-colors hover:border-heat hover:text-ink">
                    <PlusIcon className="h-4 w-4" />{L.live.emptyMakers}
                  </Link>
                </div>
              ) : (
                <div className="mt-5"><SectionState message={L.live.emptyMakers} action={L.hero.primary} href="/signup" /></div>
              )}
            </div>
            <div>
              {newProducts.length ? (
                <>
                  <SectionHeading title={L.live.products} href="/market" viewAll={L.live.viewAll} />
                  <ul className="mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 [scrollbar-width:thin]">
                    {newProducts.map((product) => <li key={product.id}><ProductTile product={product} language={language} freeLabel={t.free} /></li>)}
                  </ul>
                </>
              ) : (
                <Link href="/market/new" className="group relative flex h-full min-h-64 flex-col justify-end overflow-hidden rounded-3xl bg-ink p-7 text-white shadow-elevated">
                  <div className="pointer-events-none absolute -right-10 -top-10 h-56 w-56 rounded-full bg-heat/30 blur-3xl" aria-hidden="true" />
                  <StoreIcon className="absolute right-7 top-7 h-14 w-14 text-heat/80 transition-transform duration-500 group-hover:-rotate-12 group-hover:scale-110" />
                  <h3 className="relative max-w-sm text-2xl font-extrabold tracking-tight">{L.live.marketEmptyTitle}</h3>
                  <p className="relative mt-2 max-w-md text-sm text-white/70">{L.live.marketEmptyText}</p>
                  <span className="relative mt-5 inline-flex w-fit items-center gap-2 rounded-full bg-heat px-5 py-2.5 text-sm font-extrabold text-ink">{L.live.marketEmptyCta}<ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* CALM SOCIAL */}
        <section className="relative overflow-hidden rounded-[2rem] border border-line bg-white p-6 shadow-soft sm:p-12">
          <div className="lp-grid-light pointer-events-none absolute inset-0" aria-hidden="true" />
          <Reveal className="relative max-w-2xl">
            <Eyebrow>{L.calm.eyebrow}</Eyebrow>
            <h2 className="mt-4 text-3xl font-extrabold tracking-[-0.02em] text-ink sm:text-4xl">{L.calm.title}</h2>
          </Reveal>
          <div className="relative mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {L.calm.items.map((item, index) => (
              <Reveal key={item.title} delay={index * 90}>
                <div className="h-full rounded-2xl border border-line bg-paper/60 p-5">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-ink font-mono text-xs font-black text-heat">{String(index + 1).padStart(2, '0')}</span>
                  <h3 className="mt-4 font-extrabold text-ink">{item.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-steel">{item.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <Reveal>
            <h2 className="text-3xl font-extrabold tracking-[-0.02em] text-ink sm:text-4xl">{L.faq.title}</h2>
          </Reveal>
          <div className="space-y-3">
            {L.faq.items.map(([question, answer]) => (
              <details key={question} className="group rounded-2xl border border-line bg-white p-5 shadow-soft open:shadow-elevated">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 font-bold text-ink [&::-webkit-details-marker]:hidden">
                  {question}
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-paper text-lg font-black transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-steel">{answer}</p>
              </details>
            ))}
          </div>
        </section>

        {/* FINAL CTA */}
        <section className="relative overflow-hidden rounded-[2rem] bg-[#070B14] px-6 py-16 text-center text-white shadow-elevated sm:px-12 sm:py-20">
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div className="lp-blob lp-blob-a left-[calc(50%-10rem)] top-[calc(50%-10rem)] h-80 w-80 bg-heat/35" />
            <div className="lp-grid absolute inset-0" />
          </div>
          <div className="relative">
            <h2 className="mx-auto max-w-3xl text-3xl font-extrabold tracking-[-0.02em] sm:text-5xl">{L.cta.title}</h2>
            <p className="mx-auto mt-4 max-w-xl text-base text-white/70 sm:text-lg">{L.cta.subtitle}</p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/signup" className="lp-glow-btn group inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-heat px-7 text-base font-extrabold text-ink transition-transform hover:scale-[1.03]">
                {L.cta.primary}<ArrowRightIcon className="h-5 w-5 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link href="/discover" className="inline-flex min-h-14 items-center justify-center rounded-full border border-white/20 bg-white/5 px-7 text-base font-bold text-white transition-colors hover:bg-white/15">
                {L.cta.secondary}
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
