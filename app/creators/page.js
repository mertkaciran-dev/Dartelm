import Link from 'next/link'
import PageBanner from '@/components/PageBanner'
import { TrophyIcon } from '@/components/Icons'
import VerifiedBadge from '@/components/VerifiedBadge'
import { createClient } from '@/lib/supabase/server'
import { getCreatorLevel } from '@/lib/creator-levels'
import { getServerDict, getServerLang } from '@/lib/i18n-server'
import { getPageMetadata } from '@/lib/seo'
import AvatarFill from '@/components/AvatarFill'

export function generateMetadata() {
  return getPageMetadata('leaderboard', { path: '/creators' })
}

export default async function Leaderboard() {
  const supabase = createClient()
  const t = getServerDict().platform.leaderboard
  const lang = getServerLang()
  const { data: people = [], error } = await supabase
    .from('profiles')
    .select('username,display_name,bio,reputation,badge,avatar_path')
    .order('reputation', { ascending: false })
    .limit(50)
  if (error) console.error('Leaderboard query failed:', error)

  const top3 = people.slice(0, 3)
  const rest = people.slice(3)

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageBanner title={t.title} subtitle={t.subtitle} icon={TrophyIcon} />
      {error ? (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{t.error}</p>
      ) : people.length === 0 ? (
        <p className="card rounded-3xl p-8 text-center text-sm text-steel">{t.empty}</p>
      ) : (
        <>
          {top3.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-3">
              {top3.map((maker, index) => {
                const tier = getCreatorLevel(maker.reputation)
                const ring = index === 0 ? 'border-heat ring-2 ring-heat/25' : 'border-line'
                return (
                  <Link key={maker.username} href={`/u/${maker.username}`} className={`card-hover flex min-w-0 flex-col rounded-3xl p-5 ${ring}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`grid h-8 w-8 place-items-center rounded-full font-mono text-sm font-extrabold ${
                        index === 0 ? 'bg-heat text-ink' : index === 1 ? 'bg-ink text-white' : 'bg-paper text-ink'
                      }`}>
                        #{index + 1}
                      </span>
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${tier.cls}`}>{t.levels[tier.key]}</span>
                    </div>
                    <div className="mt-4 flex min-w-0 items-center gap-3">
                      <span className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl bg-ink text-lg font-extrabold text-heat">
                        <AvatarFill path={maker.avatar_path} letter={maker.username[0].toUpperCase()} />
                      </span>
                      <div className="min-w-0">
                      <p className="flex min-w-0 items-center gap-1.5 text-lg font-extrabold text-ink"><span className="truncate">{maker.display_name || maker.username}</span><VerifiedBadge badge={maker.badge} lang={lang} className="h-5 w-5" /></p>
                      <p className="truncate font-mono text-xs text-steel">@{maker.username}</p>
                      </div>
                    </div>
                    {maker.bio && <p className="mt-2 line-clamp-2 text-xs text-steel">{maker.bio}</p>}
                    <p className="mt-auto pt-4 font-mono text-xl font-extrabold text-ink">
                      {new Intl.NumberFormat(lang).format(maker.reputation)} <span className="text-xs font-normal text-steel">{t.points}</span>
                    </p>
                  </Link>
                )
              })}
            </div>
          )}

          {rest.length > 0 && (
            <ol className="card divide-y divide-line rounded-3xl">
              {rest.map((maker, index) => {
                const tier = getCreatorLevel(maker.reputation)
                return (
                  <li key={maker.username}>
                    <Link href={`/u/${maker.username}`} className="flex min-h-14 items-center gap-4 p-4 transition-colors hover:bg-paper/60">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-paper font-mono text-xs font-bold text-steel">
                        {index + 4}
                      </span>
                      <span className="relative grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-ink text-sm font-extrabold text-heat">
                        <AvatarFill path={maker.avatar_path} letter={maker.username[0].toUpperCase()} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <p className="flex max-w-full items-center gap-1 font-bold text-ink"><span className="truncate">{maker.display_name || maker.username}</span><VerifiedBadge badge={maker.badge} lang={lang} className="h-4 w-4" /></p>
                          <span className="truncate font-mono text-xs text-steel">@{maker.username}</span>
                          <span className={`hidden rounded-full px-2 py-0.5 text-[10px] font-bold sm:inline-block ${tier.cls}`}>{t.levels[tier.key]}</span>
                        </div>
                        {maker.bio && <p className="truncate text-xs text-steel">{maker.bio}</p>}
                      </div>
                      <span className="shrink-0 font-mono text-base font-extrabold text-ink">{new Intl.NumberFormat(lang).format(maker.reputation)}</span>
                    </Link>
                  </li>
                )
              })}
            </ol>
          )}
        </>
      )}
    </div>
  )
}
