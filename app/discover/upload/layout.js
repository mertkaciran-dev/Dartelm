import { getPageMetadata } from '@/lib/seo'

export function generateMetadata() {
  return getPageMetadata('uploadVideo', { path: '/discover/upload', robots: { index: false, follow: false } })
}

export default function VideoUploadLayout({ children }) {
  return children
}
