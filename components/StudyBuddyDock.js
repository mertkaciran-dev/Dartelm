'use client'
import { Fragment, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useLang } from './LanguageProvider'
import { SparklesIcon } from './Icons'
import { buddyText } from '@/lib/i18n-buddy'

// The StudyBuddy helper that floats on every page: summarize or explain the page, answer anything,
// and look the way the member likes (a light dot or an animal, a color, a name, left or right, normal or small).
const PREFS_KEY = 'dartelm_buddy_v1'
const CHAT_KEY = 'dartelm_buddy_chat_v1'
const GREET_KEY = 'dartelm_buddy_greeted'
const DEMO_KEY = 'dartelm_buddy_demo'
const AVATARS = { dot: '', cat: '🐱', fox: '🦊', owl: '🦉', panda: '🐼', dog: '🐶', bunny: '🐰', dragon: '🐲', robot: '🤖' }
const COLORS = {
  amber: 'from-amber-300 to-orange-500',
  violet: 'from-violet-400 to-indigo-600',
  emerald: 'from-emerald-300 to-teal-600',
  rose: 'from-pink-300 to-rose-600',
  sky: 'from-sky-300 to-blue-600',
}
const DEFAULTS = { avatar: 'dot', color: 'amber', name: '', side: 'right', size: 'normal' }
const HIDDEN_ON = ['/studybuddy', '/login', '/signup', '/reset-password', '/forgot-password']

function readPrefs() {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}')
    return {
      avatar: AVATARS[saved.avatar] !== undefined ? saved.avatar : DEFAULTS.avatar,
      color: COLORS[saved.color] ? saved.color : DEFAULTS.color,
      name: typeof saved.name === 'string' ? saved.name.slice(0, 20) : '',
      side: saved.side === 'left' ? 'left' : 'right',
      size: saved.size === 'mini' ? 'mini' : 'normal',
    }
  } catch {
    return DEFAULTS
  }
}

