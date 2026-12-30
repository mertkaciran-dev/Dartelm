import LegalDocument from '@/components/LegalDocument'
import { getServerDict } from '@/lib/i18n-server'
import { getPageMetadata } from '@/lib/seo'

export function generateMetadata() {
  const t = getServerDict().legal.terms
  return getPageMetadata('terms', { path: '/terms', title: t.title, description: t.description })
}

export default function TermsPage() {
  const t = getServerDict().legal
  return <LegalDocument doc={t.terms} updatedLabel={t.updated} />
}
