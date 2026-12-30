import { getPageMetadata } from '@/lib/seo'

export function generateMetadata() {
  return getPageMetadata('passwordForgot', { path: '/forgot-password', robots: { index: false, follow: false } })
}

export default function ForgotPasswordLayout({ children }) {
  return children
}
