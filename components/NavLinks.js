'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { SearchIcon } from './Icons'
import { useLang } from './LanguageProvider'

export default function NavLinks({ loggedIn, unread }) {
  const pathname = usePathname()
  const { t } = useLang()

  const items = [
    { href: '/discover', label: t.nav.discover },
    { href: '/ideas', label: t.nav.ideas },
    { href: '/community', label: t.nav.community },
    { href: '/market', label: t.nav.market },
    { href: '/creators', label: t.nav.creators },
    ...(loggedIn ? [{ href: '/projects', label: t.nav.projects }] : []),
    ...(loggedIn ? [{ href: '/following', label: t.nav.following }] : []),
    ...(loggedIn ? [{ href: '/messages', label: t.nav.messages, badge: unread }] : []),
  ]

  return (
    <nav className="hidden flex-1 items-center justify-center gap-1 lg:flex" aria-label={t.ui.navigation.main}>
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(item.href + '/')
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`relative flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-sm font-medium transition-colors xl:px-3.5 ${
              active ? 'bg-ink/8 font-semibold text-ink' : 'text-ink/75 hover:bg-ink/5 hover:text-ink'
            }`}
          >
            <span>{item.label}</span>
            {item.badge > 0 && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-heat px-1 text-[10px] font-extrabold text-ink">
                {item.badge}
              </span>
            )}
          </Link>
        )
      })}
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event('dartelm:open-cmd'))}
        className="ml-2 flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-white/80 px-2.5 py-1 text-xs text-steel transition-colors hover:border-ink/30 hover:text-ink"
        aria-label={t.nav.search}
      >
        <SearchIcon className="h-3.5 w-3.5" />
        <kbd className="font-mono text-[10px]">⌘K</kbd>
      </button>
    </nav>
  )
}
