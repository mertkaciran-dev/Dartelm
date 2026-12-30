import { getPageMetadata } from '@/lib/seo'

export function generateMetadata() {
  return getPageMetadata('productCreate', { path: '/market/new', robots: { index: false, follow: false } })
}

export default function NewProductLayout({ children }) {
  return children
}
