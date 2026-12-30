import { getPageMetadata } from '@/lib/seo'

export function generateMetadata() {
  return getPageMetadata('ideaCreate', { path: '/ideas/new', robots: { index: false, follow: false } })
}

export default function NewIdeaLayout({ children }) {
  return children
}
