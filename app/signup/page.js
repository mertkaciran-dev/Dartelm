import { getPageMetadata } from '@/lib/seo'
import AuthForm from '@/components/AuthForm'

export function generateMetadata() {
  return getPageMetadata('signup', { path: '/signup' })
}

export default function Page() { return <AuthForm mode="signup" /> }
