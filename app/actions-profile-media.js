'use server'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { isProfileImagePath } from '@/lib/profile-media'

// Saves (or clears, with path = null) the user's profile photo or banner.
// The file itself is uploaded from the browser into the user's own folder;
// set_profile_image() checks the path and that the file belongs to the user.
export async function setProfileImage(kind, path) {
  if (kind !== 'avatar' && kind !== 'banner') return { ok: false }
  const s = createClient()
  const { data: { user }, error: authError } = await s.auth.getUser()
  if (authError || !user) return { ok: false, auth: true }
  if (path !== null) {
    if (!isProfileImagePath(path) || !path.startsWith(`${user.id}/${kind}-`)) return { ok: false }
  }

  const { data: oldPath, error } = await s.rpc('set_profile_image', { p_kind: kind, p_path: path })
  if (error) {
    console.error('Profile image update failed:', error)
    return { ok: false }
  }
  if (oldPath && oldPath !== path && isProfileImagePath(oldPath) && oldPath.startsWith(`${user.id}/`)) {
    const { error: removeError } = await s.storage.from('avatars').remove([oldPath])
    if (removeError) console.error('Old profile image could not be removed:', removeError)
  }

  const { data: profile } = await s.from('profiles').select('username').eq('id', user.id).maybeSingle()
  if (profile?.username) revalidatePath(`/u/${profile.username}`)
  revalidatePath('/settings')
  revalidatePath('/', 'layout')
  return { ok: true }
}
