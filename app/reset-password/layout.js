import { getPageMetadata } from '@/lib/seo'

export function generateMetadata() {
  return getPageMetadata('passwordReset', { path: '/reset-password', robots: { index: false, follow: false } })
}

export default function ResetPasswordLayout({ children }) {
  return children
}
