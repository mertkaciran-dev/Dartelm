import { redirect } from 'next/navigation'
import MessageWorkspace from '@/components/MessageWorkspace'
import { getServerDict, getServerLang } from '@/lib/i18n-server'
import { createClient } from '@/lib/supabase/server'
import { getPageMetadata } from '@/lib/seo'

export function generateMetadata() {
  return getPageMetadata('messages', { path: '/messages', robots: { index: false, follow: false } })
}

export default async function Inbox() {
  const supabase = createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  if (authError) console.error('Message inbox auth check failed:', authError)

  const { data: threadRows, error } = await supabase.rpc('get_message_threads', {
    p_before_created_at: null,
    p_before_user_id: null,
    p_limit: 51,
  })
  if (error) console.error('Message conversation list query failed:', error)
  const threads = (threadRows || []).slice(0, 50)
  const initialHasMore = (threadRows || []).length > 50
  const t = getServerDict().messages

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <header>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink">{t.title}</h1>
        <p className="mt-1 text-sm text-steel">{t.subtitle}</p>
      </header>
      {error ? (
        <div role="alert" className="card p-6 text-sm text-red-700">{t.loadFailed}</div>
      ) : (
        <MessageWorkspace
          threads={threads || []}
          initialHasMore={initialHasMore}
          currentUserId={user.id}
          t={t}
          lang={getServerLang()}
        />
      )}
    </div>
  )
}
