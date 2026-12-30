import Link from 'next/link'
import PageBanner from '@/components/PageBanner'
import SocialLinks from '@/components/SocialLinks'
import { getServerDict } from '@/lib/i18n-server'
import { getPageMetadata } from '@/lib/seo'
import { SITE_CONFIG } from '@/lib/site-config'

export function generateMetadata() {
  const t = getServerDict().legal.contact
  return getPageMetadata('contact', { path: '/contact', title: t.title, description: t.description })
}

function isRealEmail(value) {
  return /^[^\s@[\]]+@[^\s@[\]]+\.[^\s@[\]]+$/.test(value)
}

export default function ContactPage() {
  const legal = getServerDict().legal
  const t = legal.contact
  const email = SITE_CONFIG.email
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageBanner title={t.title} subtitle={t.intro} />
      <section className="card rounded-3xl p-6 sm:p-8">
        <dl className="grid gap-5 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-bold uppercase tracking-wider text-steel">{t.emailLabel}</dt>
            <dd className="mt-1 font-semibold text-ink">
              {isRealEmail(email) ? <a href={`mailto:${email}`} className="hover:underline">{email}</a> : email}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-wider text-steel">{t.companyLabel}</dt>
            <dd className="mt-1 font-semibold text-ink">{SITE_CONFIG.company}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs font-bold uppercase tracking-wider text-steel">{t.addressLabel}</dt>
            <dd className="mt-1 text-ink">{SITE_CONFIG.address}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs font-bold uppercase tracking-wider text-steel">{t.socialLabel}</dt>
            <dd className="mt-1"><SocialLinks /></dd>
          </div>
        </dl>
      </section>
      <section className="card rounded-3xl p-6 sm:p-8">
        <h2 className="text-lg font-extrabold text-ink">{t.reportTitle}</h2>
        <p className="mt-2 text-sm leading-relaxed text-steel sm:text-base">{t.reportText}</p>
        <p className="mt-4 text-sm leading-relaxed text-steel sm:text-base">
          {t.privacyText}{' '}
          <Link href="/privacy" className="font-semibold text-ink hover:underline">{legal.links.privacy}</Link>
        </p>
      </section>
    </div>
  )
}
