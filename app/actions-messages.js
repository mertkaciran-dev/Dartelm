'use server'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { isRateLimited } from '@/lib/rate-limit'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MESSAGE_PATH_PATTERN = /^([0-9a-f-]{36})\/([0-9a-f-]{36})\.(jpg|jpeg|png|webp)$/i
const MESSAGE_COLUMNS = 'id,sender_id,recipient_id,body,attachment_path,read_at,created_at'

async function getUser(supabase) {
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error) {
    console.error('Could not verify message action session:', error)
    return null
  }
  return user
}

async function signMessageImages(supabase, messages) {
  return Promise.all(messages.map(async (message) => {
    if (!message.attachment_path) return { ...message, attachment_url: null }
    const { data, error } = await supabase
      .storage
      .from('message-media')
      .createSignedUrl(message.attachment_path, 3600)
    if (error) {
      console.error('Could not sign older message image:', error)
      return { ...message, attachment_url: null }
    }
    return { ...message, attachment_url: data?.signedUrl || null }
  }))
}

export async function sendMessage(recipientId, _username, formData) {
  const supabase = createClient()
  const user = await getUser(supabase)
  if (!user) return { error: 'unauthenticated' }
  if (typeof recipientId !== 'string' || !UUID_PATTERN.test(recipientId) || recipientId === user.id) {
    return { error: 'invalid_recipient' }
  }

  const body = String(formData.get('body') || '').trim()
  const attachmentPathValue = formData.get('attachment_path')
  const attachmentPath = attachmentPathValue === null ? null : String(attachmentPathValue)
  if (!body || body.length > 4000) return { error: 'invalid_body' }
  if (attachmentPath !== null) {
    const pathMatch = attachmentPath.match(MESSAGE_PATH_PATTERN)
    if (!pathMatch || pathMatch[1].toLowerCase() !== user.id.toLowerCase()) {
      return { error: 'invalid_attachment' }
    }
  }

  const { data: recipient, error: recipientError } = await supabase
    .from('profiles')
    .select('id,username')
    .eq('id', recipientId)
    .maybeSingle()
  if (recipientError || !recipient) {
    if (recipientError) console.error('Message recipient lookup failed:', recipientError)
    return { error: 'recipient_not_found' }
  }

  const { data: message, error: insertError } = await supabase
    .from('messages')
    .insert({
      sender_id: user.id,
      recipient_id: recipient.id,
      body,
      attachment_path: attachmentPath,
    })
    .select(MESSAGE_COLUMNS)
    .single()
  if (insertError || !message) {
    if (insertError) console.error('Message insert failed:', insertError)
    return { error: isRateLimited(insertError) ? 'rate_limited' : 'send_failed' }
  }

  revalidatePath(`/messages/${recipient.username}`)
  revalidatePath('/messages')
  return { message }
}

export async function markMessagesRead(otherUserId) {
  const supabase = createClient()
  const user = await getUser(supabase)
  if (!user) return { error: 'unauthenticated' }
  if (typeof otherUserId !== 'string' || !UUID_PATTERN.test(otherUserId) || otherUserId === user.id) {
    return { error: 'invalid_recipient' }
  }

  const { error } = await supabase
    .from('messages')
    .update({ read_at: new Date().toISOString() })
    .eq('sender_id', otherUserId)
    .eq('recipient_id', user.id)
    .is('read_at', null)
  if (error) {
    console.error('Marking messages as read failed:', error)
    return { error: 'mark_read_failed' }
  }
  revalidatePath('/messages')
  return { ok: true }
}

export async function loadMoreConversations(beforeCreatedAt, beforeUserId) {
  const supabase = createClient()
  const user = await getUser(supabase)
  if (!user) return { error: 'unauthenticated' }
  if (
    typeof beforeCreatedAt !== 'string' ||
    !Number.isFinite(Date.parse(beforeCreatedAt)) ||
    typeof beforeUserId !== 'string' ||
    !UUID_PATTERN.test(beforeUserId)
  ) return { error: 'invalid_cursor' }

  const { data, error } = await supabase.rpc('get_message_threads', {
    p_before_created_at: beforeCreatedAt,
    p_before_user_id: beforeUserId,
    p_limit: 51,
  })
  if (error) {
    console.error('Loading more conversations failed:', error)
    return { error: 'load_failed' }
  }
  const rows = data || []
  return {
    threads: rows.slice(0, 50),
    hasMore: rows.length > 50,
  }
}

