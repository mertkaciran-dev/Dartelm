import FollowListPage from '@/components/FollowListPage'
import { getServerDict } from '@/lib/i18n-server'
import { getPageMetadata } from '@/lib/seo'

export const dynamic = 'force-dynamic'

export function generateMetadata({ params }) {
  const title = getServerDict().profileMedia.followingTitle.replace('{name}', '@' + params.username)
  return getPageMetadata('profile', { title, path: `/u/${encodeURIComponent(params.username)}/following`, robots: { index: false, follow: true } })
}

export default function Page({ params }) {
  return <FollowListPage username={params.username} mode="following" />
}
