'use server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { attachMediaRecords } from '@/lib/media-server'
import { isRateLimited } from '@/lib/rate-limit'

async function me(supabase) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  return user
}

export async function createPost(prev, formData) {
  const supabase = createClient()
  const user = await me(supabase)
  const title = String(formData.get('title') || '').trim()
  const body = String(formData.get('body') || '').trim()
  const topic = String(formData.get('topic') || 'genel')
  const rawCommunityId = String(formData.get('community_id') || '').trim()
  const communityId = rawCommunityId || null
  if (
    title.length < 3 ||
    title.length > 140 ||
    body.length < 5 ||
    body.length > 8000 ||
    !['genel', 'yardim', 'geri_bildirim', 'vitrin'].includes(topic)
  ) return { error: 'post_invalid' }

  let communitySlug = null
  if (communityId) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(communityId)) {
      return { error: 'community_membership_required' }
    }
    const [membershipResult, communityResult] = await Promise.all([
      supabase
        .from('community_members')
        .select('status')
        .eq('community_id', communityId)
        .eq('user_id', user.id)
        .maybeSingle(),
      supabase
        .from('communities')
        .select('slug')
        .eq('id', communityId)
        .maybeSingle(),
    ])
    if (membershipResult.error) console.error('Community post membership lookup failed:', membershipResult.error)
    if (communityResult.error) console.error('Community post target lookup failed:', communityResult.error)
    if (membershipResult.data?.status !== 'active' || !communityResult.data?.slug) {
      return { error: 'community_membership_required' }
    }
    communitySlug = communityResult.data.slug
  }

  const { data, error } = await supabase
    .from('posts')
    .insert({
      author_id: user.id,
      topic,
      title,
      body,
      ...(communityId ? { community_id: communityId } : {}),
    })
    .select('id')
    .single()
  if (error || !data) {
    if (error) console.error('Post insert failed:', error)
    return { error: isRateLimited(error) ? 'rate_limited' : 'post_save_failed' }
  }
  const mediaError = await attachMediaRecords(supabase, formData, 'post', data.id, user.id)
  if (mediaError) {
    const { error: cleanupError } = await supabase.from('posts').delete().eq('id', data.id)
    if (cleanupError) console.error('Could not roll back post after media failure:', cleanupError)
    return { error: mediaError === 'invalid' ? 'invalid_media_payload' : 'media_attach_failed' }
  }
  revalidatePath('/community')
  if (communitySlug) {
    revalidatePath(`/t/${communitySlug}`)
    redirect(`/t/${communitySlug}`)
  }
  redirect(`/community/${data.id}`)
}

export async function addReply(postId, formData) {
  const supabase = createClient()
  const user = await me(supabase)
  const body = String(formData.get('body') || '').trim()
  if (!body) return
  const { error } = await supabase.from('post_replies').insert({ post_id: postId, author_id: user.id, body })
  if (error) {
    console.error('Post reply insert failed:', error)
    if (isRateLimited(error)) redirect(`/community/${postId}?hata=hiz`)
  }
  revalidatePath(`/community/${postId}`)
}

export async function deletePost(postId) {
  const supabase = createClient()
  await me(supabase)
  await supabase.from('posts').delete().eq('id', postId)
  redirect('/community')
}
