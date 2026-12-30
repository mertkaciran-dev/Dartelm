'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { sendProjectMessage } from '@/app/actions-projects'
import { useLang } from './LanguageProvider'
import LocalTime from './LocalTime'
import { TranslatedBody, TranslateToggle, translateFailedText, useChatTranslation } from './ChatTranslate'

export default function ProjectChat({ projectId, currentUserId, initialMessages, initialLoadError = false }) {
  const { t: dict, lang } = useLang()
  const t = dict.projects.detail
  const [messages, setMessages] = useState(initialMessages)
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [loadError] = useState(initialLoadError)
  const [liveError, setLiveError] = useState(false)
  const listRef = useRef(null)
  const translatable = useMemo(() => messages.map((message) => ({ id: message.id, body: message.body, mine: message.author_id === currentUserId })), [messages, currentUserId])
  const translation = useChatTranslation(translatable, lang)

  useEffect(() => {
    const supabase = createClient()
    let active = true
    const channel = supabase
      .channel(`project-chat:${projectId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'project_messages',
        filter: `project_id=eq.${projectId}`,
      }, async ({ new: row }) => {
        if (!active || !row?.id) return
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('username,display_name')
          .eq('id', row.author_id)
          .maybeSingle()
        if (profileError) console.error('Project chat author lookup failed:', profileError)
        if (!active) return
        setMessages((current) => current.some((message) => message.id === row.id)
          ? current
          : [...current, { ...row, profiles: profile || null }].slice(-50))
      })
      .subscribe((status) => {
        if (!active) return
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error('Project chat realtime channel failed:', status)
          setLiveError(true)
        } else if (status === 'SUBSCRIBED') {
          setLiveError(false)
        }
      })

    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [projectId])

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [messages])

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const message = body.trim()
    if (!message) return
    if (message.length > 4000) {
      setError(t.messageTooLong)
      return
    }
    setBusy(true)
    setError('')
    try {
      const result = await sendProjectMessage(projectId, message)
      if (result?.error) {
        setError(result.error === 'rate_limited' ? dict.limits.rateLimited : t.messageError)
        return
      }
      if (result.message) {
        setMessages((current) => current.some((item) => item.id === result.message.id)
          ? current
          : [...current, result.message].slice(-50))
      }
      setBody('')
    } catch (sendError) {
      console.error('Project chat submission failed:', sendError)
      setError(t.messageError)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card min-w-0 space-y-4 rounded-3xl p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold text-ink">{t.chat}</h2>
        <div className="flex items-center gap-2">
          {liveError && <span role="status" className="text-xs text-amber-800">{t.liveError}</span>}
          <TranslateToggle lang={lang} auto={translation.auto} onToggle={translation.toggleAuto} className="bg-paper" />
        </div>
      </div>
      <ul ref={listRef} className="max-h-96 min-h-32 space-y-3 overflow-y-auto rounded-2xl bg-paper p-3" aria-live="polite">
        {messages.length ? messages.map((message) => (
          <li key={message.id} className={`max-w-[90%] break-words rounded-2xl px-3 py-2 text-sm [overflow-wrap:anywhere] ${
            message.author_id === currentUserId ? 'ml-auto bg-ink text-white' : 'bg-white text-ink'
          }`}>
            <p className="mb-1 text-[11px] font-semibold opacity-70">
              {message.profiles?.display_name || (message.profiles?.username ? `@${message.profiles.username}` : '')}
              {' · '}
              <LocalTime value={message.created_at} mode="datetime" />
            </p>
            <TranslatedBody lang={lang} message={message} mine={message.author_id === currentUserId} state={translation.view(message)} onFlip={() => translation.flip(message)} />
          </li>
        )) : (
          <li className="grid min-h-24 place-items-center text-center text-sm text-steel">{t.chatEmpty}</li>
        )}
      </ul>
      {loadError && <p role="alert" className="text-sm text-red-700">{t.chatLoadError}</p>}
      {translation.failed && <p role="status" className="text-xs text-amber-800">{translateFailedText(lang)}</p>}
      <form onSubmit={submit} className="space-y-2">
        <label className="sr-only" htmlFor={`project-chat-${projectId}`}>{t.chatPlaceholder}</label>
        <textarea
          id={`project-chat-${projectId}`}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={4000}
          rows={2}
          placeholder={t.chatPlaceholder}
          className="input min-h-20"
        />
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button disabled={busy || !body.trim()} className="btn min-h-11 w-full rounded-full disabled:opacity-60">
          {t.sendMessage}
        </button>
      </form>
    </section>
  )
}
