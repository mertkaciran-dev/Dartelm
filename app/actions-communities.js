'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { isRateLimited } from '@/lib/rate-limit'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

async function getUser(supabase) {
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error) console.error('Community action auth check failed:', error)
  if (!user) redirect('/login')
  return user
}

function validHttpsUrl(value) {
  if (!value) return true
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

export async function createCommunity(formData) {
  const supabase = createClient()
  const user = await getUser(supabase)
  const name = String(formData.get('name') || '').trim()
  const slug = String(formData.get('slug') || '').trim().toLowerCase()
  const description = String(formData.get('description') || '').trim()
  const avatarUrl = String(formData.get('avatar_url') || '').trim()
  const coverUrl = String(formData.get('cover_url') || '').trim()
  const category = String(formData.get('category') || '').trim()
  const rules = String(formData.get('rules') || '').trim()
  const visibility = String(formData.get('visibility') || '')

  if (name.length < 3 || name.length > 80) redirect('/communities/new?error=name')
  if (slug.length < 3 || slug.length > 48 || !SLUG_PATTERN.test(slug)) {
    redirect('/communities/new?error=slug')
  }
  if (description.length > 2000) redirect('/communities/new?error=description')
  if (!validHttpsUrl(avatarUrl) || !validHttpsUrl(coverUrl) || avatarUrl.length > 2048 || coverUrl.length > 2048) {
    redirect('/communities/new?error=url')
  }
  if (category.length < 1 || category.length > 80 || rules.length > 10000) {
    redirect('/communities/new?error=failed')
  }
  if (!['public', 'approval', 'private'].includes(visibility)) {
    redirect('/communities/new?error=failed')
  }

  const { data: communityId, error } = await supabase.rpc('create_community', {
    p_name: name,
    p_slug: slug,
    p_description: description,
    p_avatar_url: avatarUrl || null,
    p_cover_url: coverUrl || null,
    p_category: category,
    p_rules: rules,
    p_visibility: visibility,
  })
  if (error || !communityId) {
    if (error) console.error('Community creation failed:', error)
    redirect(`/communities/new?error=${error?.code === '23505' ? 'duplicate' : 'failed'}`)
  }

  revalidatePath('/communities')
  redirect(`/t/${slug}`)
}

export async function joinCommunity(communityId, slug, inviteToken = null) {
  const supabase = createClient()
  await getUser(supabase)
  if (
    typeof communityId !== 'string' ||
    !UUID_PATTERN.test(communityId) ||
    typeof slug !== 'string' ||
    !SLUG_PATTERN.test(slug) ||
    (inviteToken !== null && (typeof inviteToken !== 'string' || !UUID_PATTERN.test(inviteToken)))
  ) return { error: 'invalid_request' }

  const { data: status, error } = await supabase.rpc('join_community', {
    p_community_id: communityId,
    p_invite_token: inviteToken,
  })
  if (error) {
    console.error('Community join failed:', error)
    return { error: isRateLimited(error) ? 'rate_limited' : 'join_failed' }
  }
  revalidatePath(`/t/${slug}`)
  revalidatePath('/communities')
  return { status }
}

export async function leaveCommunity(communityId, slug) {
  const supabase = createClient()
  await getUser(supabase)
  if (
    typeof communityId !== 'string' ||
    !UUID_PATTERN.test(communityId) ||
    typeof slug !== 'string' ||
    !SLUG_PATTERN.test(slug)
  ) return { error: 'invalid_request' }

  const { data: left, error } = await supabase.rpc('leave_community', {
    p_community_id: communityId,
  })
  if (error) {
    console.error('Leaving community failed:', error)
    return { error: 'leave_failed' }
  }
  if (!left) return { error: 'leave_failed' }
  revalidatePath(`/t/${slug}`)
  revalidatePath('/communities')
  return { ok: true }
}

export async function createCommunityInvite(communityId) {
  const supabase = createClient()
  const user = await getUser(supabase)
  if (typeof communityId !== 'string' || !UUID_PATTERN.test(communityId)) {
    return { error: 'invalid_request' }
  }

  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
  const { data, error } = await supabase
    .from('community_invites')
    .insert({
      community_id: communityId,
      created_by: user.id,
      expires_at: expiresAt,
      max_uses: 20,
    })
    .select('token,expires_at')
    .single()
  if (error || !data) {
    if (error) console.error('Community invite creation failed:', error)
    return { error: 'invite_failed' }
  }
  return { token: data.token, expiresAt: data.expires_at }
}

export async function moderateCommunityMember(communityId, userId, slug, action) {
  const supabase = createClient()
  await getUser(supabase)
  if (
    typeof communityId !== 'string' ||
    !UUID_PATTERN.test(communityId) ||
    typeof userId !== 'string' ||
    !UUID_PATTERN.test(userId) ||
    typeof slug !== 'string' ||
    !SLUG_PATTERN.test(slug) ||
    !['approve', 'reject', 'remove', 'ban'].includes(action)
  ) return { error: 'invalid_request' }

  const { data, error } = await supabase.rpc('moderate_community_member', {
    p_community_id: communityId,
    p_user_id: userId,
    p_action: action,
  })
  if (error || !data) {
    if (error) console.error('Community member moderation failed:', error)
    return { error: 'moderation_failed' }
  }
  revalidatePath(`/t/${slug}`)
  return { ok: true }
}

export async function toggleCommunityPostPin(communityId, postId, slug) {
  const supabase = createClient()
  await getUser(supabase)
  if (
    typeof communityId !== 'string' ||
    !UUID_PATTERN.test(communityId) ||
    typeof postId !== 'string' ||
    !UUID_PATTERN.test(postId) ||
    typeof slug !== 'string' ||
    !SLUG_PATTERN.test(slug)
  ) return { error: 'invalid_request' }

  const { error } = await supabase.rpc('toggle_community_post_pin', {
    p_community_id: communityId,
    p_post_id: postId,
  })
  if (error) {
    console.error('Community post pin update failed:', error)
    return { error: 'moderation_failed' }
  }
  revalidatePath(`/t/${slug}`)
  return { ok: true }
}

export async function removeCommunityPost(communityId, postId, slug) {
  const supabase = createClient()
  await getUser(supabase)
  if (
    typeof communityId !== 'string' ||
    !UUID_PATTERN.test(communityId) ||
    typeof postId !== 'string' ||
    !UUID_PATTERN.test(postId) ||
    typeof slug !== 'string' ||
    !SLUG_PATTERN.test(slug)
  ) return { error: 'invalid_request' }

  const { error } = await supabase
    .from('posts')
    .delete()
    .eq('id', postId)
    .eq('community_id', communityId)
  if (error) {
    console.error('Community post removal failed:', error)
    return { error: 'moderation_failed' }
  }
  revalidatePath(`/t/${slug}`)
  return { ok: true }
}
