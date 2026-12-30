import './globals.css'
import { Bricolage_Grotesque, JetBrains_Mono } from 'next/font/google'
import Link from 'next/link'
import Nav from '@/components/Nav'
import CommandPalette from '@/components/CommandPalette'
import StudyBuddyDock from '@/components/StudyBuddyDock'
import { LanguageProvider } from '@/components/LanguageProvider'
import { getServerDict, getServerLang } from '@/lib/i18n-server'
import { DartelmLogo } from '@/components/Icons'

const font = Bricolage_Grotesque({ subsets: ['latin', 'latin-ext'], variable: '--font-main' })
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' })

export function generateMetadata() {
  const lang = getServerLang()
  const home = getServerDict().seo.home
  const description = home.description
  return {
    metadataBase: new URL('https://dartelm.vercel.app'),
    title: { default: home.title, template: '%s | DARTELM' },
    description,
    applicationName: 'DARTELM',
    creator: 'DARTELM',
    publisher: 'DARTELM',
    alternates: { canonical: '/' },
    icons: {
      icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
      apple: [{ url: '/apple-icon', type: 'image/png' }],
    },
    openGraph: {
      title: home.title,
      description,
      siteName: 'DARTELM',
      type: 'website',
      locale: { tr: 'tr_TR', en: 'en_US', es: 'es_ES', ru: 'ru_RU', de: 'de_DE', zh: 'zh_CN' }[lang],
      alternateLocale: Object.entries({ tr: 'tr_TR', en: 'en_US', es: 'es_ES', ru: 'ru_RU', de: 'de_DE', zh: 'zh_CN' }).filter(([code]) => code !== lang).map(([, locale]) => locale),
      images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'DARTELM' }],
    },
    twitter: {
      card: 'summary_large_image',
      title: home.title,
      description,
      images: ['/opengraph-image'],
    },
  }
}

export default function RootLayout({ children }) {
  const lang = getServerLang()
  const t = getServerDict()

  return (
    <html lang={lang} className={`${font.variable} ${mono.variable}`}>
      <body className="flex min-h-screen flex-col overflow-x-hidden pb-[calc(4.5rem+env(safe-area-inset-bottom))] font-sans lg:pb-0">
        <LanguageProvider initialLang={lang}>
          <Nav />
          <CommandPalette />
          <StudyBuddyDock />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 pb-24 sm:px-6 lg:pb-12">{children}</main>
          <footer className="border-t border-line bg-white">
            <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-5">
              <div className="md:col-span-2">
                <Link href="/" className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-ink">
                  <DartelmLogo className="h-7 w-7" />
                  <span>DARTELM</span>
                </Link>
                <p className="mt-3 max-w-sm text-sm leading-relaxed text-steel">
                  {t.footer.desc}
                </p>
                <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-1.5 text-xs font-semibold text-ink">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  <span>{t.footer.status}</span>
                </div>
              </div>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-ink">{t.footer.col1}</h3>
                <ul className="mt-3 space-y-2.5 text-sm text-steel">
                  <li><Link href="/discover" className="hover:text-ink">{t.nav.discover}</Link></li>
                  <li><Link href="/ideas" className="hover:text-ink">{t.nav.ideas}</Link></li>
                  <li><Link href="/community" className="hover:text-ink">{t.nav.community}</Link></li>
                  <li><Link href="/creators" className="hover:text-ink">{t.nav.creators}</Link></li>
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-ink">{t.footer.col2}</h3>
                <ul className="mt-3 space-y-2.5 text-sm text-steel">
                  <li><Link href="/projects" className="hover:text-ink">{t.nav.projects}</Link></li>
                  <li><Link href="/ideas/new" className="hover:text-ink">{t.nav.newIdea}</Link></li>
                  <li><Link href="/discover/upload" className="hover:text-ink">{t.bento.uploadVideo}</Link></li>
                  <li><Link href="/settings" className="hover:text-ink">{t.pages.settingsTitle}</Link></li>
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-ink">{t.footer.col3}</h3>
                <ul className="mt-3 space-y-2.5 text-sm text-steel">
                  <li><Link href="/market" className="hover:text-ink">{t.nav.market}</Link></li>
                  <li><Link href="/market/new" className="hover:text-ink">{t.pages.sellProductBtn}</Link></li>
                  <li><Link href="/orders" className="hover:text-ink">{t.pages.ordersTitle}</Link></li>
                  <li><Link href="/search" className="hover:text-ink">{t.nav.search}</Link></li>
                </ul>
              </div>
            </div>
            <div className="border-t border-line bg-paper/50 py-5">
              <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-steel sm:px-6">
                <span>© {new Date().getFullYear()} DARTELM. {t.footer.copy}</span>
                <nav aria-label={t.legal.links.terms} className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <Link href="/privacy" className="hover:text-ink">{t.legal.links.privacy}</Link>
                  <Link href="/terms" className="hover:text-ink">{t.legal.links.terms}</Link>
                  <Link href="/contact" className="hover:text-ink">{t.legal.links.contact}</Link>
                </nav>
                <span className="font-mono">{t.footer.cmdHint}</span>
              </div>
            </div>
          </footer>
        </LanguageProvider>
      </body>
    </html>
  )
}
