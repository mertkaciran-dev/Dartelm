import LegalDocument from '@/components/LegalDocument'
import { getServerDict } from '@/lib/i18n-server'
import { getPageMetadata } from '@/lib/seo'

export function generateMetadata() {
  const t = getServerDict().legal.privacy
  return getPageMetadata('privacy', { path: '/privacy', title: t.title, description: t.description })
}

export default function PrivacyPage() {
  const t = getServerDict().legal
  return <LegalDocument doc={t.privacy} updatedLabel={t.updated} />
}
