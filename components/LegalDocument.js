import PageBanner from './PageBanner'
import LocalTime from './LocalTime'
import { SITE_CONFIG } from '@/lib/site-config'

export function fillSiteConfig(text) {
  return String(text)
    .replaceAll('{company}', SITE_CONFIG.company)
    .replaceAll('{address}', SITE_CONFIG.address)
    .replaceAll('{email}', SITE_CONFIG.email)
    .replaceAll('{law}', SITE_CONFIG.law)
}

export default function LegalDocument({ doc, updatedLabel }) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageBanner title={doc.title} subtitle={doc.description} />
      <article className="card rounded-3xl p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-steel">
          {updatedLabel}: <LocalTime value={`${SITE_CONFIG.effectiveDate}T12:00:00Z`} mode="date" />
        </p>
        <p className="mt-4 leading-relaxed text-ink">{fillSiteConfig(doc.intro)}</p>
        <div className="mt-6 space-y-6">
          {doc.sections.map((section, index) => (
            <section key={section.h}>
              <h2 className="text-lg font-extrabold text-ink">{index + 1}. {section.h}</h2>
              <div className="mt-2 space-y-2 text-sm leading-relaxed text-steel sm:text-base">
                {section.p.map((paragraph) => <p key={paragraph}>{fillSiteConfig(paragraph)}</p>)}
              </div>
            </section>
          ))}
        </div>
      </article>
    </div>
  )
}
