'use client'
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLang } from './LanguageProvider'
import { ArrowRightIcon, CalendarIcon, CameraIcon, CheckIcon, FolderIcon, LightbulbIcon, MessageIcon, PlusIcon, SearchIcon, SparklesIcon, TrophyIcon, VolumeIcon } from './Icons'

const SETS_KEY = 'dartelm_studybuddy_v1'
const CHATS_KEY = 'dartelm_studybuddy_chats_v2'
const STATS_KEY = 'dartelm_studybuddy_stats_v1'
const PREFS_KEY = 'dartelm_studybuddy_prefs_v1'
const NOTES_MAX = 8000
const IMAGE_MAX_CHARS = 1700000
const STYLES = ['explain', 'steps', 'socratic', 'code', 'exam', 'simple']
const ANSWER_LANGS = [['auto', ''], ['tr', 'Türkçe'], ['en', 'English'], ['es', 'Español'], ['ru', 'Русский'], ['de', 'Deutsch'], ['zh', '中文']]
const SPEECH_LANG = { tr: 'tr-TR', en: 'en-US', es: 'es-ES', ru: 'ru-RU', de: 'de-DE', zh: 'zh-CN' }

let demoHeader = {}
const fill = (text, values) => Object.entries(values).reduce((out, [k, v]) => out.split(`{${k}}`).join(String(v)), String(text || ''))
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
const today = () => new Date().toISOString().slice(0, 10)

function readJson(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null')
    return value == null ? fallback : value
  } catch {
    return fallback
  }
}
function writeJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch {}
}

// ---------- Answer text helpers ----------
function splitAnswer(raw, streaming) {
  let text = String(raw || '')
  const error = text.match(/^\[\[error:([a-z_]+)\]\]$/)
  if (error) return { main: '', followups: [], error: error[1] }
  let followups = []
  const at = text.indexOf('[[next]]')
  if (at >= 0) {
    followups = text.slice(at + 8).split('||').map((q) => q.replace(/\s+/g, ' ').trim()).filter((q) => q && q.length < 120).slice(0, 3)
    text = text.slice(0, at)
  } else if (streaming) {
    const tail = text.lastIndexOf('[[')
    if (tail >= 0 && tail > text.length - 12) text = text.slice(0, tail)
  }
  return { main: text.trimEnd(), followups: streaming ? [] : followups, error: null }
}

function plainText(markdown) {
  return String(markdown || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/^#+\s*/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// ---------- Safe rich text: Markdown subset rendered as React elements. No HTML is ever injected. ----------
function inline(text, keyBase) {
  const parts = String(text).split(/(\*\*[^*]+\*\*|`[^`\n]+`)/g)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={keyBase + i} className="font-bold text-ink">{part.slice(2, -2)}</strong>
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) return <code key={keyBase + i} className="rounded-md bg-ink/[0.06] px-1.5 py-0.5 font-mono text-[0.85em] text-ink">{part.slice(1, -1)}</code>
    return <Fragment key={keyBase + i}>{part}</Fragment>
  })
}

function CodeBlock({ code, language, copyLabel, copiedLabel }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1600) } catch {}
  }
  return (
    <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0B1220]">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wide text-white/50">{language || 'code'}</span>
        <button type="button" onClick={copy} className="min-h-8 rounded-md px-2 text-[11px] font-semibold text-white/70 hover:bg-white/10 hover:text-white">{copied ? `✓ ${copiedLabel}` : copyLabel}</button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed text-slate-100"><code>{code}</code></pre>
    </div>
  )
}

function Table({ rows }) {
  const cells = rows.map((r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()))
  const body = cells.filter((r) => !r.every((c) => /^:?-{2,}:?$/.test(c)))
  if (!body.length) return null
  const [head, ...rest] = body
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full text-left text-xs">
        <thead className="bg-paper"><tr>{head.map((c, i) => <th key={i} className="px-3 py-2 font-bold text-ink">{inline(c, `th${i}-`)}</th>)}</tr></thead>
        <tbody>{rest.map((r, ri) => <tr key={ri} className="border-t border-line">{r.map((c, i) => <td key={i} className="px-3 py-2 align-top text-ink/85">{inline(c, `td${ri}${i}-`)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

function RichText({ text, s }) {
  const blocks = []
  const chunks = String(text || '').split(/```/)
  chunks.forEach((chunk, ci) => {
    if (ci % 2 === 1) {
      const match = chunk.match(/^([a-zA-Z0-9+#.-]*)\n/)
      const language = match ? match[1] : ''
      const code = (match ? chunk.slice(match[0].length) : chunk).replace(/\n$/, '')
      blocks.push(<CodeBlock key={`c${ci}`} code={code} language={language} copyLabel={s.ask.copy} copiedLabel={s.ask.copied} />)
      return
    }
    let list = null
    let para = []
    let table = []
    const flushList = () => {
      if (!list) return
      const Tag = list.ordered ? 'ol' : 'ul'
      blocks.push(
        <Tag key={`l${ci}-${blocks.length}`} className={`space-y-1.5 pl-5 ${list.ordered ? 'list-decimal marker:font-bold marker:text-heat-dark' : 'list-disc marker:text-heat'}`}>
          {list.items.map((item, i) => <li key={i} className="pl-1">{inline(item, `li${i}-`)}</li>)}
        </Tag>
      )
      list = null
    }
    const flushPara = () => {
      if (!para.length) return
      blocks.push(<p key={`p${ci}-${blocks.length}`}>{inline(para.join(' '), `p${blocks.length}-`)}</p>)
      para = []
    }
    const flushTable = () => {
      if (!table.length) return
      blocks.push(<Table key={`t${ci}-${blocks.length}`} rows={table} />)
      table = []
    }
    const flushAll = () => { flushPara(); flushList(); flushTable() }
    for (const raw of chunk.split('\n')) {
      const line = raw.trim()
      if (/^\|.*\|$/.test(line)) { flushPara(); flushList(); table.push(line); continue }
      flushTable()
      const heading = line.match(/^#{1,4}\s+(.*)$/)
      const bullet = line.match(/^[-*•]\s+(.*)$/)
      const numbered = line.match(/^\d+[.)]\s+(.*)$/)
      const quote = line.match(/^>\s?(.*)$/)
      if (heading) {
        flushAll()
        blocks.push(<h4 key={`h${ci}-${blocks.length}`} className="pt-1 text-[0.95rem] font-extrabold text-ink">{inline(heading[1], `h${blocks.length}-`)}</h4>)
      } else if (bullet || numbered) {
        flushPara()
        const ordered = Boolean(numbered)
        if (!list || list.ordered !== ordered) { flushList(); list = { ordered, items: [] } }
        list.items.push((bullet || numbered)[1])
      } else if (quote) {
        flushAll()
        blocks.push(<blockquote key={`q${ci}-${blocks.length}`} className="rounded-r-xl border-l-4 border-heat bg-heat/10 px-4 py-2 text-ink">{inline(quote[1], `q${blocks.length}-`)}</blockquote>)
      } else if (!line) {
        flushAll()
      } else if (/^-{3,}$/.test(line)) {
        flushAll()
        blocks.push(<hr key={`r${ci}-${blocks.length}`} className="border-line" />)
      } else {
        flushList()
        para.push(line)
      }
    }
    flushAll()
  })
  return <div className="space-y-3 text-[0.94rem] leading-relaxed text-ink/90">{blocks}</div>
}

// ---------- Network ----------
async function callBuddy(payload) {
  try {
    const res = await fetch('/api/studybuddy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...demoHeader },
      body: JSON.stringify(payload),
    })
    const remaining = res.headers.get('X-StudyBuddy-Remaining')
    const data = await res.json().catch(() => ({}))
    if (!res.ok) return { error: data.error || 'generic' }
    return { ...data, _remaining: remaining == null ? null : Number(remaining) }
  } catch {
    return { error: 'generic' }
  }
}

async function streamBuddy(payload, signal, onText) {
  let res
  try {
    res = await fetch('/api/studybuddy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...demoHeader },
      body: JSON.stringify(payload),
      signal,
    })
  } catch (err) {
    return { error: err && err.name === 'AbortError' ? 'aborted' : 'generic' }
  }
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}))
    return { error: data.error || 'generic' }
  }
  const remaining = res.headers.get('X-StudyBuddy-Remaining')
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let text = ''
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      text += decoder.decode(value, { stream: true })
      onText(text)
    }
  } catch (err) {
    if (!(err && err.name === 'AbortError')) return { text, error: text ? null : 'generic', remaining }
  }
  return { text, remaining: remaining == null ? null : Number(remaining) }
}

