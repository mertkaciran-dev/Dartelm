'use server'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

// Saves or clears the signed-in user's short "now building" status.
export async function setStatus(formData) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return
  const clear = formData.get('clear') === '1'
  const raw = String(formData.get('status') || '').replace(/\s+/g, ' ').trim().slice(0, 80)
  const text = clear || !raw ? null : raw
  const { data: profile, error } = await supabase
    .from('profiles')
    .update({ status_text: text, status_at: text ? new Date().toISOString() : null })
    .eq('id', user.id)
    .select('username')
    .maybeSingle()
  if (error) {
    console.error('Status update failed:', error)
    return
  }
  revalidatePath('/settings')
  if (profile?.username) revalidatePath(`/u/${profile.username}`)
}
