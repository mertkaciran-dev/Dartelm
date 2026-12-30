'use server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { attachMediaRecords } from '@/lib/media-server'
import { isRateLimited } from '@/lib/rate-limit'

async function requireUser(supabase) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  return user
}

export async function createIdea(prev, formData) {
  const supabase = createClient()
  const user = await requireUser(supabase)
  const title = String(formData.get('title') || '').trim()
  const description = String(formData.get('description') || '').trim()
  const category = String(formData.get('category') || '')
  if (title.length < 3) return { error: 'idea_title_short' }
  if (description.length < 10) return { error: 'idea_description_short' }
  const { data, error } = await supabase.from('ideas')
    .insert({ author_id: user.id, title, description, category }).select('id').single()
  if (error) {
    console.error('Idea creation failed:', error)
    return { error: 'idea_save_failed' }
  }
  const mediaError = await attachMediaRecords(supabase, formData, 'idea', data.id, user.id)
  if (mediaError) {
    await supabase.from('ideas').delete().eq('id', data.id)
    return { error: mediaError === 'invalid' ? 'invalid_media_payload' : 'media_attach_failed' }
  }
  revalidatePath('/ideas')
  redirect(`/ideas/${data.id}`)
}

export async function toggleLike(ideaId, liked) {
  const supabase = createClient()
  const user = await requireUser(supabase)
  if (liked) await supabase.from('idea_likes').delete().match({ idea_id: ideaId, user_id: user.id })
  else await supabase.from('idea_likes').insert({ idea_id: ideaId, user_id: user.id })
  revalidatePath(`/ideas/${ideaId}`)
  revalidatePath('/ideas')
}

export async function addComment(ideaId, formData) {
  const supabase = createClient()
  const user = await requireUser(supabase)
  const body = String(formData.get('body') || '').trim()
  if (!body) return
  const { error } = await supabase.from('idea_comments').insert({ idea_id: ideaId, author_id: user.id, body })
  if (error) {
    console.error('Idea comment insert failed:', error)
    if (isRateLimited(error)) redirect(`/ideas/${ideaId}?hata=hiz`)
  }
  revalidatePath(`/ideas/${ideaId}`)
}

export async function deleteComment(ideaId, commentId) {
  const supabase = createClient()
  await requireUser(supabase)
  await supabase.from('idea_comments').delete().eq('id', commentId)
  revalidatePath(`/ideas/${ideaId}`)
}

export async function signOut() {
  await createClient().auth.signOut()
  redirect('/ideas')
}