function errorText(s, code) {
  return s.errors[code] || s.errors.generic
}

// Shrinks a photo in the browser so it stays small enough to send.
async function photoToJpeg(file) {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = reject
      el.src = url
    })
    let max = 1400
    for (let attempt = 0; attempt < 4; attempt++) {
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82)
      const data = dataUrl.split(',')[1] || ''
      if (data.length <= IMAGE_MAX_CHARS) {
        const thumb = (() => {
          const t = document.createElement('canvas')
          const ts = Math.min(1, 160 / Math.max(canvas.width, canvas.height))
          t.width = Math.round(canvas.width * ts); t.height = Math.round(canvas.height * ts)
          t.getContext('2d').drawImage(canvas, 0, 0, t.width, t.height)
          return t.toDataURL('image/jpeg', 0.7)
        })()
        return { mime: 'image/jpeg', data, thumb }
      }
      max = Math.round(max * 0.7)
    }
    return null
  } catch {
    return null
  } finally {
    URL.revokeObjectURL(url)
  }
}

// ---------- Progress stats (stored on this device) ----------
function useStats() {
  const [stats, setStats] = useState({ days: [], questions: 0, quizzes: 0, scoreSum: 0, scoreMax: 0, mastered: 0 })
  useEffect(() => { setStats((prev) => ({ ...prev, ...readJson(STATS_KEY, {}) })) }, [])
  const bump = useCallback((change) => {
    setStats((prev) => {
      const next = { ...prev }
      for (const [k, v] of Object.entries(change)) next[k] = (Number(next[k]) || 0) + v
      const d = today()
      const days = Array.isArray(prev.days) ? prev.days : []
      next.days = days.includes(d) ? days : [...days, d].slice(-90)
      writeJson(STATS_KEY, next)
      return next
    })
  }, [])
  const streak = useMemo(() => {
    const set = new Set(stats.days || [])
    let n = 0
    const cursor = new Date()
    if (!set.has(cursor.toISOString().slice(0, 10))) cursor.setUTCDate(cursor.getUTCDate() - 1)
    while (set.has(cursor.toISOString().slice(0, 10))) { n += 1; cursor.setUTCDate(cursor.getUTCDate() - 1) }
    return n
  }, [stats.days])
  return { stats, bump, streak }
}

// ---------- Small UI parts ----------
function Segmented({ label, value, options, onChange, dark = false }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {label && <span className={`text-[11px] font-bold uppercase tracking-wide ${dark ? 'text-white/55' : 'text-steel'}`}>{label}</span>}
      <div className={`flex flex-wrap gap-1 rounded-full p-1 ${dark ? 'border border-white/10 bg-white/5' : 'border border-line bg-white'}`}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            aria-pressed={value === o.value}
            className={`min-h-9 rounded-full px-3 text-xs font-semibold transition-colors ${
              value === o.value ? (dark ? 'bg-heat text-ink' : 'bg-ink text-white') : dark ? 'text-white/70 hover:bg-white/10' : 'text-ink/75 hover:bg-paper'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function Dots() {
  return (
    <span className="flex gap-1" aria-hidden="true">
      <span className="h-2 w-2 animate-bounce rounded-full bg-heat [animation-delay:-0.3s]" />
      <span className="h-2 w-2 animate-bounce rounded-full bg-heat [animation-delay:-0.15s]" />
      <span className="h-2 w-2 animate-bounce rounded-full bg-heat" />
    </span>
  )
}

function Thinking({ label }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4 text-sm text-steel" role="status" aria-live="polite">
      <Dots />{label}
    </div>
  )
}

function ErrorNote({ text }) {
  if (!text) return null
  return <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{text}</p>
}

function BuddyAvatar({ small = false }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-xl bg-gradient-to-br from-heat to-orange-500 text-ink shadow-sm ${small ? 'h-7 w-7' : 'h-9 w-9'}`} aria-hidden="true">
      <SparklesIcon className={small ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
    </span>
  )
}

function ActionChip({ onClick, children, title }) {
  return (
    <button type="button" onClick={onClick} title={title} className="inline-flex min-h-8 items-center gap-1 rounded-full border border-line bg-white px-2.5 text-[11px] font-semibold text-ink/75 transition-colors hover:border-ink/40 hover:text-ink">
      {children}
    </button>
  )
}

