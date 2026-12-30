import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { signOut } from '@/app/actions'
import { getServerDict } from '@/lib/i18n-server'
import { DartelmLogo, PlusIcon } from './Icons'
import NavLinks from './NavLinks'
import MobileNav from './MobileNav'
import LanguageSwitcher from './LanguageSwitcher'
import CommandPaletteTrigger from './CommandPaletteTrigger'
import AvatarFill from './AvatarFill'
import { QuietModeSync } from './QuietMode'

export default async function Nav() {
  const t = getServerDict()
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  let username = null, avatarPath = null, unread = 0
  if (user) {
    const { data } = await supabase.from('profiles').select('username,avatar_path').eq('id', user.id).single()
    username = data?.username
    avatarPath = data?.avatar_path || null
    const { count } = await supabase.from('messages').select('id', { count: 'exact', head: true }).eq('recipient_id', user.id).is('read_at', null)
    unread = count || 0
  }

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line/60 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
          <Link href="/" aria-label="DARTELM" className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-ink">
            <DartelmLogo className="h-7 w-7 shrink-0" />
            <span className="hidden min-[380px]:inline">DARTELM</span>
          </Link>

          <NavLinks loggedIn={!!user} unread={unread} />

          <div className="ml-auto flex items-center gap-2 text-sm md:ml-0">
            <LanguageSwitcher />
            <CommandPaletteTrigger label={t.nav.search} />
            {user ? (
              <>
                <Link href="/ideas/new" aria-label={t.nav.newIdea} title={t.nav.newIdea} className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-heat px-3 py-1.5 text-xs font-bold text-ink shadow-sm transition-all hover:bg-heat-dark sm:text-sm">
                  <PlusIcon className="h-4 w-4" />
                  <span className="hidden sm:inline lg:hidden 2xl:inline">{t.nav.newIdea}</span>
                </Link>
                {username && (
                  <Link
                    href={`/u/${username}`}
                    aria-label={`@${username}`}
                    className="flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-white py-1 pl-1.5 pr-1.5 text-xs font-semibold text-ink transition-colors hover:border-ink/40 sm:pr-3 lg:pr-1.5 2xl:pr-3"
                  >
                    <span className="relative grid h-6 w-6 place-items-center overflow-hidden rounded-full bg-ink text-[10px] font-bold text-heat">
                      <AvatarFill path={avatarPath} letter={username[0].toUpperCase()} />
                    </span>
                    <span className="hidden sm:inline lg:hidden 2xl:inline">@{username}</span>
                  </Link>
                )}
                <form action={signOut}>
                  <button className="min-h-11 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-medium text-steel hover:bg-paper hover:text-ink">
                    {t.nav.logout}
                  </button>
                </form>
              </>
            ) : (
              <>
                <Link href="/login" className="inline-flex min-h-11 items-center px-2 py-1.5 text-xs font-semibold text-ink/80 transition-colors hover:text-ink sm:hidden">
                  {t.nav.login}
                </Link>
                <Link href="/login" className="hidden min-h-11 items-center px-3 py-1.5 text-sm font-medium text-ink/80 transition-colors hover:text-ink sm:inline-flex">
                  {t.nav.login}
                </Link>
                <Link href="/signup" className="inline-flex min-h-11 items-center rounded-full bg-ink px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-ink/90 sm:text-sm">
                  {t.nav.signup}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>
      <MobileNav loggedIn={!!user} unread={unread} />
      <QuietModeSync />
    </>
  )
}