function pageSnapshot() {
  const main = document.querySelector('main')
  const text = String((main && main.innerText) || document.body.innerText || '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 7000)
  return { title: document.title.slice(0, 200), path: window.location.pathname.slice(0, 300), text }
}

function splitAnswer(raw, live) {
  let text = String(raw || '')
  const error = text.match(/^\[\[error:([a-z_]+)\]\]$/)
  if (error) return { main: '', followups: [], error: error[1] }
  let followups = []
  const at = text.indexOf('[[next]]')
  if (at >= 0) {
    followups = text.slice(at + 8).split('||').map((q) => q.replace(/\s+/g, ' ').trim()).filter((q) => q && q.length < 120).slice(0, 3)
    text = text.slice(0, at)
  } else if (live) {
    const tail = text.lastIndexOf('[[')
    if (tail >= 0 && tail > text.length - 12) text = text.slice(0, tail)
  }
  return { main: text.trimEnd(), followups: live ? [] : followups, error: null }
}

function inline(text, key) {
  return String(text).split(/(\*\*[^*]+\*\*|`[^`\n]+`)/g).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={key + i} className="font-bold text-ink">{part.slice(2, -2)}</strong>
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) return <code key={key + i} className="rounded bg-ink/[0.06] px-1 font-mono text-[0.85em]">{part.slice(1, -1)}</code>
    return <Fragment key={key + i}>{part}</Fragment>
  })
}

function MiniText({ text }) {
  const blocks = []
  String(text || '').split(/```/).forEach((chunk, ci) => {
    if (ci % 2 === 1) {
      const code = chunk.replace(/^[a-zA-Z0-9+#.-]*\n/, '').replace(/\n$/, '')
      blocks.push(<pre key={`c${ci}`} className="overflow-x-auto rounded-xl bg-[#0B1220] p-3 font-mono text-[11px] leading-relaxed text-slate-100">{code}</pre>)
      return
    }
    let list = null
    const flush = () => {
      if (!list) return
      const Tag = list.ordered ? 'ol' : 'ul'
      blocks.push(<Tag key={`l${ci}-${blocks.length}`} className={`space-y-1 pl-5 ${list.ordered ? 'list-decimal' : 'list-disc marker:text-heat'}`}>{list.items.map((item, i) => <li key={i}>{inline(item, `i${i}-`)}</li>)}</Tag>)
      list = null
    }
    for (const raw of chunk.split('\n')) {
      const line = raw.trim()
      const bullet = line.match(/^[-*•]\s+(.*)$/)
      const numbered = line.match(/^\d+[.)]\s+(.*)$/)
      const heading = line.match(/^#{1,4}\s+(.*)$/)
      if (bullet || numbered) {
        const ordered = Boolean(numbered)
        if (!list || list.ordered !== ordered) { flush(); list = { ordered, items: [] } }
        list.items.push((bullet || numbered)[1])
        continue
      }
      flush()
      if (!line || /^\|?[-:| ]+\|?$/.test(line)) continue
      if (heading) blocks.push(<p key={`h${ci}-${blocks.length}`} className="font-extrabold text-ink">{inline(heading[1], 'h')}</p>)
      else blocks.push(<p key={`p${ci}-${blocks.length}`}>{inline(line.replace(/^>\s?/, '').replace(/\|/g, ' · ').replace(/^ · | · $/g, ''), `p${blocks.length}-`)}</p>)
    }
    flush()
  })
  return <div className="space-y-2 text-[13px] leading-relaxed text-ink/90">{blocks}</div>
}

function Avatar({ prefs, size = 'normal', active = false }) {
  const big = size === 'normal'
  const emoji = AVATARS[prefs.avatar]
  return (
    <span className={`relative grid place-items-center rounded-full bg-gradient-to-br ${COLORS[prefs.color]} text-white shadow-lg ring-2 ring-white/80 ${big ? 'h-14 w-14' : 'h-10 w-10'}`}>
      {!active && <span className="sb-ring absolute inset-0 rounded-full" aria-hidden="true" />}
      {emoji ? <span className={big ? 'text-[1.7rem] leading-none' : 'text-xl leading-none'} aria-hidden="true">{emoji}</span> : <SparklesIcon className={big ? 'h-6 w-6' : 'h-4 w-4'} />}
    </span>
  )
}

export default function StudyBuddyDock() {
  const { t, lang } = useLang()
  const d = buddyText(lang).dock
  const errors = (t.studyBuddy && t.studyBuddy.errors) || {}
  const pathname = usePathname() || '/'
  const [ready, setReady] = useState(false)
  const [prefs, setPrefs] = useState(DEFAULTS)
  const [open, setOpen] = useState(false)
  const [view, setView] = useState('chat')
  const [greet, setGreet] = useState(false)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [error, setError] = useState('')
  const [needsSignIn, setNeedsSignIn] = useState(false)
  const [copied, setCopied] = useState(-1)
  const abortRef = useRef(null)
  const endRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    setPrefs(readPrefs())
    try {
      setMessages(JSON.parse(sessionStorage.getItem(CHAT_KEY) || '[]').slice(-20))
      if (new URLSearchParams(window.location.search).get('demo') === '1') sessionStorage.setItem(DEMO_KEY, '1')
      const today = new Date().toISOString().slice(0, 10)
      if (localStorage.getItem(GREET_KEY) !== today) {
        localStorage.setItem(GREET_KEY, today)
        setTimeout(() => setGreet(true), 2500)
        setTimeout(() => setGreet(false), 9500)
      }
    } catch {}
    setReady(true)
  }, [])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    setTimeout(() => inputRef.current?.focus(), 50)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }) }, [messages, open])

  function savePrefs(change) {
    setPrefs((prev) => {
      const next = { ...prev, ...change }
      try { localStorage.setItem(PREFS_KEY, JSON.stringify(next)) } catch {}
      return next
    })
  }

  function saveMessages(list) {
    setMessages(list)
    try { sessionStorage.setItem(CHAT_KEY, JSON.stringify(list.slice(-20))) } catch {}
  }

  async function ask(question) {
    const message = String(question || '').trim().slice(0, 2000)
    if (!message || streaming) return
    setError('')
    setNeedsSignIn(false)
    const history = messages.slice(-8).map((m) => ({ role: m.role, text: m.role === 'assistant' ? splitAnswer(m.text).main : m.text }))
    const base = [...messages, { role: 'user', text: message }]
    saveMessages([...base, { role: 'assistant', text: '' }])
    setInput('')
    setStreaming(true)
    const ctrl = new AbortController()
    abortRef.current = ctrl
    let demo = false
    try { demo = sessionStorage.getItem(DEMO_KEY) === '1' } catch {}
    let text = ''
    let failure = ''
    try {
      const res = await fetch('/api/studybuddy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(demo ? { 'x-studybuddy-demo': '1' } : {}) },
        body: JSON.stringify({ mode: 'page', answerLang: 'auto', level: 'beginner', style: 'explain', message, history, page: pageSnapshot() }),
        signal: ctrl.signal,
      })
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}))
        failure = data.error || 'generic'
      } else {
        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        let last = 0
        for (;;) {
          const { value, done } = await reader.read()
          if (done) break
          text += decoder.decode(value, { stream: true })
          if (Date.now() - last > 40) { last = Date.now(); setMessages([...base, { role: 'assistant', text }]) }
        }
      }
    } catch (err) {
      if (!(err && err.name === 'AbortError')) failure = text ? '' : 'generic'
    }
    setStreaming(false)
    abortRef.current = null
    const parsed = splitAnswer(text)
    if (failure || parsed.error) {
      const code = failure || parsed.error
      if (code === 'auth') setNeedsSignIn(true)
      else setError(errors[code] || errors.generic || '')
      saveMessages(messages)
      setInput(message)
      return
    }
    saveMessages(text ? [...base, { role: 'assistant', text }] : base)
  }

  if (!ready || HIDDEN_ON.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null

  const name = prefs.name || d.defaultName
  const sideClass = prefs.side === 'left' ? 'left-3 sm:left-6' : 'right-3 sm:right-6'
  // In a chat the send button sits at the bottom, so the helper waits a little higher there.
  const lifted = pathname.startsWith('/messages/') || pathname.includes('/studio')
  const bottomClass = lifted ? 'bottom-[calc(10rem+env(safe-area-inset-bottom))] lg:bottom-32' : 'bottom-[calc(5.25rem+env(safe-area-inset-bottom))] lg:bottom-6'
  const actions = ['summarize', 'explain', 'todo', 'translate']
  const lastIndex = messages.length - 1

  return (
    <>
      <style>{`@keyframes sbFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}@keyframes sbRing{0%{box-shadow:0 0 0 0 rgba(227,167,47,.45)}100%{box-shadow:0 0 0 14px rgba(227,167,47,0)}}.sb-float{animation:sbFloat 3.2s ease-in-out infinite}.sb-ring{animation:sbRing 2.6s ease-out infinite}@media (prefers-reduced-motion:reduce){.sb-float,.sb-ring{animation:none}}`}</style>

      {!open && (
        <div className={`fixed z-40 flex items-end gap-2 ${bottomClass} ${sideClass} ${prefs.side === 'left' ? 'flex-row-reverse' : ''}`}>
          {greet && (
            <button type="button" onClick={() => { setGreet(false); setOpen(true) }} className="mb-2 max-w-[14rem] rounded-2xl border border-line bg-white px-3.5 py-2.5 text-left text-xs font-semibold text-ink shadow-elevated">
              {d.greeting}
            </button>
          )}
          <button type="button" onClick={() => { setView('chat'); setOpen(true); setGreet(false) }} aria-label={`${d.open}: ${name}`} title={name} className="sb-float rounded-full focus:outline-none focus-visible:ring-4 focus-visible:ring-heat/40">
            <Avatar prefs={prefs} size={prefs.size} />
          </button>
        </div>
      )}

      {open && (
        <div
          role="dialog"
          aria-label={name}
          className={`fixed inset-x-2 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 flex max-h-[min(78vh,40rem)] flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-2xl sm:inset-x-auto sm:w-[25rem] lg:bottom-6 ${prefs.side === 'left' ? 'sm:left-6' : 'sm:right-6'}`}
        >
          <div className="relative flex items-center gap-3 overflow-hidden bg-[#0B1220] px-4 py-3 text-white">
            <div className="lp-blob lp-blob-a -right-10 -top-14 h-36 w-36 bg-heat/30" aria-hidden="true" />
            <Avatar prefs={prefs} size="mini" active />
            <div className="relative min-w-0 flex-1">
              <p className="truncate text-sm font-extrabold">{name}</p>
              <p className="truncate text-[11px] text-white/60">{d.onPage}</p>
            </div>
            <button type="button" onClick={() => setView(view === 'chat' ? 'look' : 'chat')} className="relative min-h-9 rounded-full border border-white/15 px-3 text-[11px] font-semibold text-white/85 hover:bg-white/10">{view === 'chat' ? d.customize : d.done}</button>
            <button type="button" onClick={() => setOpen(false)} aria-label={d.close} className="relative grid h-9 w-9 place-items-center rounded-full text-xl text-white/70 hover:bg-white/10 hover:text-white">×</button>
          </div>

          {view === 'look' ? (
            <div className="space-y-4 overflow-y-auto p-4">
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-steel">{d.avatar}</p>
                <div className="grid grid-cols-5 gap-2">
                  {Object.keys(AVATARS).map((key) => (
                    <button key={key} type="button" onClick={() => savePrefs({ avatar: key })} aria-pressed={prefs.avatar === key} title={d.avatars[key]} className={`flex flex-col items-center gap-1 rounded-2xl border p-1.5 text-[10px] font-semibold ${prefs.avatar === key ? 'border-ink bg-paper text-ink' : 'border-line text-steel hover:border-ink/30'}`}>
                      <Avatar prefs={{ ...prefs, avatar: key }} size="mini" active />
                      <span className="truncate">{d.avatars[key]}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-steel">{d.color}</p>
                <div className="flex flex-wrap gap-2">
                  {Object.keys(COLORS).map((key) => (
                    <button key={key} type="button" onClick={() => savePrefs({ color: key })} aria-pressed={prefs.color === key} aria-label={d.colors[key]} title={d.colors[key]} className={`h-9 w-9 rounded-full bg-gradient-to-br ${COLORS[key]} ${prefs.color === key ? 'ring-4 ring-ink/25' : ''}`} />
                  ))}
                </div>
              </div>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-steel">{d.name}</span>
                <input value={prefs.name} maxLength={20} onChange={(e) => savePrefs({ name: e.target.value })} placeholder={d.defaultName} className="input" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                {[['side', d.side, [['left', d.left], ['right', d.right]]], ['size', d.size, [['normal', d.normal], ['mini', d.mini]]]].map(([key, label, options]) => (
                  <div key={key}>
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-steel">{label}</p>
                    <div className="flex rounded-full border border-line p-1">
                      {options.map(([value, text]) => (
                        <button key={value} type="button" onClick={() => savePrefs({ [key]: value })} aria-pressed={prefs[key] === value} className={`min-h-9 flex-1 rounded-full text-xs font-semibold ${prefs[key] === value ? 'bg-ink text-white' : 'text-ink/75'}`}>{text}</button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <button type="button" onClick={() => setView('chat')} className="btn-heat w-full rounded-full">{d.done}</button>
            </div>
          ) : (
            <>
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-paper/60 p-3">
                {messages.length === 0 && (
                  <div className="rounded-2xl bg-white p-3 text-[13px] text-ink shadow-soft">
                    <p className="font-semibold">{d.greeting}</p>
                  </div>
                )}
                {messages.map((m, i) => {
                  if (m.role === 'user') return <div key={i} className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-ink px-3 py-2 text-[13px] text-white">{m.text}</div>
                  const live = streaming && i === lastIndex
                  const parsed = splitAnswer(m.text, live)
                  return (
                    <div key={i} className="max-w-[94%]">
                      <div className="rounded-2xl rounded-tl-md bg-white px-3 py-2.5 shadow-soft">
                        {parsed.main ? <MiniText text={parsed.main} /> : <p className="text-[13px] text-steel">{d.thinking}</p>}
                      </div>
                      {!live && parsed.main && (
                        <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(parsed.main); setCopied(i); setTimeout(() => setCopied(-1), 1500) } catch {} }} className="mt-1 min-h-8 px-1 text-[11px] font-semibold text-steel hover:text-ink">{copied === i ? `✓ ${d.copied}` : d.copy}</button>
                      )}
                      {!live && i === lastIndex && parsed.followups.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {parsed.followups.map((q) => <button key={q} type="button" onClick={() => ask(q)} className="min-h-8 rounded-full border border-heat/40 bg-heat/10 px-2.5 text-left text-[11px] font-semibold text-ink hover:bg-heat/20">{q}</button>)}
                        </div>
                      )}
                    </div>
                  )
                })}
                {needsSignIn && (
                  <div className="rounded-2xl border border-line bg-white p-3 text-[13px]">
                    <p className="font-bold text-ink">{d.signIn.title}</p>
                    <p className="mt-1 text-steel">{d.signIn.body}</p>
                    <div className="mt-2 flex gap-2">
                      <Link href="/signup" className="btn-heat min-h-9 rounded-full px-4 text-xs">{d.signIn.signup}</Link>
                      <Link href="/login" className="btn-ghost min-h-9 rounded-full px-4 text-xs">{d.signIn.login}</Link>
                    </div>
                  </div>
                )}
                {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-800" role="alert">{error}</p>}
                <div ref={endRef} />
              </div>
              <div className="border-t border-line bg-white p-2.5">
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {actions.map((key) => (
                    <button key={key} type="button" disabled={streaming} onClick={() => ask(d.actions[key].prompt)} className="min-h-8 shrink-0 rounded-full border border-line bg-white px-3 text-[11px] font-semibold text-ink/80 hover:border-ink/40 disabled:opacity-50">{d.actions[key].label}</button>
                  ))}
                </div>
                <form onSubmit={(e) => { e.preventDefault(); ask(input) }} className="flex items-end gap-1.5">
                  <textarea
                    ref={inputRef}
                    value={input}
                    rows={1}
                    maxLength={2000}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(input) } }}
                    placeholder={d.placeholder}
                    aria-label={d.placeholder}
                    className="max-h-28 min-h-10 flex-1 resize-none rounded-xl border border-line px-3 py-2 text-[13px] text-ink focus:border-ink/40 focus:outline-none"
                  />
                  {streaming
                    ? <button type="button" onClick={() => abortRef.current?.abort()} className="btn min-h-10 rounded-xl px-3 text-xs">{d.stop}</button>
                    : <button type="submit" disabled={!input.trim()} className="btn-heat min-h-10 rounded-xl px-3 text-xs">{d.send}</button>}
                </form>
                <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-steel">
                  <span className="min-w-0">{d.privacy}</span>
                  <span className="flex shrink-0 gap-2">
                    {messages.length > 0 && <button type="button" onClick={() => { saveMessages([]); setError('') }} className="min-h-8 font-semibold hover:text-ink">{d.clear}</button>}
                    <Link href="/studybuddy" onClick={() => setOpen(false)} className="min-h-8 font-semibold text-ink underline decoration-heat underline-offset-2">{d.full}</Link>
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </>
  )
}
