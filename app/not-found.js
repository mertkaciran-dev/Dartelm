import Link from 'next/link'
import { getServerDict } from '@/lib/i18n-server'
import { getPageMetadata } from '@/lib/seo'

export function generateMetadata() {
  const errors = getServerDict().platform.errors
  return getPageMetadata('home', {
    title: errors.notFoundTitle,
    description: errors.notFoundBody,
    robots: { index: false, follow: false },
  })
}

export default function NotFound() {
  const t = getServerDict().platform.errors
  return (
    <section className="mx-auto grid min-h-[50vh] max-w-xl content-center justify-items-center text-center">
      <p className="font-mono text-7xl font-extrabold text-heat">404</p>
      <h1 className="mt-4 text-3xl font-extrabold text-ink">{t.notFoundTitle}</h1>
      <p className="mt-2 text-sm text-steel">{t.notFoundBody}</p>
      <Link href="/" className="btn mt-6 min-h-11 rounded-full px-5">{t.home}</Link>
    </section>
  )
}
