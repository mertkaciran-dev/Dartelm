import Link from 'next/link'
import { prodLabel } from '@/lib/categories'
import { money } from '@/lib/format'
import MediaCarousel from './MediaCarousel'
import VerifiedBadge from './VerifiedBadge'
import { useLang } from './LanguageProvider'
import AvatarFill from '@/components/AvatarFill'

export default function ProductCard({ p }) {
  const { t: dict, lang } = useLang()
  const t = dict.market
  return (
    <article className="card-hover group flex h-full min-w-0 flex-col p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="tag">{t.categories[p.category] || prodLabel(p.category)}</span>
        <span className="text-[11px] font-medium text-steel">{t.licenses[p.license] || t.licenses.standard}</span>
      </div>
      {p.product_type && <p className="mt-2 text-[11px] font-semibold text-steel">{t.productTypes[p.product_type]}</p>}

      <h3 className="mt-3 text-lg font-extrabold tracking-tight text-ink group-hover:underline decoration-heat decoration-2 underline-offset-4">
        <Link href={`/market/${p.id}`} className="break-words [overflow-wrap:anywhere]">{p.title}</Link>
      </h3>
      <MediaCarousel images={p.media} className="mt-3 aspect-[16/9]" />
      <p className="mt-1.5 line-clamp-2 flex-1 break-words text-sm leading-relaxed text-steel [overflow-wrap:anywhere]">{p.description}</p>

      <div className="mt-5 flex items-center justify-between border-t border-line/80 pt-3.5">
        {p.profiles ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-steel">
            <span className="relative overflow-hidden grid h-5 w-5 place-items-center rounded-full bg-ink text-[10px] font-bold text-heat">
              <AvatarFill path={p.profiles?.avatar_path} letter={p.profiles.username[0].toUpperCase()} />
            </span>
            @{p.profiles.username}
            <VerifiedBadge badge={p.profiles.badge} className="h-3.5 w-3.5" />
          </span>
        ) : <span />}
        <Link href={`/market/${p.id}`} className={`font-mono text-base font-extrabold ${p.price_cents === 0 ? 'text-emerald-600' : 'text-ink'}`}>
          {money(p.price_cents, p.currency, lang, t.detail.freePrice)}
        </Link>
      </div>
    </article>
  )
}
