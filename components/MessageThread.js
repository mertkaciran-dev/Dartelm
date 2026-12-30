'use client'
import LocalTime from './LocalTime'
import { useLang } from './LanguageProvider'
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
  blockUser,
  deleteMessage,
  loadEarlierMessages,
  markMessagesRead,
  reportUser,
  sendMessage,
} from '@/app/actions-messages'
import AvatarFill from '@/components/AvatarFill'
import { TranslatedBody, TranslateToggle, translateFailedText, useChatTranslation } from '@/components/ChatTranslate'

const IMAGE_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}
const MAX_IMAGE_BYTES = 5 * 1024 * 1024

export default function MessageThread({
  initialMessages,
  initialHasMore,
  initialReadError,
  currentUserId,
  other,
  t,
  lang,
}) {
  const router = useRouter()
  const { t: dict } = useLang()
  const rateLimitedText = dict.limits.rateLimited
  const [messages, setMessages] = useState(initialMessages)
  const [hasMore, setHasMore] = useState(initialHasMore)
  const [body, setBody] = useState('')
  const [selectedImage, setSelectedImage] = useState(null)
  const [typing, setTyping] = useState(false)
  const [imagePreview, setImagePreview] = useState(null)
  const [busy, setBusy] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [blockConfirm, setBlockConfirm] = useState(false)
  const [error, setError] = useState(initialReadError ? t.readFailed : '')
  const [info, setInfo] = useState('')
  const [liveError, setLiveError] = useState(false)
  const scrollRef = useRef(null)
  const imageInputRef = useRef(null)
  const channelRef = useRef(null)
  const typingTimerRef = useRef(null)
  const typingStartedRef = useRef(false)
  const hasMountedMessagesRef = useRef(false)
  const translatable = useMemo(() => messages.map((message) => ({ id: message.id, body: message.body, mine: message.sender_id === currentUserId })), [messages, currentUserId])
  const translation = useChatTranslation(translatable, lang)

  useEffect(() => {
    const supabase = createClient()
    const topic = `chat:${[currentUserId, other.id].sort().join(':')}`
    let active = true
    const channel = supabase
      .channel(topic, { config: { private: true, broadcast: { self: false } } })
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (payload?.userId === other.id) {
          setTyping(Boolean(payload.typing))
        }
      })
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'messages',
        filter: `sender_id=eq.${other.id}`,
      }, handleMessageChange)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'messages',
        filter: `recipient_id=eq.${other.id}`,
      }, handleMessageChange)
      .subscribe((status) => {
        if (!active) return
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error('Message realtime channel failed:', status)
          setLiveError(true)
        } else if (status === 'SUBSCRIBED') {
          setLiveError(false)
        }
      })

    channelRef.current = channel
    async function handleMessageChange(payload) {
      if (!active) return
      const row = payload.new
      if (!row?.id) return
      if (payload.eventType === 'INSERT') {
        let attachmentUrl = null
        if (row.attachment_path) {
          const { data, error: signedUrlError } = await supabase
            .storage
            .from('message-media')
            .createSignedUrl(row.attachment_path, 3600)
          if (signedUrlError) {
            console.error('Could not sign message attachment URL:', signedUrlError)
          } else {
            attachmentUrl = data?.signedUrl || null
          }
        }
        if (!active) return
        setMessages((current) => current.some((message) => message.id === row.id)
          ? current
          : [...current, { ...row, attachment_url: attachmentUrl }])
        if (row.recipient_id === currentUserId) {
          const result = await markMessagesRead(other.id)
          if (result?.error) {
            setError(t.readFailed)
          } else {
            setMessages((current) => current.map((message) => (
              message.id === row.id ? { ...message, read_at: new Date().toISOString() } : message
            )))
            router.refresh()
          }
        }
      } else if (payload.eventType === 'UPDATE') {
        setMessages((current) => current.map((message) => (
          message.id === row.id ? { ...message, ...row } : message
        )))
      } else if (payload.eventType === 'DELETE') {
        setMessages((current) => current.filter((message) => message.id !== payload.old?.id))
      }
    }

    return () => {
      active = false
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current)
      channelRef.current = null
      void supabase.removeChannel(channel)
    }
  }, [currentUserId, other.id, t])

  useEffect(() => {
    const container = scrollRef.current
    if (!container) return
    if (!hasMountedMessagesRef.current) {
      container.scrollTop = container.scrollHeight
      hasMountedMessagesRef.current = true
      return
    }
    const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 160
    if (isNearBottom) container.scrollTop = container.scrollHeight
  }, [messages])

  useEffect(() => {
    if (!selectedImage) {
      setImagePreview(null)
      return undefined
    }
    const url = URL.createObjectURL(selectedImage)
    setImagePreview(url)
    return () => URL.revokeObjectURL(url)
  }, [selectedImage])

  function broadcastTyping(isTyping) {
    const channel = channelRef.current
    if (!channel) return
    void channel.send({
      type: 'broadcast',
      event: 'typing',
      payload: { userId: currentUserId, typing: isTyping },
    }).then(({ status }) => {
      if (status === 'error') setLiveError(true)
    }).catch((broadcastError) => {
      console.error('Could not broadcast typing state:', broadcastError)
      setLiveError(true)
    })
  }

  function handleBodyChange(event) {
    const value = event.target.value
    setBody(value)
    if (value.trim() && !typingStartedRef.current) {
      typingStartedRef.current = true
      broadcastTyping(true)
    }
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current)
    typingTimerRef.current = window.setTimeout(() => {
      typingStartedRef.current = false
      broadcastTyping(false)
    }, 1200)
  }

  function handleImageChange(event) {
    const image = event.target.files?.[0] || null
    setError('')
    if (!image) {
      setSelectedImage(null)
      return
    }
    if (!Object.prototype.hasOwnProperty.call(IMAGE_TYPES, image.type) || image.size > MAX_IMAGE_BYTES) {
      setSelectedImage(null)
      event.target.value = ''
      setError(t.invalidImage)
      return
    }
    setSelectedImage(image)
  }

  async function handleSend(event) {
    event.preventDefault()
    if (busy) return
    const messageBody = body.trim()
    if (!messageBody || messageBody.length > 4000) return
    setBusy(true)
    setError('')
    setInfo('')
    const supabase = createClient()
    let uploadedPath = null
    try {
      const formData = new FormData()
      formData.set('body', messageBody)
      if (selectedImage) {
        const { data: { user }, error: authError } = await supabase.auth.getUser()
        if (authError || !user || user.id !== currentUserId) {
          console.error('Could not verify session before image upload:', authError)
          setError(t.uploadFailed)
          return
        }
        const fileName = `${crypto.randomUUID()}.${IMAGE_TYPES[selectedImage.type]}`
        uploadedPath = `${user.id}/${fileName}`
        const { error: uploadError } = await supabase.storage
          .from('message-media')
          .upload(uploadedPath, selectedImage, {
            contentType: selectedImage.type,
            cacheControl: '3600',
            upsert: false,
          })
        if (uploadError) {
          console.error('Message image upload failed:', uploadError)
          setError(t.uploadFailed)
          return
        }
        formData.set('attachment_path', uploadedPath)
      }

      const result = await sendMessage(other.id, other.username, formData)
      if (result?.error || !result?.message) {
        if (uploadedPath) {
          const { error: cleanupError } = await supabase.storage.from('message-media').remove([uploadedPath])
          if (cleanupError) console.error('Could not remove unsent message image:', cleanupError)
        }
        setError(result?.error === 'rate_limited' ? rateLimitedText : t.sendFailed)
        return
      }
      let attachmentUrl = null
      if (result.message.attachment_path) {
        const { data, error: signedUrlError } = await supabase
          .storage
          .from('message-media')
          .createSignedUrl(result.message.attachment_path, 3600)
        if (signedUrlError) {
          console.error('Could not sign sent message attachment URL:', signedUrlError)
          setError(t.attachmentUnavailable)
        } else {
          attachmentUrl = data?.signedUrl || null
        }
      }
      setMessages((current) => current.some((message) => message.id === result.message.id)
        ? current
        : [...current, { ...result.message, attachment_url: attachmentUrl }])
      setBody('')
      setSelectedImage(null)
      if (imageInputRef.current) imageInputRef.current.value = ''
      typingStartedRef.current = false
      broadcastTyping(false)
      router.refresh()
    } catch (sendError) {
      console.error('Message submission failed:', sendError)
      if (uploadedPath) {
        const { error: cleanupError } = await supabase.storage.from('message-media').remove([uploadedPath])
        if (cleanupError) console.error('Could not remove unsent message image:', cleanupError)
      }
      setError(t.sendFailed)
    } finally {
      setBusy(false)
    }
  }

  async function handleLoadOlder() {
    if (loadingOlder || !messages.length) return
    setLoadingOlder(true)
    setError('')
    const container = scrollRef.current
    const oldHeight = container?.scrollHeight || 0
    try {
      const result = await loadEarlierMessages(other.id, messages[0].created_at)
      if (result?.error) {
        setError(t.olderFailed)
        return
      }
      const older = result.messages || []
      setMessages((current) => {
        const knownIds = new Set(current.map((message) => message.id))
        return [...older.filter((message) => !knownIds.has(message.id)), ...current]
      })
      setHasMore(Boolean(result.hasMore))
      requestAnimationFrame(() => {
        if (container) container.scrollTop += container.scrollHeight - oldHeight
      })
    } catch (loadError) {
      console.error('Could not load older messages:', loadError)
      setError(t.olderFailed)
    } finally {
      setLoadingOlder(false)
    }
  }

  async function handleDelete(messageId) {
    setError('')
    try {
      const result = await deleteMessage(messageId)
      if (result?.error) {
        setError(t.deleteFailed)
        return
      }
      setMessages((current) => current.filter((message) => message.id !== messageId))
    } catch (deleteError) {
      console.error('Message deletion request failed:', deleteError)
      setError(t.deleteFailed)
    }
  }

  async function handleBlock() {
    setBusy(true)
    setError('')
    try {
      const result = await blockUser(other.id)
      if (result?.error) {
        setError(t.blockFailed)
        return
      }
      router.replace('/messages')
      router.refresh()
    } catch (blockError) {
      console.error('Block request failed:', blockError)
      setError(t.blockFailed)
    } finally {
      setBusy(false)
    }
  }

  async function handleReport(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await reportUser(other.id, new FormData(event.currentTarget))
      if (result?.error) {
        setError(result.error === 'rate_limited' ? rateLimitedText : t.reportFailed)
        return
      }
      setReportOpen(false)
      setInfo(t.reportSent)
    } catch (reportError) {
      console.error('Report submission failed:', reportError)
      setError(t.reportFailed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card flex h-[calc(100dvh-12rem-env(safe-area-inset-bottom))] min-h-[24rem] flex-col overflow-hidden lg:h-[calc(100dvh-12rem)]">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line bg-paper/50 px-3 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link href="/messages" className="min-h-11 rounded-full px-2 py-3 text-xs font-medium text-steel hover:text-ink lg:hidden">
            {t.backToMessages}
          </Link>
          <Link href={`/u/${other.username}`} className="flex min-w-0 items-center gap-2.5 font-extrabold text-ink hover:underline">
            <span className="relative overflow-hidden grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-heat">
              <AvatarFill path={other?.avatar_path} letter={other.username[0]?.toUpperCase()} />
            </span>
            <span className="truncate">@{other.username}</span>
          </Link>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <TranslateToggle lang={lang} auto={translation.auto} onToggle={translation.toggleAuto} />
          <Link href={`/u/${other.username}`} aria-label={t.openProfile} className="min-h-11 rounded-full px-3 py-3 text-xs font-semibold text-steel hover:bg-white hover:text-ink">
            {t.openProfile}
          </Link>
          <button type="button" onClick={() => { setBlockConfirm((open) => !open); setReportOpen(false) }} className="min-h-11 rounded-full px-3 py-2 text-xs font-semibold text-steel hover:bg-white hover:text-ink">
            {t.block}
          </button>
          <button type="button" onClick={() => { setReportOpen((open) => !open); setBlockConfirm(false) }} className="min-h-11 rounded-full px-3 py-2 text-xs font-semibold text-steel hover:bg-white hover:text-ink">
            {t.report}
          </button>
        </div>
      </header>

      {(blockConfirm || reportOpen) && (
        <div className="shrink-0 border-b border-line bg-paper/60 p-3 sm:px-5">
          {blockConfirm && (
            <div className="flex flex-wrap items-center gap-3">
              <p className="min-w-0 flex-1 text-sm text-ink">{t.blockConfirm}</p>
              <button type="button" disabled={busy} onClick={handleBlock} className="min-h-11 rounded-full bg-red-600 px-4 text-sm font-bold text-white disabled:opacity-60">
                {t.confirmBlock}
              </button>
              <button type="button" onClick={() => setBlockConfirm(false)} className="min-h-11 rounded-full px-3 text-sm text-steel">
                {t.cancel}
              </button>
            </div>
          )}
          {reportOpen && (
            <form onSubmit={handleReport} className="space-y-2">
              <label htmlFor="report-reason" className="block text-sm font-semibold text-ink">{t.reportReason}</label>
              <textarea id="report-reason" name="reason" required minLength={5} maxLength={1000} rows={2} placeholder={t.reportPlaceholder} className="input" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setReportOpen(false)} className="min-h-11 rounded-full px-3 text-sm text-steel">{t.cancel}</button>
                <button disabled={busy} className="btn min-h-11 rounded-full px-4">{t.submitReport}</button>
              </div>
            </form>
          )}
        </div>
      )}

      {translation.failed && <p role="status" className="shrink-0 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">{translateFailedText(lang)}</p>}
      {liveError && <p role="status" className="shrink-0 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">{t.realtimeError}</p>}
      {error && <p role="alert" className="shrink-0 border-b border-red-100 bg-red-50 px-4 py-2 text-xs text-red-700">{error}</p>}
      {info && <p role="status" aria-live="polite" className="shrink-0 border-b border-emerald-100 bg-emerald-50 px-4 py-2 text-xs text-emerald-800">{info}</p>}

      <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3 sm:p-5">
        {hasMore && (
          <div className="text-center">
            <button type="button" disabled={loadingOlder} onClick={handleLoadOlder} className="min-h-11 rounded-full px-4 text-xs font-semibold text-steel underline underline-offset-4 disabled:opacity-60">
              {loadingOlder ? t.loadingOlder : t.loadOlder}
            </button>
          </div>
        )}
        {!messages.length && <p className="py-12 text-center text-sm text-steel">{t.startConversation}</p>}
        {messages.map((message) => {
          const mine = message.sender_id === currentUserId
          return (
            <article key={message.id} className={mine ? 'flex justify-end' : 'flex justify-start'}>
              <div className={`group relative max-w-[88%] break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed sm:max-w-[76%] ${
                mine ? 'rounded-br-sm bg-ink text-white' : 'rounded-bl-sm border border-line bg-paper/70 text-ink'
              }`}>
                {message.body && <TranslatedBody lang={lang} message={message} mine={mine} state={translation.view(message)} onFlip={() => translation.flip(message)} />}
                {message.attachment_url ? (
                  <a href={message.attachment_url} target="_blank" rel="noreferrer" className="mt-2 block">
                    <img src={message.attachment_url} alt={t.imageAlt} className="max-h-64 max-w-full rounded-xl object-contain" />
                  </a>
                ) : message.attachment_path ? (
                  <p className="mt-2 text-xs opacity-80">{t.attachmentUnavailable}</p>
                ) : null}
                <div className={`mt-1 flex flex-wrap items-center justify-end gap-2 text-[10px] ${mine ? 'text-white/60' : 'text-steel'}`}>
                  <LocalTime value={message.created_at} mode="time" />
                  {mine && message.read_at && <span>{t.read}</span>}
                  {mine && (
                    <button
                      type="button"
                      aria-label={t.deleteMessage}
                      onClick={() => handleDelete(message.id)}
                      className="min-h-11 rounded-full px-2 text-[10px] font-semibold text-white/70 hover:text-white"
                    >
                      {t.deleteMessage}
                    </button>
                  )}
                </div>
              </div>
            </article>
          )
        })}
        {typing && <p className="px-2 text-xs italic text-steel" aria-live="polite">{t.typing}</p>}
      </div>

      <form onSubmit={handleSend} className="shrink-0 border-t border-line bg-white p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:p-3 lg:pb-3">
        {selectedImage && (
          <div className="mb-2 flex items-center gap-3 rounded-xl bg-paper p-2">
            {imagePreview && <img src={imagePreview} alt="" className="h-12 w-12 rounded-lg object-cover" />}
            <span className="min-w-0 flex-1 truncate text-xs text-steel">{selectedImage.name}</span>
            <button type="button" onClick={() => { setSelectedImage(null); if (imageInputRef.current) imageInputRef.current.value = '' }} aria-label={t.removeImage} className="min-h-11 min-w-11 rounded-full text-lg text-steel hover:bg-white">×</button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <input
            ref={imageInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label={t.attachImage}
            onChange={handleImageChange}
            className="sr-only"
          />
          <button type="button" onClick={() => imageInputRef.current?.click()} aria-label={t.attachImage} className="grid min-h-11 min-w-11 shrink-0 place-items-center rounded-full border border-line text-xl text-steel hover:bg-paper">+</button>
          <label htmlFor="message-body" className="sr-only">{t.messagePlaceholder}</label>
          <textarea
            id="message-body"
            name="body"
            required
            maxLength={4000}
            rows={1}
            value={body}
            onChange={handleBodyChange}
            placeholder={t.messagePlaceholder}
            enterKeyHint="send"
            className="input min-h-11 min-w-0 flex-1 resize-none py-2.5"
          />
          <button disabled={busy || !body.trim()} className="btn min-h-11 shrink-0 rounded-full px-4 disabled:opacity-60">
            {busy ? t.sending : t.send}
          </button>
        </div>
      </form>
    </div>
  )
}
