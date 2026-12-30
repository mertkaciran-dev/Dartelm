import { notFound, redirect } from 'next/navigation'
import MessageThread from '@/components/MessageThread'
import MessageWorkspace from '@/components/MessageWorkspace'
import { getServerDict, getServerLang } from '@/lib/i18n-server'
import { createClient } from '@/lib/supabase/server'
import { getPageMetadata } from '@/lib/seo'

const MESSAGE_COLUMNS = 'id,sender_id,recipient_id,body,attachment_path,read_at,created_at'

export function generateMetadata({ params }) {
  return getPageMetadata('messageThread', {
    path: `/messages/${encodeURIComponent(params.username)}`,
    robots: { index: false, follow: false },
  })
}

async function signMessageImages(supabase, messages) {
  return Promise.all(messages.map(async (message) => {
    if (!message.attachment_path) return { ...message, attachment_url: null }
    const { data, error } = await supabase
      .storage
      .from('message-media')
      .createSignedUrl(message.attachment_path, 3600)
    if (error) {
      console.error('Could not sign message image:', error)
      return { ...message, attachment_url: null }
    }
    return { ...message, attachment_url: data?.signedUrl || null }
  }))
}

export default async function Thread({ params }) {
  const supabase = createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  if (authError) console.error('Message thread auth check failed:', authError)

  const { data: other, error: profileError } = await supabase
    .from('profiles')
    .select('id,username,avatar_path')
    .eq('username', params.username)
    .maybeSingle()
  if (profileError) {
    console.error('Message recipient lookup failed:', profileError)
    notFound()
  }
  if (!other) notFound()
  if (other.id === user.id) redirect('/messages')

  const allowedResult = await supabase.rpc('message_pair_allowed', {
    p_sender_id: user.id,
    p_recipient_id: other.id,
  })
  if (allowedResult.error) {
    console.error('Message access check failed:', allowedResult.error)
    const t = getServerDict().messages
    return <div role="alert" className="card mx-auto max-w-3xl p-6 text-sm text-red-700">{t.loadFailed}</div>
  }
  if (allowedResult.data !== true) redirect('/messages')

  const readResult = await supabase
    .from('messages')
    .update({ read_at: new Date().toISOString() })
    .eq('sender_id', other.id)
    .eq('recipient_id', user.id)
    .is('read_at', null)
  if (readResult.error) console.error('Marking thread messages read failed:', readResult.error)

  const [messagesResult, threadsResult] = await Promise.all([
    supabase
      .from('messages')
      .select(MESSAGE_COLUMNS)
      .or(`and(sender_id.eq.${user.id},recipient_id.eq.${other.id}),and(sender_id.eq.${other.id},recipient_id.eq.${user.id})`)
      .order('created_at', { ascending: false })
      .limit(51),
    supabase.rpc('get_message_threads', {
      p_before_created_at: null,
      p_before_user_id: null,
      p_limit: 51,
    }),
  ])
  if (messagesResult.error) console.error('Message thread query failed:', messagesResult.error)
  if (threadsResult.error) console.error('Message conversation list query failed:', threadsResult.error)

  const rows = messagesResult.data || []
  const threads = (threadsResult.data || []).slice(0, 50)
  const threadsHasMore = (threadsResult.data || []).length > 50
  const initialHasMore = rows.length > 50
  const initialMessages = await signMessageImages(supabase, rows.slice(0, 50).reverse())
  const t = getServerDict().messages

  return (
    <div className="mx-auto max-w-6xl">
      {messagesResult.error ? (
        <div role="alert" className="card p-6 text-sm text-red-700">{t.loadFailed}</div>
      ) : (
        <MessageWorkspace
          threads={threads}
          initialHasMore={threadsHasMore}
          currentUserId={user.id}
          activeUsername={other.username}
          listError={Boolean(threadsResult.error)}
          t={t}
          lang={getServerLang()}
        >
          <MessageThread
            key={other.id}
            initialMessages={initialMessages}
            initialHasMore={initialHasMore}
            initialReadError={Boolean(readResult.error)}
            currentUserId={user.id}
            other={other}
            t={t}
            lang={getServerLang()}
          />
        </MessageWorkspace>
      )}
    </div>
  )
}
