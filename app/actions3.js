'use server'
import { createClient } from '@/lib/supabase/server'
import { fetchMediaByEntity } from '@/lib/media-data'

async function uid(s) {
  const { data: { user }, error } = await s.auth.getUser()
  if (error || !user) throw new Error('Authentication required')
  return user.id
}

function validateVideoId(videoId) {
  if (typeof videoId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(videoId)) {
    throw new Error('Invalid video id')
  }
}

export async function toggleVideoLike(videoId, liked) {
  validateVideoId(videoId)
  if (typeof liked !== 'boolean') throw new Error('Invalid like state')
  const s = createClient()
  const u = await uid(s)
  const { error } = liked
    ? await s.from('video_likes').delete().match({ video_id: videoId, user_id: u })
    : await s.from('video_likes').insert({ video_id: videoId, user_id: u })
  if (error) throw new Error('Could not update video like')
}

export async function toggleVideoSave(videoId, saved) {
  validateVideoId(videoId)
  if (typeof saved !== 'boolean') throw new Error('Invalid save state')
  const s = createClient()
  const u = await uid(s)
  const { error } = saved
    ? await s.from('video_saves').delete().match({ video_id: videoId, user_id: u })
    : await s.from('video_saves').insert({ video_id: videoId, user_id: u })
  if (error) throw new Error('Could not update saved video')
}

export async function loadMoreVideos(offset) {
  if (!Number.isInteger(offset) || offset < 0 || offset > 10000) {
    throw new Error('Invalid video offset')
  }

  const supabase = createClient()
  const [{ data: { user } }, { data: rows, error }] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from('videos')
      .select('*, profiles!author_id(username,badge,avatar_path), ideas(id,title), video_comments(count)')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + 9),
  ])
  if (error) throw new Error('Could not load videos')
  const mediaByVideo = await fetchMediaByEntity(supabase, 'video', (rows || []).map((video) => video.id))

  const ids = (rows || []).map((video) => video.id)
  let likedIds = new Set()
  let savedIds = new Set()
  if (user && ids.length) {
    const [likesResult, savesResult] = await Promise.all([
      supabase.from('video_likes').select('video_id').eq('user_id', user.id).in('video_id', ids),
      supabase.from('video_saves').select('video_id').eq('user_id', user.id).in('video_id', ids),
    ])
    if (likesResult.error) throw new Error('Could not load video likes')
    if (savesResult.error) throw new Error('Could not load saved videos')
    likedIds = new Set((likesResult.data || []).map((item) => item.video_id))
    savedIds = new Set((savesResult.data || []).map((item) => item.video_id))
  }

  const videos = (rows || []).map((video) => ({
    ...video,
    media: mediaByVideo[video.id] || [],
    liked: likedIds.has(video.id),
    saved: savedIds.has(video.id),
    comment_count: video.video_comments?.[0]?.count ?? 0,
  }))

  return { videos, hasMore: videos.length === 10 }
}
