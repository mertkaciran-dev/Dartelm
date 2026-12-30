import { createClient } from '@/lib/supabase/server'
import DiscoverExperience from '@/components/DiscoverExperience'
import { fetchMediaByEntity } from '@/lib/media-data'
import { getPageMetadata } from '@/lib/seo'

export function generateMetadata() {
  return getPageMetadata('discover', { path: '/discover' })
}

const PAGE = 30
const SELECT = '*, profiles!author_id(username,badge,avatar_path), ideas(id,title), video_comments(count)'

export default async function Discover() {
  const supabase = createClient()
  const [authResult, videoResult, totalResult, ideaResult, authorResult] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from('videos')
      .select(SELECT)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(PAGE),
    supabase.from('videos').select('id', { count: 'exact', head: true }),
    supabase.from('videos').select('id', { count: 'exact', head: true }).not('idea_id', 'is', null),
    supabase.from('videos').select('author_id').limit(2000),
  ])
  const user = authResult.data?.user ?? null
  const rows = videoResult.data || []
  if (videoResult.error) console.error('Could not load discover videos:', videoResult.error)
  const mediaByVideo = await fetchMediaByEntity(supabase, 'video', rows.map((row) => row.id))

  let likedIds = new Set()
  let savedIds = new Set()
  if (user && rows.length) {
    const videoIds = rows.map((row) => row.id)
    const [likesResult, savesResult] = await Promise.all([
      supabase.from('video_likes').select('video_id').eq('user_id', user.id).in('video_id', videoIds),
      supabase.from('video_saves').select('video_id').eq('user_id', user.id).in('video_id', videoIds),
    ])
    if (likesResult.error) console.error('Could not load discover likes:', likesResult.error)
    if (savesResult.error) console.error('Could not load saved discover videos:', savesResult.error)
    likedIds = new Set((likesResult.data || []).map((item) => item.video_id))
    savedIds = new Set((savesResult.data || []).map((item) => item.video_id))
  }

  const videos = rows
    .filter((row) => row.profiles)
    .map((row) => ({
      ...row,
      media: mediaByVideo[row.id] || [],
      liked: likedIds.has(row.id),
      saved: savedIds.has(row.id),
      comment_count: row.video_comments?.[0]?.count ?? 0,
    }))

  // Real numbers only: counted straight from the videos table.
  const stats = {
    videos: totalResult.count ?? videos.length,
    ideas: ideaResult.count ?? videos.filter((video) => video.idea_id).length,
    creators: new Set((authorResult.data || rows).map((row) => row.author_id)).size,
  }

  return (
    <DiscoverExperience
      videos={videos}
      loggedIn={!!user}
      hasMore={rows.length === PAGE}
      loadFailed={!!videoResult.error}
      stats={stats}
    />
  )
}
