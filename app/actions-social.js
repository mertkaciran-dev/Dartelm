'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PREFERENCE_KEYS = ['projects', 'messages', 'community', 'marketplace', 'social']

async function getUser(supabase) {
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error) console.error('Platform action auth check failed:', error)
  return user
}

export async function setFollow(targetId, shouldFollow) {
  const supabase = createClient()
  const user = await getUser(supabase)
  if (!user) return { error: 'login_required' }
  if (typeof targetId !== 'string' || !UUID_PATTERN.test(targetId) || typeof shouldFollow !== 'boolean') {
    return { error: 'invalid_request' }
  }
  if (targetId === user.id) return { error: 'self_follow' }

  const result = shouldFollow
    ? await supabase.from('follows').upsert(
      { follower_id: user.id, following_id: targetId },
      { onConflict: 'follower_id,following_id', ignoreDuplicates: true },
    )
    : await supabase.from('follows').delete().eq('follower_id', user.id).eq('following_id', targetId)
  if (result.error) {
    console.error('Follow change failed:', result.error)
    return { error: 'follow_failed' }
  }
  revalidatePath('/following')
  return { ok: true, following: shouldFollow }
}

export async function saveNotificationPreferences(formData) {
  const supabase = createClient()
  const user = await getUser(supabase)
  if (!user) redirect('/login')

  const preferences = {}
  for (const key of PREFERENCE_KEYS) {
    const value = formData.get(key)
    if (value !== null && value !== 'on') redirect('/settings?notifications=failed')
    preferences[key] = value === 'on'
  }

  const { error } = await supabase
    .from('notification_preferences')
    .upsert({ user_id: user.id, ...preferences }, { onConflict: 'user_id' })
  if (error) {
    console.error('Notification preferences update failed:', error)
    redirect('/settings?notifications=failed')
  }
  revalidatePath('/settings')
  redirect('/settings?notifications=saved')
}
