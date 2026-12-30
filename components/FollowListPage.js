import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getServerDict, getServerLang } from '@/lib/i18n-server'
import AvatarFill from '@/components/AvatarFill'
import VerifiedBadge from '@/components/VerifiedBadge'
import FollowButton from '@/components/FollowButton'
import { UsersIcon } from '@/components/Icons'

const PROFILE_COLS = 'id,username,display_name,bio,badge,avatar_path'

// mode: 'followers' (people following this user) or 'following' (people this user follows)
export default async function FollowListPage({ username, mode }) {
  const dict = getServerDict()
  const pm = dict.profileMedia
  const lang = getServerLang()
  const supabase = createClient()
  const [{ data: { user } }, { data: profile }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from('profiles').select('id,username,display_name').eq('username', username).maybeSingle(),
  ])
  if (!profile) notFound()

  const followers = mode === 'followers'
  const relation = followers ? 'profiles!follows_follower_id_fkey' : 'profiles!follows_following_id_fkey'
  const { data: rows, error } = await supabase
    .from('follows')
    .select(`created_at, person:${relation}(${PROFILE_COLS})`)
    .eq(followers ? 'following_id' : 'follower_id', profile.id)
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) console.error('Follow list query failed:', error)
  const people = (rows || []).map((row) => row.person).filter(Boolean)

  let followingIds = new Set()
  if (user && people.length) {
    const { data: mine, error: mineError } = await supabase
      .from('follows')
      .select('following_id')
      .eq('follower_id', user.id)
      .in('following_id', people.map((p) => p.id))
    if (mineError) console.error('Own follow status query failed:', mineError)
    followingIds = new Set((mine || []).map((row) => row.following_id))
  }

  const name = profile.display_name || `@${profile.username}`
  const title = (followers ? pm.followersTitle : pm.followingTitle).replace('{name}', name)
  const base = `/u/${encodeURIComponent(profile.username)}`

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-white shadow-sm ring-1 ring-line/60">
            <UsersIcon className="h-5 w-5 text-heat-dark" />
          </span>
          <span className="break-words">{title}</span>
        </h1>
        <Link href={base} className="btn-ghost min-h-11 rounded-full">{pm.backToProfile}</Link>
      </div>

      <div className="flex gap-2">
        <Link href={`${base}/followers`} className={followers ? 'pill-active px-4 py-1.5 text-sm' : 'pill px-4 py-1.5 text-sm'}>{pm.followers}</Link>
        <Link href={`${base}/following`} className={!followers ? 'pill-active px-4 py-1.5 text-sm' : 'pill px-4 py-1.5 text-sm'}>{pm.following}</Link>
      </div>

      {error ? (
        <p role="alert" className="card rounded-3xl p-6 text-sm text-red-700">{pm.loadError}</p>
      ) : people.length === 0 ? (
        <div className="card rounded-3xl p-10 text-center">
          <UsersIcon className="mx-auto h-9 w-9 text-steel/50" />
          <p className="mt-3 font-bold text-ink">{followers ? pm.noFollowers : pm.noFollowing}</p>
        </div>
      ) : (
        <ul className="card divide-y divide-line overflow-hidden rounded-3xl">
          {people.map((person) => (
            <li key={person.id} className="flex items-center gap-3 p-4">
              <Link href={`/u/${person.username}`} className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl bg-ink text-lg font-extrabold text-heat">
                <AvatarFill path={person.avatar_path} letter={person.username[0].toUpperCase()} />
              </Link>
              <div className="min-w-0 flex-1">
                <Link href={`/u/${person.username}`} className="flex items-center gap-1 font-bold text-ink hover:underline">
                  <span className="truncate">{person.display_name || person.username}</span>
                  <VerifiedBadge badge={person.badge} lang={lang} className="h-4 w-4 shrink-0" />
                </Link>
                <p className="truncate font-mono text-xs text-steel">@{person.username}</p>
                {person.bio && <p className="mt-0.5 line-clamp-1 text-xs text-ink/80">{person.bio}</p>}
              </div>
              {user && user.id !== person.id && (
                <FollowButton targetId={person.id} initialFollowing={followingIds.has(person.id)} />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