export async function loadEarlierMessages(otherUserId, beforeCreatedAt) {
  const supabase = createClient()
  const user = await getUser(supabase)
  if (!user) return { error: 'unauthenticated' }
  if (
    typeof otherUserId !== 'string' ||
    !UUID_PATTERN.test(otherUserId) ||
    otherUserId === user.id ||
    typeof beforeCreatedAt !== 'string' ||
    !Number.isFinite(Date.parse(beforeCreatedAt))
  ) return { error: 'invalid_request' }

  const { data: rows, error } = await supabase
    .from('messages')
    .select(MESSAGE_COLUMNS)
    .or(`and(sender_id.eq.${user.id},recipient_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},recipient_id.eq.${user.id})`)
    .lt('created_at', beforeCreatedAt)
    .order('created_at', { ascending: false })
    .limit(51)
  if (error) {
    console.error('Loading earlier messages failed:', error)
    return { error: 'load_failed' }
  }

  const hasMore = (rows || []).length > 50
  const messages = (rows || []).slice(0, 50).reverse()
  return {
    messages: await signMessageImages(supabase, messages),
    hasMore,
  }
}

export async function deleteMessage(messageId) {
  const supabase = createClient()
  const user = await getUser(supabase)
  if (!user) return { error: 'unauthenticated' }
  if (typeof messageId !== 'string' || !UUID_PATTERN.test(messageId)) return { error: 'invalid_message' }

  const { data: message, error: readError } = await supabase
    .from('messages')
    .select('id,sender_id,attachment_path')
    .eq('id', messageId)
    .maybeSingle()
  if (readError || !message || message.sender_id !== user.id) {
    if (readError) console.error('Message deletion lookup failed:', readError)
    return { error: 'delete_failed' }
  }

  const { error: deleteError } = await supabase
    .from('messages')
    .delete()
    .eq('id', messageId)
    .eq('sender_id', user.id)
  if (deleteError) {
    console.error('Message deletion failed:', deleteError)
    return { error: 'delete_failed' }
  }

  if (message.attachment_path) {
    const { error: storageError } = await supabase.storage
      .from('message-media')
      .remove([message.attachment_path])
    if (storageError) console.error('Deleted message image cleanup failed:', storageError)
  }
  revalidatePath('/messages')
  return { ok: true }
}

export async function blockUser(otherUserId) {
  const supabase = createClient()
  const user = await getUser(supabase)
  if (!user) return { error: 'unauthenticated' }
  if (typeof otherUserId !== 'string' || !UUID_PATTERN.test(otherUserId) || otherUserId === user.id) {
    return { error: 'invalid_user' }
  }

  const { error } = await supabase.from('blocks').insert({
    blocker_id: user.id,
    blocked_id: otherUserId,
  })
  if (error && error.code !== '23505') {
    console.error('Blocking user failed:', error)
    return { error: 'block_failed' }
  }
  revalidatePath('/messages')
  return { ok: true }
}

export async function reportUser(targetUserId, formData) {
  const supabase = createClient()
  const user = await getUser(supabase)
  if (!user) return { error: 'unauthenticated' }
  if (typeof targetUserId !== 'string' || !UUID_PATTERN.test(targetUserId) || targetUserId === user.id) {
    return { error: 'invalid_user' }
  }

  const reason = String(formData.get('reason') || '').trim()
  if (reason.length < 5 || reason.length > 1000) return { error: 'invalid_reason' }
  const { error } = await supabase.from('reports').insert({
    reporter_id: user.id,
    target_type: 'user',
    target_id: targetUserId,
    reason,
  })
  if (error) {
    console.error('User report insert failed:', error)
    return { error: isRateLimited(error) ? 'rate_limited' : 'report_failed' }
  }
  return { ok: true }
}
