'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { CompassIcon, FolderIcon, LightbulbIcon, MessageIcon, StoreIcon, UsersIcon } from './Icons'
import { useLang } from './LanguageProvider'

export default function MobileNav({ loggedIn, unread = 0 }) {
  const pathname = usePathname()
  const { t } = useLang()

  const items = [
    { href: '/discover', label: t.nav.discover, icon: CompassIcon },
    { href: '/ideas', label: t.nav.ideas, icon: LightbulbIcon },
    { href: '/community', label: t.nav.community, icon: UsersIcon },
    { href: '/market', label: t.nav.market, icon: StoreIcon },
    ...(loggedIn ? [{ href: '/projects', label: t.nav.projects, icon: FolderIcon }] : []),
    ...(loggedIn ? [{ href: '/messages', label: t.nav.messages, icon: MessageIcon, badge: unread }] : []),
  ]

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-line bg-white/95 px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden" aria-label={t.ui.navigation.mobile}>
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(item.href + '/')
        const Icon = item.icon
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-[11px] font-medium ${active ? 'text-ink font-bold' : 'text-steel'}`}
          >
            <span className="relative">
              <Icon className={`h-5 w-5 ${active ? 'text-heat-dark' : ''}`} />
              {item.badge > 0 && (
                <span className="absolute -right-2 -top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-heat px-1 text-[10px] font-extrabold text-ink">
                  {item.badge > 9 ? '9+' : item.badge}
                </span>
              )}
            </span>
            <span className="max-w-full truncate">{item.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