// ---------- Context picker ----------
function ContextBar({ s, context, myWork, onPick, onClear, onFile }) {
  const [open, setOpen] = useState(false)
  const hasWork = myWork.projects.length || myWork.ideas.length
  return (
    <div className="relative">
      <div className="flex flex-wrap items-center gap-2">
        {context ? (
          <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-heat/40 bg-heat/10 py-1 pl-3 pr-1 text-xs">
            {context.kind === 'project' ? <FolderIcon className="h-3.5 w-3.5 text-heat-dark" /> : <LightbulbIcon className="h-3.5 w-3.5 text-heat-dark" />}
            <span className="text-steel">{s.context[context.kind]}:</span>
            <Link href={`/${context.kind === 'project' ? 'projects' : 'ideas'}/${context.id}`} className="min-w-0 max-w-[12rem] truncate font-bold text-ink hover:underline">{context.title}</Link>
            <button type="button" onClick={onClear} className="min-h-7 rounded-full bg-white px-2.5 font-semibold text-steel hover:text-ink">{s.context.clear}</button>
          </span>
        ) : (
          hasWork ? (
            <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-dashed border-ink/25 bg-white px-3 text-xs font-semibold text-ink/80 hover:border-ink/50">
              <FolderIcon className="h-3.5 w-3.5" />{s.context.pick}
            </button>
          ) : null
        )}
        {context && context.kind === 'project' && context.files && context.files.length > 0 && (
          <label className="inline-flex items-center gap-1.5 text-xs text-steel">
            <span className="font-semibold">{s.context.file}</span>
            <select
              value={context.file ? context.file.id : ''}
              onChange={(e) => onFile(e.target.value)}
              className="min-h-9 max-w-[14rem] rounded-full border border-line bg-white px-3 font-mono text-[11px] text-ink focus:outline-none focus:ring-2 focus:ring-heat/35"
            >
              <option value="">{s.context.noFile}</option>
              {context.files.map((f) => <option key={f.id} value={f.id}>{f.path}</option>)}
            </select>
          </label>
        )}
      </div>
      {open && !context && (
        <div className="absolute left-0 top-full z-30 mt-2 w-[min(22rem,90vw)] rounded-2xl border border-line bg-white p-3 shadow-elevated">
          <p className="px-1 text-xs text-steel">{s.context.hint}</p>
          {myWork.projects.length > 0 && <p className="mt-3 px-1 text-[10px] font-bold uppercase tracking-wide text-heat-dark">{s.context.myProjects}</p>}
          <ul className="mt-1 max-h-48 overflow-y-auto">
            {myWork.projects.map((p) => (
              <li key={p.id}><button type="button" onClick={() => { setOpen(false); onPick('project', p.id) }} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2 text-left text-sm text-ink hover:bg-paper"><FolderIcon className="h-4 w-4 text-steel" /><span className="truncate">{p.title}</span></button></li>
            ))}
          </ul>
          {myWork.ideas.length > 0 && <p className="mt-2 px-1 text-[10px] font-bold uppercase tracking-wide text-heat-dark">{s.context.myIdeas}</p>}
          <ul className="mt-1 max-h-40 overflow-y-auto">
            {myWork.ideas.map((i) => (
              <li key={i.id}><button type="button" onClick={() => { setOpen(false); onPick('idea', i.id) }} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2 text-left text-sm text-ink hover:bg-paper"><LightbulbIcon className="h-4 w-4 text-steel" /><span className="truncate">{i.title}</span></button></li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

// ---------- Source form (topic + notes) ----------
function SourceFields({ s, topic, setTopic, notes, setNotes }) {
  const [showNotes, setShowNotes] = useState(Boolean(notes))
  useEffect(() => { if (notes) setShowNotes(true) }, [notes])
  return (
    <div className="space-y-3">
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold text-ink">{s.source.topic}</span>
        <input className="input" value={topic} maxLength={200} onChange={(e) => setTopic(e.target.value)} placeholder={s.source.topicPlaceholder} />
      </label>
      {showNotes ? (
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold text-ink">{s.source.notes}</span>
          <textarea className="input min-h-32 resize-y" value={notes} maxLength={NOTES_MAX} onChange={(e) => setNotes(e.target.value)} placeholder={s.source.notesPlaceholder} />
          <span className="mt-1 block text-right font-mono text-[11px] text-steel">{fill(s.source.notesCount, { n: notes.length, max: NOTES_MAX })}</span>
        </label>
      ) : (
        <button type="button" onClick={() => setShowNotes(true)} className="text-sm font-semibold text-ink underline decoration-heat decoration-2 underline-offset-4 hover:text-heat-dark">
          + {s.source.notes}
        </button>
      )}
    </div>
  )
}

// ---------- Ask (chat) ----------
function AskPanel({ s, lang, chat, onUpdate, settings, setStyle, context, onMakeFrom, onRemaining, onAsked, pending, clearPending }) {
  const messages = chat ? chat.messages : []
  const [input, setInput] = useState('')
  const [image, setImage] = useState(null)
  const [streaming, setStreaming] = useState(false)
  const [error, setError] = useState('')
  const [copiedAt, setCopiedAt] = useState(-1)
  const [speakingAt, setSpeakingAt] = useState(-1)
  const [listening, setListening] = useState(false)
  const [canListen, setCanListen] = useState(false)
  const abortRef = useRef(null)
  const endRef = useRef(null)
  const inputRef = useRef(null)
  const fileRef = useRef(null)
  const recRef = useRef(null)

  useEffect(() => {
    setCanListen(typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition))
    return () => { try { window.speechSynthesis?.cancel() } catch {} }
  }, [])
  useEffect(() => { if (messages.length) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [messages.length, streaming])
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`
  }, [input])
  useEffect(() => {
    if (pending && !streaming) { clearPending(); send(pending) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending])

  async function send(text, { regenerate = false } = {}) {
    const message = String(text || '').trim()
    if ((!message && !image) || streaming) return
    setError('')
    let base = messages
    if (regenerate) {
      const lastUserIndex = base.map((m) => m.role).lastIndexOf('user')
      base = base.slice(0, lastUserIndex)
    }
    const history = base.slice(-12).map((m) => ({ role: m.role, text: m.role === 'assistant' ? splitAnswer(m.text).main : m.text }))
    const sentImage = regenerate ? null : image
    const userMsg = { role: 'user', text: message, image: sentImage ? sentImage.thumb : undefined, at: Date.now() }
    const pendingList = [...base, userMsg, { role: 'assistant', text: '', at: Date.now(), style: settings.style }]
    onUpdate(pendingList, message)
    setInput('')
    setImage(null)
    setStreaming(true)
    const ctrl = new AbortController()
    abortRef.current = ctrl
    const payload = {
      mode: 'chat', level: settings.level, style: settings.style, answerLang: settings.answerLang, message, history,
      contextType: context?.kind, contextId: context?.id, fileId: context?.file?.id,
      ...(sentImage ? { image: { mime: sentImage.mime, data: sentImage.data } } : {}),
    }
    let lastPaint = 0
    const result = await streamBuddy(payload, ctrl.signal, (partial) => {
      const now = Date.now()
      if (now - lastPaint < 40) return
      lastPaint = now
      onUpdate([...base, userMsg, { role: 'assistant', text: partial, at: Date.now(), style: settings.style }])
    })
    setStreaming(false)
    abortRef.current = null
    const parsed = splitAnswer(result.text || '')
    if (result.error && result.error !== 'aborted') {
      setError(errorText(s, result.error))
      onUpdate(base)
      if (!regenerate) { setInput(message); if (sentImage) setImage(sentImage) }
      return
    }
    if (parsed.error) {
      setError(errorText(s, parsed.error))
      onUpdate(base)
      if (!regenerate) setInput(message)
      return
    }
    if (!result.text) { onUpdate([...base, userMsg]); return }
    onUpdate([...base, userMsg, { role: 'assistant', text: result.text, at: Date.now(), style: settings.style }])
    if (result.remaining != null) onRemaining(result.remaining)
    onAsked()
  }

  function stop() { abortRef.current?.abort() }

  async function pickImage(e) {
    const file = e.target.files && e.target.files[0]
    e.target.value = ''
    if (!file) return
    if (!/^image\//.test(file.type)) { setError(s.errors.bad_image); return }
    const out = await photoToJpeg(file)
    if (!out) { setError(s.errors.bad_image); return }
    setError('')
    setImage(out)
  }

  function listen() {
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Rec) return
    if (listening) { recRef.current?.stop(); return }
    const rec = new Rec()
    const voiceLang = settings.answerLang !== 'auto' ? settings.answerLang : lang
    rec.lang = SPEECH_LANG[voiceLang] || 'en-US'
    rec.interimResults = true
    rec.onresult = (event) => {
      let said = ''
      for (const r of event.results) said += r[0].transcript
      setInput(said)
    }
    rec.onend = () => setListening(false)
    rec.onerror = () => setListening(false)
    recRef.current = rec
    setListening(true)
    rec.start()
  }

  function speak(index, text) {
    const synth = window.speechSynthesis
    if (!synth) return
    if (speakingAt === index) { synth.cancel(); setSpeakingAt(-1); return }
    synth.cancel()
    const u = new SpeechSynthesisUtterance(plainText(text).slice(0, 4000))
    const voiceLang = settings.answerLang !== 'auto' ? settings.answerLang : lang
    u.lang = SPEECH_LANG[voiceLang] || 'en-US'
    u.rate = 1.02
    u.onend = () => setSpeakingAt(-1)
    setSpeakingAt(index)
    synth.speak(u)
  }

  async function copy(index, text) {
    try { await navigator.clipboard.writeText(text); setCopiedAt(index); setTimeout(() => setCopiedAt(-1), 1600) } catch {}
  }

  const styleSuggestions = (s.ask.suggestions[settings.style] || s.ask.suggestions.explain)
  const contextSuggestions = context ? s.ask.contextSuggestions.map((q) => fill(q, { title: context.title, file: context.file ? context.file.path : '' })).filter((q) => context.file || !q.includes('{')) : []
  const shownSuggestions = context ? [...(context.file ? [fill(s.ask.fileSuggestion, { file: context.file.path })] : []), ...contextSuggestions].slice(0, 4) : styleSuggestions
  const lastIndex = messages.length - 1

  return (
    <div className="flex min-h-[32rem] flex-col">
      <div className="flex-1 space-y-5">
        {messages.length === 0 ? (
          <div className="relative overflow-hidden rounded-3xl border border-line bg-white p-6 text-center sm:p-10">
            <div className="lp-grid-light pointer-events-none absolute inset-0" aria-hidden="true" />
            <div className="relative">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-heat to-orange-500 text-ink shadow-lg"><SparklesIcon className="h-7 w-7" /></div>
              <h2 className="mt-4 text-xl font-extrabold tracking-tight text-ink sm:text-2xl">{context ? fill(s.ask.emptyContextTitle, { title: context.title }) : s.ask.emptyTitle}</h2>
              <p className="mx-auto mt-2 max-w-lg text-sm text-steel">{s.ask.emptyBody}</p>
              <div className="mx-auto mt-6 grid max-w-2xl gap-2 sm:grid-cols-2">
                {shownSuggestions.map((q) => (
                  <button key={q} type="button" onClick={() => send(q)} className="group flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-line bg-white px-4 py-3 text-left text-sm font-semibold text-ink transition-all hover:-translate-y-0.5 hover:border-ink/30 hover:shadow-soft">
                    <span>{q}</span>
                    <ArrowRightIcon className="h-4 w-4 shrink-0 text-heat-dark transition-transform group-hover:translate-x-0.5" />
                  </button>
                ))}
              </div>
              <p className="mt-5 inline-flex items-center gap-1.5 text-xs text-steel"><CameraIcon className="h-3.5 w-3.5" />{s.ask.photoHint}</p>
            </div>
          </div>
        ) : (
          messages.map((m, i) => {
            if (m.role === 'user') {
              return (
                <div key={i} className="flex justify-end">
                  <div className="max-w-[85%] space-y-2">
                    {m.image && <img src={m.image} alt={s.ask.imageNote} className="ml-auto max-h-40 rounded-2xl border border-line object-cover" />}
                    {m.text && <div className="whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-ink px-4 py-3 text-sm text-white">{m.text}</div>}
                  </div>
                </div>
              )
            }
            const isLive = streaming && i === lastIndex
            const parsed = splitAnswer(m.text, isLive)
            return (
              <div key={i} className="flex gap-3">
                <BuddyAvatar />
                <div className="min-w-0 flex-1">
                  <div className="rounded-2xl rounded-tl-md border border-line bg-white px-4 py-3.5 shadow-soft sm:px-5">
                    <p className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-heat-dark">
                      {s.ask.buddy}
                      {m.style && <span className="rounded-full bg-paper px-2 py-0.5 font-semibold normal-case tracking-normal text-steel">{s.styles[m.style]?.label}</span>}
                    </p>
                    {parsed.main ? <RichText text={parsed.main} s={s} /> : <div className="flex items-center gap-2 text-sm text-steel"><Dots />{s.thinking}</div>}
                    {isLive && parsed.main && <span className="lp-caret" aria-hidden="true" />}
                  </div>
                  {!isLive && parsed.main && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <ActionChip onClick={() => copy(i, parsed.main)}>{copiedAt === i ? `✓ ${s.ask.copied}` : s.ask.copy}</ActionChip>
                      <ActionChip onClick={() => speak(i, parsed.main)}><VolumeIcon muted={speakingAt === i} className="h-3.5 w-3.5" />{speakingAt === i ? s.ask.stopListen : s.ask.listen}</ActionChip>
                      {i === lastIndex && (
                        <>
                          <ActionChip onClick={() => send(messages[i - 1]?.text || '', { regenerate: true })}>↻ {s.ask.regenerate}</ActionChip>
                          <ActionChip onClick={() => send(s.ask.simplerPrompt)}>{s.ask.simpler}</ActionChip>
                          <ActionChip onClick={() => send(s.ask.deeperPrompt)}>{s.ask.deeper}</ActionChip>
                          <ActionChip onClick={() => send(s.ask.examplePrompt)}>{s.ask.example}</ActionChip>
                          <ActionChip onClick={() => onMakeFrom('quiz', messages[i - 1]?.text || '', parsed.main)}><CheckIcon className="h-3.5 w-3.5" />{s.ask.quizMe}</ActionChip>
                          <ActionChip onClick={() => onMakeFrom('cards', messages[i - 1]?.text || '', parsed.main)}><LightbulbIcon className="h-3.5 w-3.5" />{s.ask.toCards}</ActionChip>
                        </>
                      )}
                    </div>
                  )}
                  {!isLive && i === lastIndex && parsed.followups.length > 0 && (
                    <div className="mt-3">
                      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-steel">{s.ask.followups}</p>
                      <div className="flex flex-wrap gap-2">
                        {parsed.followups.map((q) => (
                          <button key={q} type="button" onClick={() => send(q)} className="min-h-10 rounded-full border border-heat/40 bg-heat/10 px-3.5 text-left text-xs font-semibold text-ink transition-colors hover:bg-heat/20">
                            {q}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )
          })
        )}
        <ErrorNote text={error} />
        <div ref={endRef} className="scroll-mb-64 lg:scroll-mb-48" />
      </div>

      <div className={`mt-5 ${messages.length ? 'sticky bottom-20 z-20 lg:bottom-4' : ''}`}>
        <div className="mb-2 flex gap-1 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="radiogroup" aria-label={s.style}>
          {STYLES.map((key) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={settings.style === key}
              title={s.styles[key].hint}
              onClick={() => setStyle(key)}
              className={`min-h-9 shrink-0 rounded-full border px-3 text-xs font-semibold shadow-sm transition-colors ${settings.style === key ? 'border-ink bg-ink text-white' : 'border-line bg-white/95 text-ink/80 backdrop-blur hover:border-ink/40'}`}
            >
              {s.styles[key].icon} {s.styles[key].label}
            </button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); send(input) }} className="rounded-2xl border border-line bg-white p-2 shadow-elevated focus-within:border-ink/40">
          {image && (
            <div className="mb-2 flex items-center gap-2 px-1">
              <img src={image.thumb} alt={s.ask.imageNote} className="h-14 w-14 rounded-lg border border-line object-cover" />
              <button type="button" onClick={() => setImage(null)} className="min-h-8 rounded-full px-2.5 text-xs font-semibold text-steel hover:bg-paper hover:text-ink">{s.ask.removeImage}</button>
            </div>
          )}
          <div className="flex items-end gap-1.5">
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pickImage} />
            <button type="button" onClick={() => fileRef.current?.click()} disabled={streaming} aria-label={s.ask.attach} title={s.ask.attach} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-steel transition-colors hover:bg-paper hover:text-ink disabled:opacity-40">
              <CameraIcon className="h-5 w-5" />
            </button>
            {canListen && (
              <button type="button" onClick={listen} disabled={streaming} aria-label={listening ? s.ask.micListening : s.ask.mic} title={listening ? s.ask.micListening : s.ask.mic} className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl transition-colors disabled:opacity-40 ${listening ? 'bg-red-50 text-red-600' : 'text-steel hover:bg-paper hover:text-ink'}`}>
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
              </button>
            )}
            <textarea
              ref={inputRef}
              value={input}
              maxLength={2000}
              rows={1}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(input) } }}
              placeholder={listening ? s.ask.micListening : s.ask.placeholder}
              aria-label={s.ask.placeholder}
              className="max-h-44 min-h-11 flex-1 resize-none rounded-xl bg-transparent px-2 py-2.5 text-sm text-ink placeholder:text-steel/70 focus:outline-none"
            />
            {streaming ? (
              <button type="button" onClick={stop} className="btn min-h-11 rounded-xl px-4">
                <span className="h-3 w-3 rounded-sm bg-white" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">{s.ask.stop}</span>
              </button>
            ) : (
              <button type="submit" disabled={!input.trim() && !image} className="btn-heat min-h-11 rounded-xl px-4">
                <span className="sr-only sm:not-sr-only">{s.ask.send}</span>
                <ArrowRightIcon className="h-4 w-4" />
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}

// ---------- Quiz ----------
function QuizPlayer({ s, quiz, onNew, onFinish, onExplain }) {
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState(null)
  const [checked, setChecked] = useState(false)
  const [answers, setAnswers] = useState([])
  const total = quiz.questions.length
  const done = answers.length === total
  const q = quiz.questions[Math.min(index, total - 1)]

  function check() { if (picked != null) setChecked(true) }
  function next() {
    const nextAnswers = [...answers, picked]
    setAnswers(nextAnswers)
    setPicked(null)
    setChecked(false)
    setIndex((i) => i + 1)
    if (nextAnswers.length === total) onFinish(nextAnswers.filter((a, i) => a === quiz.questions[i].answer).length, total)
  }
  function retry() { setIndex(0); setPicked(null); setChecked(false); setAnswers([]) }

  useEffect(() => {
    if (done) return undefined
    function onKey(e) {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return
      if (!checked && ['1', '2', '3', '4'].includes(e.key)) setPicked(Number(e.key) - 1)
      if (e.key === 'Enter') { e.preventDefault(); if (checked) next(); else check() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (done) {
    const score = answers.filter((a, i) => a === quiz.questions[i].answer).length
    const ratio = score / total
    const wrong = quiz.questions.map((item, i) => ({ item, i })).filter(({ item, i }) => answers[i] !== item.answer)
    return (
      <div className="space-y-5">
        <div className="relative overflow-hidden rounded-3xl bg-[#0B1220] p-6 text-center text-white sm:p-8">
          <div className="lp-blob lp-blob-a -left-10 -top-16 h-48 w-48 bg-heat/30" aria-hidden="true" />
          <div className="relative">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-heat">{quiz.title}</p>
            <div className="mx-auto mt-4 grid h-28 w-28 place-items-center rounded-full" style={{ background: `conic-gradient(#E3A72F ${ratio * 360}deg, rgba(255,255,255,0.12) 0deg)` }}>
              <div className="grid h-[5.6rem] w-[5.6rem] place-items-center rounded-full bg-[#0B1220]">
                <span className="text-3xl font-extrabold">{Math.round(ratio * 100)}%</span>
              </div>
            </div>
            <p className="mt-3 text-sm text-slate-200">{fill(s.quiz.score, { score, total })}</p>
            <p className="mt-2 text-base font-semibold">{ratio >= 0.8 ? s.quiz.great : ratio >= 0.5 ? s.quiz.good : s.quiz.keep}</p>
          </div>
        </div>
        {wrong.length > 0 && (
          <button
            type="button"
            onClick={() => onExplain(fill(s.quiz.mistakesPrompt, { title: quiz.title }) + '\n' + wrong.map(({ item, i }) => `${i + 1}. ${item.q} — ${s.quiz.myAnswer}: ${item.options[answers[i]]}; ${s.quiz.rightAnswer}: ${item.options[item.answer]}`).join('\n'))}
            className="btn-heat w-full rounded-2xl py-3"
          >
            <SparklesIcon className="h-4 w-4" />{s.quiz.explainMistakes}
          </button>
        )}
        <h3 className="text-sm font-extrabold text-ink">{s.quiz.review}</h3>
        <ol className="space-y-3">
          {quiz.questions.map((item, i) => {
            const ok = answers[i] === item.answer
            return (
              <li key={i} className={`rounded-2xl border p-4 text-sm ${ok ? 'border-emerald-200 bg-emerald-50/70' : 'border-red-200 bg-red-50/70'}`}>
                <p className="font-semibold text-ink">{i + 1}. {item.q}</p>
                <p className="mt-1 text-ink/80">{ok ? `✓ ${item.options[item.answer]}` : fill(s.quiz.wrong, { answer: item.options[item.answer] })}</p>
                {item.why && <p className="mt-1 text-steel">{item.why}</p>}
              </li>
            )
          })}
        </ol>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={retry} className="btn rounded-full">{s.quiz.retry}</button>
          <button type="button" onClick={onNew} className="btn-ghost rounded-full">{s.quiz.newQuiz}</button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 text-xs font-semibold text-steel">
        <span className="min-w-0 truncate font-bold text-ink">{quiz.title}</span>
        <span className="flex shrink-0 items-center gap-2">
          {q.level && <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${q.level === 'hard' ? 'bg-red-100 text-red-700' : q.level === 'easy' ? 'bg-emerald-100 text-emerald-700' : 'bg-heat/20 text-heat-dark'}`}>{s.quiz.levels[q.level]}</span>}
          <span className="font-mono">{fill(s.quiz.questionOf, { i: index + 1, n: total })}</span>
        </span>
      </div>
      <div className="flex gap-1" aria-hidden="true">
        {quiz.questions.map((item, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i < answers.length ? (answers[i] === item.answer ? 'bg-emerald-400' : 'bg-red-400') : i === index ? 'bg-heat' : 'bg-paper'}`} />
        ))}
      </div>
      <div className="rounded-3xl border border-line bg-white p-5 shadow-soft sm:p-6">
        <p className="text-lg font-bold leading-snug text-ink">{q.q}</p>
        <div className="mt-5 grid gap-2.5" role="radiogroup" aria-label={q.q}>
          {q.options.map((opt, i) => {
            const isPicked = picked === i
            const isRight = checked && i === q.answer
            const isWrong = checked && isPicked && i !== q.answer
            return (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={isPicked}
                disabled={checked}
                onClick={() => setPicked(i)}
                className={`flex min-h-12 items-start gap-3 rounded-2xl border-2 px-4 py-3 text-left text-sm transition-all ${
                  isRight ? 'border-emerald-400 bg-emerald-50' : isWrong ? 'border-red-300 bg-red-50' : isPicked ? 'border-ink bg-paper' : 'border-line bg-white hover:-translate-y-0.5 hover:border-ink/30'
                }`}
              >
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg font-mono text-xs font-bold ${isRight ? 'bg-emerald-500 text-white' : isWrong ? 'bg-red-500 text-white' : isPicked ? 'bg-ink text-white' : 'bg-paper text-ink'}`}>{isRight ? '✓' : isWrong ? '✕' : String.fromCharCode(65 + i)}</span>
                <span className="pt-0.5 text-ink">{opt}</span>
              </button>
            )
          })}
        </div>
        {checked && (
          <div className={`lp-fade-in mt-4 rounded-2xl p-4 text-sm ${picked === q.answer ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-900'}`} aria-live="polite">
            <p className="font-bold">{picked === q.answer ? s.quiz.correct : fill(s.quiz.wrong, { answer: q.options[q.answer] })}</p>
            {q.why && <p className="mt-1">{q.why}</p>}
          </div>
        )}
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="hidden text-[11px] text-steel sm:block">{s.quiz.keys}</span>
        {checked
          ? <button type="button" onClick={next} className="btn-heat ml-auto rounded-full px-6">{index + 1 === total ? s.quiz.finish : s.quiz.next}</button>
          : <button type="button" onClick={check} disabled={picked == null} className="btn ml-auto rounded-full px-6">{s.quiz.check}</button>}
      </div>
    </div>
  )
}

// ---------- Flashcards ----------
function CardsPlayer({ s, deck, onNew, onMastered }) {
  const [order, setOrder] = useState(() => deck.cards.map((_, i) => i))
  const [known, setKnown] = useState(() => new Set())
  const [pos, setPos] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const remaining = order.filter((i) => !known.has(i))
  const total = deck.cards.length
  const current = remaining.length ? remaining[pos % remaining.length] : null
  const card = current != null ? deck.cards[current] : null

  function advance(markKnown) {
    if (current == null) return
    if (markKnown) { setKnown((k) => new Set(k).add(current)); onMastered() } else setPos((p) => p + 1)
    setFlipped(false)
    setShowHint(false)
  }
  function shuffle() {
    const next = [...order]
    for (let i = next.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [next[i], next[j]] = [next[j], next[i]] }
    setOrder(next); setPos(0); setFlipped(false); setShowHint(false)
  }
  function restart() { setKnown(new Set()); setPos(0); setFlipped(false); setShowHint(false) }

  useEffect(() => {
    function onKey(e) {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(e.target.tagName) && e.key === ' ') return
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return
      if (e.key === ' ') { e.preventDefault(); setFlipped((f) => !f) }
      if (e.key === 'ArrowRight') advance(true)
      if (e.key === 'ArrowLeft') advance(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-steel">
        <span className="min-w-0 truncate font-bold text-ink">{deck.title}</span>
        <span className="font-mono">{fill(s.cards.progress, { known: known.size, total })}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-paper" aria-hidden="true">
        <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-500 transition-all" style={{ width: `${(known.size / total) * 100}%` }} />
      </div>
      {card ? (
        <>
          <button type="button" onClick={() => setFlipped((f) => !f)} aria-label={s.cards.flip} className="group block w-full [perspective:1400px]">
            <div className={`relative min-h-64 w-full transition-transform duration-500 [transform-style:preserve-3d] ${flipped ? '[transform:rotateY(180deg)]' : ''}`}>
              <div className="absolute inset-0 flex flex-col items-center justify-center rounded-3xl border border-line bg-white p-6 text-center shadow-elevated [backface-visibility:hidden]">
                <div className="lp-grid-light pointer-events-none absolute inset-0 rounded-3xl" aria-hidden="true" />
                <p className="relative text-xl font-extrabold leading-snug text-ink sm:text-2xl">{card.front}</p>
                <p className="relative mt-5 text-xs text-steel">{s.cards.flip}</p>
              </div>
              <div className="absolute inset-0 flex flex-col items-center justify-center overflow-auto rounded-3xl bg-[#0B1220] p-6 text-center text-white shadow-elevated [backface-visibility:hidden] [transform:rotateY(180deg)]">
                <p className="text-base leading-relaxed sm:text-lg">{card.back}</p>
                {card.example && <p className="mt-4 rounded-xl bg-white/10 px-3 py-2 text-xs text-heat"><span className="font-bold">{s.cards.example}:</span> {card.example}</p>}
              </div>
            </div>
          </button>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {card.hint ? (
              <button type="button" onClick={() => setShowHint(true)} className="min-h-10 text-xs font-semibold text-steel hover:text-ink">
                {showHint ? `💡 ${card.hint}` : `💡 ${s.cards.hint}`}
              </button>
            ) : <span />}
            <div className="flex gap-2">
              <button type="button" onClick={() => advance(false)} className="btn-ghost rounded-full">← {s.cards.again}</button>
              <button type="button" onClick={() => advance(true)} className="btn-heat rounded-full"><CheckIcon className="h-4 w-4" />{s.cards.know} →</button>
            </div>
          </div>
          <p className="hidden text-center text-[11px] text-steel sm:block">{s.cards.keys}</p>
        </>
      ) : (
        <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-8 text-center">
          <p className="text-4xl" aria-hidden="true">🎉</p>
          <p className="mt-2 font-bold text-emerald-900">{s.cards.done}</p>
        </div>
      )}
      <div className="flex flex-wrap gap-2 border-t border-line pt-4">
        <button type="button" onClick={shuffle} className="btn-ghost min-h-10 rounded-full text-xs">{s.cards.shuffle}</button>
        <button type="button" onClick={restart} className="btn-ghost min-h-10 rounded-full text-xs">{s.cards.restart}</button>
        <button type="button" onClick={onNew} className="btn-ghost min-h-10 rounded-full text-xs">{s.cards.newDeck}</button>
      </div>
    </div>
  )
}

// ---------- Plan ----------
function PlanView({ s, plan, checks, onToggle, onNew, onStudyDay }) {
  const total = plan.days.reduce((n, d) => n + d.tasks.length, 0)
  const done = Object.values(checks || {}).filter(Boolean).length
  const nextDay = plan.days.find((d) => d.tasks.some((_, ti) => !(checks || {})[`${d.day}-${ti}`]))
  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-3xl bg-[#0B1220] p-5 text-white sm:p-6">
        <div className="lp-blob lp-blob-b -right-10 -top-16 h-48 w-48 bg-indigo-500/30" aria-hidden="true" />
        <div className="relative">
          <p className="text-lg font-extrabold">{plan.title}</p>
          {plan.goal && <p className="mt-1 text-sm text-slate-200"><span className="font-bold text-heat">{s.plan.goal}:</span> {plan.goal}</p>}
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/15" aria-hidden="true">
            <div className="h-full rounded-full bg-heat transition-all" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
          </div>
          <p className="mt-1.5 font-mono text-xs text-slate-300">{fill(s.plan.progress, { done, total })}</p>
        </div>
      </div>
      <ol className="relative space-y-3 before:absolute before:bottom-4 before:left-[1.15rem] before:top-4 before:w-px before:bg-line">
        {plan.days.map((d) => {
          const dayDone = d.tasks.every((_, ti) => (checks || {})[`${d.day}-${ti}`])
          const isNext = nextDay && nextDay.day === d.day
          return (
            <li key={d.day} className="relative pl-11">
              <span className={`absolute left-0 top-4 grid h-9 w-9 place-items-center rounded-full border-2 text-xs font-extrabold ${dayDone ? 'border-emerald-400 bg-emerald-400 text-white' : isNext ? 'border-heat bg-heat text-ink' : 'border-line bg-white text-steel'}`}>{dayDone ? '✓' : d.day}</span>
              <div className={`rounded-2xl border bg-white p-4 shadow-soft ${isNext ? 'border-heat/60 ring-2 ring-heat/20' : 'border-line'}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-heat-dark">{fill(s.plan.day, { n: d.day })}{isNext ? ` · ${s.plan.next}` : ''}</p>
                    <p className="mt-0.5 font-extrabold text-ink">{d.focus}</p>
                  </div>
                  <button type="button" onClick={() => onStudyDay(d)} className="inline-flex min-h-9 items-center gap-1 rounded-full bg-ink px-3 text-[11px] font-bold text-white hover:bg-ink/90"><SparklesIcon className="h-3.5 w-3.5 text-heat" />{s.plan.studyDay}</button>
                </div>
                <ul className="mt-3 space-y-1">
                  {d.tasks.map((task, ti) => {
                    const key = `${d.day}-${ti}`
                    const on = Boolean(checks && checks[key])
                    return (
                      <li key={key}>
                        <label className="flex min-h-10 cursor-pointer items-start gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-paper">
                          <input type="checkbox" checked={on} onChange={() => onToggle(key)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#E3A72F]" />
                          <span className={on ? 'text-steel line-through' : 'text-ink'}>{task}</span>
                        </label>
                      </li>
                    )
                  })}
                </ul>
                {d.check && <p className="mt-2 rounded-xl bg-paper px-3 py-2 text-xs text-steel"><span className="font-bold text-ink">{s.plan.check}:</span> {d.check}</p>}
              </div>
            </li>
          )
        })}
      </ol>
      <button type="button" onClick={onNew} className="btn-ghost rounded-full">{s.plan.newPlan}</button>
    </div>
  )
}

// ---------- Sidebar ----------
function Sidebar({ s, chats, activeChatId, onOpenChat, onNewChat, onDeleteChat, saved, activeSetId, onOpenSet, onRemoveSet, stats, streak, remaining }) {
  const [query, setQuery] = useState('')
  const shownChats = query ? chats.filter((c) => (c.title || '').toLowerCase().includes(query.toLowerCase())) : chats
  const avg = stats.scoreMax ? Math.round((stats.scoreSum / stats.scoreMax) * 100) : null
  return (
    <div className="space-y-4">
      <button type="button" onClick={onNewChat} className="btn-heat lp-glow-btn w-full rounded-2xl py-3"><PlusIcon className="h-4 w-4" />{s.history.newChat}</button>

      <div className="rounded-2xl border border-line bg-white p-3 shadow-soft">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-extrabold text-ink">{s.history.title}</h2>
          <span className="font-mono text-[11px] text-steel">{chats.length}</span>
        </div>
        {chats.length > 4 && (
          <label className="mt-2 flex items-center gap-2 rounded-xl border border-line px-2.5">
            <SearchIcon className="h-3.5 w-3.5 text-steel" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={s.history.search} className="min-h-9 w-full bg-transparent text-xs text-ink focus:outline-none" />
          </label>
        )}
        {chats.length === 0 ? (
          <p className="mt-2 px-1 text-xs text-steel">{s.history.empty}</p>
        ) : (
          <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto">
            {shownChats.map((c) => (
              <li key={c.id} className={`group flex items-center gap-1 rounded-xl ${c.id === activeChatId ? 'bg-paper' : 'hover:bg-paper/60'}`}>
                <button type="button" onClick={() => onOpenChat(c.id)} className="flex min-h-10 min-w-0 flex-1 items-center gap-2 px-2 text-left">
                  <MessageIcon className="h-3.5 w-3.5 shrink-0 text-steel" />
                  <span className={`truncate text-sm ${c.id === activeChatId ? 'font-bold text-ink' : 'text-ink/80'}`}>{c.title || s.history.untitled}</span>
                </button>
                <button type="button" onClick={() => onDeleteChat(c.id)} aria-label={`${s.history.delete}: ${c.title || s.history.untitled}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-steel opacity-60 hover:bg-red-50 hover:text-red-700 group-hover:opacity-100">×</button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-2xl border border-line bg-white p-3 shadow-soft">
        <h2 className="px-1 text-sm font-extrabold text-ink">{s.saved.title}</h2>
        {saved.length === 0 ? (
          <p className="mt-2 px-1 text-xs text-steel">{s.saved.empty}</p>
        ) : (
          <ul className="mt-2 max-h-60 space-y-1 overflow-y-auto">
            {saved.map((item) => (
              <li key={item.id} className={`flex items-center gap-1 rounded-xl ${item.id === activeSetId ? 'bg-paper' : 'hover:bg-paper/60'}`}>
                <button type="button" onClick={() => onOpenSet(item)} className="min-h-10 min-w-0 flex-1 px-2 py-1 text-left">
                  <span className="block text-[10px] font-bold uppercase tracking-wide text-heat-dark">{s.saved.kinds[item.kind]}</span>
                  <span className="block truncate text-sm font-semibold text-ink">{item.title}</span>
                </button>
                <button type="button" onClick={() => onRemoveSet(item.id)} aria-label={`${s.saved.remove}: ${item.title}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-steel hover:bg-red-50 hover:text-red-700">×</button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="relative overflow-hidden rounded-2xl bg-[#0B1220] p-4 text-white">
        <div className="lp-blob lp-blob-a -right-8 -top-10 h-32 w-32 bg-heat/30" aria-hidden="true" />
        <div className="relative">
          <h2 className="flex items-center gap-1.5 text-sm font-extrabold"><TrophyIcon className="h-4 w-4 text-heat" />{s.stats.title}</h2>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {[
              [`🔥 ${streak}`, s.stats.streak],
              [stats.questions || 0, s.stats.questions],
              [stats.quizzes || 0, s.stats.quizzes],
              [avg == null ? '—' : `${avg}%`, s.stats.avg],
            ].map(([value, label]) => (
              <div key={label} className="rounded-xl bg-white/[0.06] px-3 py-2">
                <p className="text-lg font-extrabold leading-none">{value}</p>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-white/55">{label}</p>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-white/55">{fill(s.stats.mastered, { n: stats.mastered || 0 })}</p>
          {remaining != null && <p className="mt-1 text-[11px] text-heat">{fill(s.stats.remaining, { n: remaining })}</p>}
        </div>
      </div>
      <p className="px-1 text-[11px] text-steel">{s.saved.note}</p>
    </div>
  )
}

// ---------- Main ----------
export default function StudyBuddy({ demo = false, signedIn, aiReady, initialTab = 'ask', context: initialContext, myWork = { projects: [], ideas: [] }, initialTopic = '' }) {
  const { t, lang } = useLang()
  const s = t.studyBuddy
  const router = useRouter()
  const [tab, setTab] = useState(initialTab)
  const [settings, setSettings] = useState({ level: 'beginner', style: 'explain', answerLang: 'auto' })
  const [context, setContext] = useState(initialContext)
  const [topic, setTopic] = useState(initialTopic)
  const [notes, setNotes] = useState('')
  const [quizCount, setQuizCount] = useState(5)
  const [cardCount, setCardCount] = useState(8)
  const [days, setDays] = useState(7)
  const [minutes, setMinutes] = useState(30)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState([])
  const [activeSetId, setActiveSetId] = useState(null)
  const [chats, setChats] = useState([])
  const [activeChatId, setActiveChatId] = useState(null)
  const [pending, setPending] = useState('')
  const [drawer, setDrawer] = useState(false)
  const [remaining, setRemaining] = useState(null)
  const { stats, bump, streak } = useStats()
  demoHeader = demo ? { 'x-studybuddy-demo': '1' } : {}

  useEffect(() => { setContext(initialContext) }, [initialContext])

  useEffect(() => {
    setSaved(readJson(SETS_KEY, []).filter((x) => x && x.id && x.kind && x.data))
    const prefs = readJson(PREFS_KEY, {})
    setSettings((prev) => ({
      level: ['beginner', 'intermediate', 'advanced'].includes(prefs.level) ? prefs.level : prev.level,
      style: STYLES.includes(prefs.style) ? prefs.style : prev.style,
      answerLang: ANSWER_LANGS.some(([code]) => code === prefs.answerLang) ? prefs.answerLang : prev.answerLang,
    }))
    let list = readJson(CHATS_KEY, [])
    list = Array.isArray(list) ? list.filter((c) => c && c.id && Array.isArray(c.messages)) : []
    // Carry over the single chat kept by the first StudyBuddy version.
    try {
      const old = JSON.parse(sessionStorage.getItem('dartelm_studybuddy_chat') || '[]')
      if (Array.isArray(old) && old.length && !list.length) {
        const first = old.find((m) => m.role === 'user')
        list = [{ id: uid(), title: first ? first.text.slice(0, 60) : '', updatedAt: Date.now(), messages: old.slice(-40) }]
      }
      sessionStorage.removeItem('dartelm_studybuddy_chat')
    } catch {}
    setChats(list)
    setActiveChatId(!initialContext && list[0] ? list[0].id : 'new-' + uid())
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function updateSettings(change) {
    setSettings((prev) => { const next = { ...prev, ...change }; writeJson(PREFS_KEY, next); return next })
  }

  const activeChat = useMemo(() => chats.find((c) => c.id === activeChatId) || null, [chats, activeChatId])
  const activeSet = useMemo(() => saved.find((x) => x.id === activeSetId) || null, [saved, activeSetId])

  function persistChats(list) {
    writeJson(CHATS_KEY, list.slice(0, 40).map((c) => ({ ...c, messages: c.messages.slice(-60) })))
  }

  function updateChat(messages, firstMessage) {
    setChats((list) => {
      const id = activeChatId || 'new-' + uid()
      let next
      if (!list.some((c) => c.id === id)) {
        next = [{ id, title: String(firstMessage || '').slice(0, 60), updatedAt: Date.now(), context: context ? { kind: context.kind, id: context.id, title: context.title } : null, messages }, ...list]
        if (id !== activeChatId) setActiveChatId(id)
      } else {
        next = list.map((c) => (c.id === id ? { ...c, title: c.title || String(firstMessage || '').slice(0, 60), updatedAt: Date.now(), messages } : c))
        const current = next.find((c) => c.id === id)
        next = [current, ...next.filter((c) => c.id !== id)]
      }
      persistChats(next)
      return next
    })
  }

  function newChat() { setActiveChatId('new-' + uid()); setTab('ask'); setActiveSetId(null); setDrawer(false) }
  function openChat(id) { setActiveChatId(id); setTab('ask'); setActiveSetId(null); setDrawer(false) }
  function deleteChat(id) {
    setChats((list) => { const next = list.filter((c) => c.id !== id); persistChats(next); return next })
    if (activeChatId === id) setActiveChatId('new-' + uid())
  }

  function updateSaved(fn) {
    setSaved((list) => { const next = fn(list).slice(0, 30); writeJson(SETS_KEY, next); return next })
  }

  async function create(kind) {
    if (busy) return
    if (!topic.trim() && !notes.trim()) { setError(s.source.needSource); return }
    setError('')
    setBusy(true)
    const payload = { mode: kind, level: settings.level, answerLang: settings.answerLang, topic, notes, contextType: context?.kind, contextId: context?.id }
    if (kind === 'quiz') payload.count = quizCount
    if (kind === 'cards') payload.count = cardCount
    if (kind === 'plan') { payload.days = days; payload.minutes = minutes }
    const data = await callBuddy(payload)
    setBusy(false)
    if (data.error) { setError(errorText(s, data.error)); return }
    if (data._remaining != null) setRemaining(data._remaining)
    const { _remaining, ...clean } = data
    const item = { id: uid(), kind, title: clean.title || topic || s.title, createdAt: Date.now(), data: clean, checks: {} }
    updateSaved((list) => [item, ...list])
    setActiveSetId(item.id)
    bump({})
  }

  function openSet(item) { setTab(item.kind); setActiveSetId(item.id); setError(''); setDrawer(false) }
  function removeSet(id) { updateSaved((list) => list.filter((x) => x.id !== id)); if (activeSetId === id) setActiveSetId(null) }
  function togglePlan(key) {
    updateSaved((list) => list.map((x) => (x.id === activeSetId ? { ...x, checks: { ...(x.checks || {}), [key]: !(x.checks || {})[key] } } : x)))
  }
  function switchTab(next) { setTab(next); setActiveSetId(null); setError('') }
  function makeFrom(kind, question, answer) {
    setTopic(String(question || '').slice(0, 200))
    setNotes(plainText(answer).slice(0, NOTES_MAX))
    switchTab(kind)
  }
  function askInChat(text) {
    setActiveChatId('new-' + uid())
    setTab('ask')
    setActiveSetId(null)
    setPending(text)
  }
  function pickContext(kind, id) { router.push(`/studybuddy?${kind}=${id}`) }
  function clearContext() { setContext(null); router.replace('/studybuddy') }
  function pickFile(fileId) {
    if (!context) return
    router.replace(`/studybuddy?project=${context.id}${fileId ? `&file=${fileId}` : ''}`)
  }

  const tabs = [
    { key: 'ask', label: s.tabs.ask, icon: MessageIcon },
    { key: 'quiz', label: s.tabs.quiz, icon: CheckIcon },
    { key: 'cards', label: s.tabs.cards, icon: LightbulbIcon },
    { key: 'plan', label: s.tabs.plan, icon: CalendarIcon },
  ]
  const shown = activeSet && activeSet.kind === tab ? activeSet : null

  const hero = (
    <section className="lp-bleed overflow-hidden bg-[#070B14] text-white">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="lp-blob lp-blob-a -left-32 -top-28 h-[24rem] w-[24rem] bg-heat/25" />
        <div className="lp-blob lp-blob-b right-[-8rem] top-6 h-[26rem] w-[26rem] bg-indigo-600/25" />
        <div className="lp-grid absolute inset-0" />
      </div>
      <div className={`relative mx-auto max-w-6xl px-4 sm:px-6 ${signedIn ? 'pb-10 pt-8 sm:pt-10' : 'pb-16 pt-12 sm:pt-16'}`}>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/80 backdrop-blur">
              <span className="relative flex h-2 w-2"><span className="lp-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" /></span>
              {s.badge}
            </p>
            <h1 className={`mt-4 font-extrabold tracking-tight ${signedIn ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-6xl'}`}>
              StudyBuddy <span className="lp-gradient-text">AI</span>
            </h1>
            <p className="mt-3 text-sm text-white/70 sm:text-lg">{s.subtitle}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {s.heroPoints.map((point) => (
                <span key={point} className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-white/80"><CheckIcon className="h-3.5 w-3.5 text-heat" />{point}</span>
              ))}
            </div>
          </div>
          {signedIn && (
            <div className="grid w-full grid-cols-3 gap-2 sm:w-auto">
              {[[`🔥 ${streak}`, s.stats.streak], [stats.questions || 0, s.stats.questions], [stats.mastered || 0, s.stats.cardsShort]].map(([value, label]) => (
                <div key={label} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-center backdrop-blur">
                  <p className="text-2xl font-extrabold leading-none">{value}</p>
                  <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-wide text-white/55">{label}</p>
                </div>
              ))}
            </div>
          )}
        </div>
        {!signedIn && (
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/signup" className="btn-heat lp-glow-btn min-h-12 rounded-full px-6 text-base">{s.signIn.signup}<ArrowRightIcon className="h-4 w-4" /></Link>
            <Link href="/login" className="inline-flex min-h-12 items-center rounded-full border border-white/20 px-6 text-sm font-semibold text-white hover:bg-white/10">{s.signIn.login}</Link>
          </div>
        )}
      </div>
    </section>
  )

  if (!signedIn) {
    return (
      <div className="-mt-8 space-y-10">
        {hero}
        <section className="mx-auto max-w-6xl">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {s.features.map((f, i) => (
              <div key={i} className="lp-card p-6">
                <div className="grid h-11 w-11 place-items-center rounded-2xl bg-heat/20 text-xl" aria-hidden="true">{f.icon}</div>
                <h2 className="mt-4 text-lg font-extrabold text-ink">{f.title}</h2>
                <p className="mt-1.5 text-sm text-steel">{f.body}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 rounded-3xl border border-line bg-white p-6 text-center shadow-soft sm:p-10">
            <h2 className="text-2xl font-extrabold tracking-tight text-ink">{s.signIn.title}</h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-steel">{s.signIn.body}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Link href="/signup" className="btn-heat rounded-full px-6">{s.signIn.signup}</Link>
              <Link href="/login" className="btn-ghost rounded-full px-6">{s.signIn.login}</Link>
            </div>
          </div>
        </section>
      </div>
    )
  }

  const sidebar = (
    <Sidebar
      s={s}
      chats={chats}
      activeChatId={activeChatId}
      onOpenChat={openChat}
      onNewChat={newChat}
      onDeleteChat={deleteChat}
      saved={saved}
      activeSetId={activeSetId}
      onOpenSet={openSet}
      onRemoveSet={removeSet}
      stats={stats}
      streak={streak}
      remaining={remaining}
    />
  )

  return (
    <div className="-mt-8 space-y-6">
      {hero}
      <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[272px_minmax(0,1fr)]">
        <aside className="hidden lg:sticky lg:top-24 lg:block lg:self-start">{sidebar}</aside>

        {drawer && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={s.history.title}>
            <button type="button" className="absolute inset-0 bg-ink/50" aria-label={s.close} onClick={() => setDrawer(false)} />
            <div className="absolute inset-y-0 left-0 w-[86%] max-w-sm overflow-y-auto bg-paper p-4 shadow-2xl">
              <div className="mb-3 flex items-center justify-between">
                <p className="font-extrabold text-ink">StudyBuddy</p>
                <button type="button" onClick={() => setDrawer(false)} className="grid h-10 w-10 place-items-center rounded-xl text-xl text-steel hover:bg-white" aria-label={s.close}>×</button>
              </div>
              {sidebar}
            </div>
          </div>
        )}

        <section className="min-w-0 space-y-4">
          {!aiReady && <p className="rounded-xl border border-heat/40 bg-heat/10 px-4 py-3 text-sm text-ink">{s.errors.ai_unavailable}</p>}

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setDrawer(true)} className="btn-ghost min-h-11 rounded-xl lg:hidden" aria-label={s.history.title}>
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10" /></svg>
              <span className="text-xs">{s.history.title}</span>
            </button>
            <div className="flex flex-1 gap-1 overflow-x-auto rounded-2xl border border-line bg-white p-1 shadow-soft [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist">
              {tabs.map((item) => {
                const Icon = item.icon
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={tab === item.key}
                    onClick={() => switchTab(item.key)}
                    className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-sm font-semibold transition-colors ${tab === item.key ? 'bg-ink text-white shadow-sm' : 'text-ink/75 hover:bg-paper'}`}
                  >
                    <Icon className={`h-4 w-4 ${tab === item.key ? 'text-heat' : ''}`} />{item.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white/70 px-3 py-2.5">
            <ContextBar s={s} context={context} myWork={myWork} onPick={pickContext} onClear={clearContext} onFile={pickFile} />
            <div className="flex flex-wrap items-center gap-3">
              <Segmented label={s.level} value={settings.level} onChange={(v) => updateSettings({ level: v })} options={['beginner', 'intermediate', 'advanced'].map((v) => ({ value: v, label: s.levels[v] }))} />
              <label className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wide text-steel">{s.answerLang}</span>
                <select
                  value={settings.answerLang}
                  onChange={(e) => updateSettings({ answerLang: e.target.value })}
                  className="min-h-9 rounded-full border border-line bg-white px-3 text-xs font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-heat/35"
                >
                  {ANSWER_LANGS.map(([code, label]) => <option key={code} value={code}>{code === 'auto' ? s.auto : label}</option>)}
                </select>
              </label>
            </div>
          </div>

          {tab === 'ask' && (
            <AskPanel
              key={activeChatId || 'fresh'}
              s={s}
              lang={lang}
              chat={activeChat}
              onUpdate={updateChat}
              settings={settings}
              setStyle={(v) => updateSettings({ style: v })}
              context={context}
              onMakeFrom={makeFrom}
              onRemaining={setRemaining}
              onAsked={() => bump({ questions: 1 })}
              pending={pending}
              clearPending={() => setPending('')}
            />
          )}

          {tab !== 'ask' && (shown ? (
            <div className="rounded-3xl border border-line bg-white p-5 shadow-soft sm:p-7">
              {shown.kind === 'quiz' && (
                <QuizPlayer
                  key={shown.id}
                  s={s}
                  quiz={shown.data}
                  onNew={() => setActiveSetId(null)}
                  onFinish={(score, total) => bump({ quizzes: 1, scoreSum: score, scoreMax: total })}
                  onExplain={askInChat}
                />
              )}
              {shown.kind === 'cards' && <CardsPlayer key={shown.id} s={s} deck={shown.data} onNew={() => setActiveSetId(null)} onMastered={() => bump({ mastered: 1 })} />}
              {shown.kind === 'plan' && (
                <PlanView
                  s={s}
                  plan={shown.data}
                  checks={shown.checks}
                  onToggle={togglePlan}
                  onNew={() => setActiveSetId(null)}
                  onStudyDay={(d) => askInChat(fill(s.plan.studyDayPrompt, { n: d.day, focus: d.focus, tasks: d.tasks.join('; '), title: shown.data.title }))}
                />
              )}
            </div>
          ) : (
            <form className="space-y-5 rounded-3xl border border-line bg-white p-5 shadow-soft sm:p-7" onSubmit={(e) => { e.preventDefault(); create(tab) }}>
              <div className="flex items-start gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-heat/20 text-xl" aria-hidden="true">{s.makers[tab].icon}</span>
                <div>
                  <h2 className="text-lg font-extrabold text-ink">{s.makers[tab].title}</h2>
                  <p className="text-sm text-steel">{s.makers[tab].body}</p>
                </div>
              </div>
              <SourceFields s={s} topic={topic} setTopic={setTopic} notes={notes} setNotes={setNotes} />
              {tab === 'quiz' && <Segmented label={s.quiz.count} value={quizCount} onChange={setQuizCount} options={[5, 10, 15].map((v) => ({ value: v, label: String(v) }))} />}
              {tab === 'cards' && <Segmented label={s.cards.count} value={cardCount} onChange={setCardCount} options={[8, 12, 20].map((v) => ({ value: v, label: String(v) }))} />}
              {tab === 'plan' && (
                <div className="flex flex-wrap gap-4">
                  <Segmented label={s.plan.days} value={days} onChange={setDays} options={[3, 5, 7, 14].map((v) => ({ value: v, label: String(v) }))} />
                  <Segmented label={s.plan.minutes} value={minutes} onChange={setMinutes} options={[15, 30, 45, 60].map((v) => ({ value: v, label: String(v) }))} />
                </div>
              )}
              {busy ? <Thinking label={s.preparing[tab]} /> : (
                <button type="submit" className="btn-heat lp-glow-btn min-h-12 rounded-full px-7">
                  <SparklesIcon className="h-4 w-4" />
                  {tab === 'quiz' ? s.quiz.create : tab === 'cards' ? s.cards.create : s.plan.create}
                </button>
              )}
              <ErrorNote text={error} />
            </form>
          ))}
          <p className="text-xs text-steel">{s.disclaimer}</p>
        </section>
      </div>
    </div>
  )
}
