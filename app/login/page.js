import { getPageMetadata } from '@/lib/seo'
import AuthForm from '@/components/AuthForm'

export function generateMetadata() {
  return getPageMetadata('login', { path: '/login' })
}

export default function Page() { return <AuthForm mode="signin" /> }
