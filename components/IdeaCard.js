import Link from 'next/link'
import { getServerDict, getServerLang } from '@/lib/i18n-server'
import { HeartIcon } from './Icons'
import MediaCarousel from './MediaCarousel'
import VerifiedBadge from './VerifiedBadge'
import AvatarFill from '@/components/AvatarFill'

const STATUS_MAP = {
  open: 'bg-emerald-500',
  building: 'bg-heat',
  shipped: 'bg-sky-500',
}

export default function IdeaCard({ idea, compact = false }) {
  const p = idea.profiles
  const dict = getServerDict()
  const t = dict.ideas
  const status = t.statuses[idea.status] ? idea.status : 'open'

  return (
    <article className="card-hover flex h-full flex-col p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-steel">
        <div className="flex items-center gap-2">
          <span className="tag">{t.categories[idea.category] || idea.category}</span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-2.5 py-0.5 font-medium text-ink">
            <span className={`h-1.5 w-1.5 rounded-full ${STATUS_MAP[status]}`} />
            {t.statuses[status]}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-paper px-2.5 py-0.5 font-mono font-semibold text-ink">
          <HeartIcon filled={idea.like_count > 0} className={`h-3.5 w-3.5 ${idea.like_count > 0 ? 'text-heat-dark' : 'text-steel'}`} />
          <span className="count-metric">{idea.like_count}</span>
        </span>
      </div>

      <h2 className={`mt-3 font-extrabold tracking-tight text-ink ${compact ? 'text-base' : 'text-lg'}`}>
        <Link href={`/ideas/${idea.id}`} className="hover:underline decoration-heat decoration-2 underline-offset-4">
          {idea.title}
        </Link>
      </h2>
      <p className="mt-1.5 line-clamp-2 flex-1 text-sm leading-relaxed text-steel">{idea.description}</p>
      <MediaCarousel images={idea.media} className="mt-4 aspect-[16/9]" />

      <div className="mt-4 flex items-center justify-between border-t border-line/70 pt-3 text-xs text-steel">
        {p ? (
          <Link href={`/u/${p.username}`} className="inline-flex items-center gap-1.5 font-medium text-ink hover:underline">
            <span className="relative overflow-hidden grid h-5 w-5 place-items-center rounded-full bg-ink text-[10px] font-bold text-heat">
              <AvatarFill path={p?.avatar_path} letter={p.username[0].toUpperCase()} />
            </span>
            @{p.username}
            <VerifiedBadge badge={p.badge} lang={getServerLang()} className="h-3.5 w-3.5" />
          </Link>
        ) : <span />}
        <Link href={`/ideas/${idea.id}`} className="font-semibold text-ink hover:underline">
          {t.card.inspect}
        </Link>
      </div>
    </article>
  )
}
