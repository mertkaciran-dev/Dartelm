'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { buddyText } from '@/lib/i18n-buddy'

// Lets each member read a chat in their own language. Translations come from StudyBuddy (Gemini)
// and are kept on this device, so a message is only translated once.
const AUTO_KEY = 'dartelm_chat_autotranslate_v1'
const CACHE_KEY = 'dartelm_chat_translations_v1'
const DEMO_KEY = 'dartelm_buddy_demo'

function readCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {} } catch { return {} }
}
function writeCache(cache) {
  try {
    const keys = Object.keys(cache)
    const trimmed = keys.length > 600 ? Object.fromEntries(keys.slice(-500).map((k) => [k, cache[k]])) : cache
    localStorage.setItem(CACHE_KEY, JSON.stringify(trimmed))
  } catch {}
}

async function requestTranslations(texts, target) {
  let demo = false
  try { demo = sessionStorage.getItem(DEMO_KEY) === '1' } catch {}
  try {
    const res = await fetch('/api/studybuddy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(demo ? { 'x-studybuddy-demo': '1' } : {}) },
      body: JSON.stringify({ mode: 'translate', target, texts }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !Array.isArray(data.items)) return { error: data.error || 'generic' }
    return { items: data.items }
  } catch {
    return { error: 'generic' }
  }
}

// messages: [{ id, body, mine }]
export function useChatTranslation(messages, lang) {
  const [auto, setAuto] = useState(false)
  const [cache, setCache] = useState({})
  const [shown, setShown] = useState({})
  const [pending, setPending] = useState({})
  const [failed, setFailed] = useState(false)
  const busyRef = useRef(false)

  useEffect(() => {
    setCache(readCache())
    try { setAuto(localStorage.getItem(AUTO_KEY) === '1') } catch {}
  }, [])

  const keyOf = useCallback((id) => `${lang}:${id}`, [lang])

  const translate = useCallback(async (list) => {
    const todo = list.filter((m) => m && m.id && m.body && !cache[keyOf(m.id)]).slice(-20)
    if (!todo.length || busyRef.current) return
    busyRef.current = true
    setPending((p) => ({ ...p, ...Object.fromEntries(todo.map((m) => [m.id, true])) }))
    const out = await requestTranslations(todo.map((m) => String(m.body).slice(0, 1000)), lang)
    busyRef.current = false
    setPending((p) => { const next = { ...p }; todo.forEach((m) => { delete next[m.id] }); return next })
    if (out.error) { setFailed(true); return }
    setFailed(false)
    setCache((prev) => {
      const next = { ...prev }
      todo.forEach((m, i) => { const item = out.items[i] || {}; next[keyOf(m.id)] = { text: String(item.text || ''), same: Boolean(item.same) } })
      writeCache(next)
      return next
    })
  }, [cache, keyOf, lang])

  useEffect(() => {
    if (!auto) return undefined
    const timer = setTimeout(() => { translate(messages.filter((m) => !m.mine)) }, 400)
    return () => clearTimeout(timer)
  }, [auto, messages, translate])

  function toggleAuto() {
    setAuto((on) => {
      const next = !on
      try { localStorage.setItem(AUTO_KEY, next ? '1' : '0') } catch {}
      return next
    })
  }

  function view(message) {
    const hit = cache[keyOf(message.id)]
    const translated = hit && !hit.same && hit.text ? hit.text : ''
    const wantsOriginal = shown[message.id] === 'original'
    return {
      text: translated && !wantsOriginal ? translated : message.body,
      isTranslated: Boolean(translated && !wantsOriginal),
      hasTranslation: Boolean(translated),
      same: Boolean(hit && hit.same),
      pending: Boolean(pending[message.id]),
    }
  }

  function flip(message) {
    const hit = cache[keyOf(message.id)]
    if (!hit) { setShown((s) => ({ ...s, [message.id]: 'translated' })); translate([message]); return }
    setShown((s) => ({ ...s, [message.id]: s[message.id] === 'original' ? 'translated' : 'original' }))
  }

  return { auto, toggleAuto, view, flip, failed }
}

export function TranslateToggle({ lang, auto, onToggle, className = '' }) {
  const tr = buddyText(lang).translate
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={auto}
      title={tr.note}
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${auto ? 'bg-heat/20 text-ink' : 'text-steel hover:bg-white hover:text-ink'} ${className}`}
    >
      <span aria-hidden="true">🌐</span>
      <span>{auto ? tr.on : tr.auto}</span>
    </button>
  )
}

export function TranslatedBody({ lang, message, state, onFlip, mine }) {
  const tr = buddyText(lang).translate
  return (
    <>
      <p className="whitespace-pre-wrap">{state.text}</p>
      {!mine && !state.same && (
        <button
          type="button"
          onClick={onFlip}
          disabled={state.pending}
          className={`mt-1 inline-flex min-h-8 items-center gap-1 rounded-full text-[11px] font-semibold ${mine ? 'text-white/70' : 'text-steel hover:text-ink'} disabled:opacity-60`}
        >
          <span aria-hidden="true">🌐</span>
          {state.pending ? tr.translating : state.isTranslated ? `${tr.translated} · ${tr.original}` : state.hasTranslation ? tr.showTranslation : tr.translate}
        </button>
      )}
    </>
  )
}

export function translateFailedText(lang) {
  return buddyText(lang).translate.failed
}
