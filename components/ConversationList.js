'use client'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { loadMoreConversations } from '@/app/actions-messages'
import LocalTime from './LocalTime'

export default function ConversationList({
  threads,
  initialHasMore,
  currentUserId,
  activeUsername,
  t,
  lang,
}) {
  const [query, setQuery] = useState('')
  const [items, setItems] = useState(threads)
  const [hasMore, setHasMore] = useState(initialHasMore)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    setItems(threads)
    setHasMore(initialHasMore)
  }, [initialHasMore, threads])
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase(lang)
    if (!needle) return items
    return items.filter((thread) => (
      thread.username.toLocaleLowerCase(lang).includes(needle) ||
      String(thread.last_message || '').toLocaleLowerCase(lang).includes(needle)
    ))
  }, [items, lang, query])

  async function loadMore() {
    if (loadingMore || !items.length) return
    setLoadingMore(true)
    setError('')
    const last = items[items.length - 1]
    try {
      const result = await loadMoreConversations(last.last_created_at, last.other_user_id)
      if (result?.error) {
        setError(t.conversationsFailed)
        return
      }
      const existing = new Set(items.map((thread) => thread.other_user_id))
      setItems((current) => [
        ...current,
        ...(result.threads || []).filter((thread) => !existing.has(thread.other_user_id)),
      ])
      setHasMore(Boolean(result.hasMore))
    } catch (loadError) {
      console.error('Loading more conversations failed:', loadError)
      setError(t.conversationsFailed)
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <div className="card flex min-h-0 flex-col overflow-hidden">
      <label htmlFor="conversation-search" className="sr-only">{t.searchLabel}</label>
      <input
        id="conversation-search"
        type="search"
        inputMode="search"
        autoComplete="off"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t.searchPlaceholder}
        className="input m-3 w-auto"
      />
      <div className="min-h-0 flex-1 overflow-y-auto">
        {filtered.length ? (
          <ul className="divide-y divide-line">
            {filtered.map((thread) => {
              const active = thread.username === activeUsername
              const preview = thread.last_sender_id === currentUserId
                ? `${t.you}: ${thread.last_message}`
                : thread.last_message
              return (
                <li key={thread.other_user_id}>
                  <Link
                    href={`/messages/${thread.username}`}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-[4.5rem] items-center gap-3 p-3 transition-colors hover:bg-paper/60 ${active ? 'bg-paper' : ''}`}
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-sm font-extrabold text-heat">
                      {thread.username[0]?.toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate font-bold text-ink">@{thread.username}</span>
                        <time className="shrink-0 text-[11px] text-steel">
                          <LocalTime value={thread.last_created_at} mode="short" />
                        </time>
                      </span>
                      <span className="mt-1 flex items-center justify-between gap-2">
                        <span className="truncate text-sm text-steel">{preview}</span>
                        {thread.unread_count > 0 && (
                          <span className="shrink-0 rounded-full bg-heat px-2 py-0.5 text-[10px] font-extrabold text-ink">
                            {t.unreadCount.replace('{count}', String(thread.unread_count))}
                          </span>
                        )}
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="px-4 pb-5 text-sm text-steel">
            {items.length ? t.noSearchResults : t.emptyBody}
          </p>
        )}
        {error && <p role="alert" className="px-4 py-2 text-xs text-red-700">{error}</p>}
        {hasMore && (
          <button type="button" disabled={loadingMore} onClick={loadMore} className="min-h-11 w-full px-3 text-xs font-semibold text-steel hover:text-ink disabled:opacity-60">
            {loadingMore ? t.loadingConversations : t.loadMoreConversations}
          </button>
        )}
      </div>
    </div>
  )
}
