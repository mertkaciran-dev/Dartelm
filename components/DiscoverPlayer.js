'use client'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { isRateLimited } from '@/lib/rate-limit'
import { useLang } from './LanguageProvider'
import LocalTime from './LocalTime'
import AvatarFill from './AvatarFill'
import VerifiedBadge from './VerifiedBadge'
import MediaCarousel from './MediaCarousel'
import { formatTime, PlayGlyph } from './discover-ui'
import { BookmarkIcon, CheckIcon, CommentIcon, HeartIcon, LightbulbIcon, ShareIcon, VolumeIcon } from './Icons'

const PREFS = 'dartelm_player_prefs'
const HINT = 'dartelm_swipe_hint_seen'
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2]

function readPrefs() {
  try {
    const p = JSON.parse(window.localStorage.getItem(PREFS) || '{}')
    const legacyMuted = window.localStorage.getItem('dartelm-video-muted')
    return {
      muted: typeof p.muted === 'boolean' ? p.muted : legacyMuted === 'true',
      volume: typeof p.volume === 'number' ? Math.min(1, Math.max(0, p.volume)) : 1,
      speed: SPEEDS.includes(p.speed) ? p.speed : 1,
      autoNext: typeof p.autoNext === 'boolean' ? p.autoNext : true,
    }
  } catch {
    return { muted: false, volume: 1, speed: 1, autoNext: true }
  }
}

function Icon({ d, className = 'h-5 w-5', fill = 'none' }) {
  return (
    <svg viewBox="0 0 24 24" fill={fill} stroke={fill === 'none' ? 'currentColor' : 'none'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {d}
    </svg>
  )
}
const PauseGlyph = ({ className }) => <Icon className={className} fill="currentColor" d={<><rect x="6" y="4" width="4.5" height="16" rx="1.2" /><rect x="13.5" y="4" width="4.5" height="16" rx="1.2" /></>} />
const CloseGlyph = ({ className }) => <Icon className={className} d={<path d="M6 6l12 12M18 6L6 18" />} />
const UpGlyph = ({ className }) => <Icon className={className} d={<path d="M6 15l6-6 6 6" />} />
const DownGlyph = ({ className }) => <Icon className={className} d={<path d="M6 9l6 6 6-6" />} />
const ExpandGlyph = ({ className }) => <Icon className={className} d={<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />} />
const ShrinkGlyph = ({ className }) => <Icon className={className} d={<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />} />
const PipGlyph = ({ className }) => <Icon className={className} d={<><rect x="3" y="5" width="18" height="14" rx="2" /><rect x="12" y="11" width="7" height="6" rx="1" fill="currentColor" /></>} />
const KeyGlyph = ({ className }) => <Icon className={className} d={<><rect x="2.5" y="6" width="19" height="12" rx="2" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" /></>} />
const LoopGlyph = ({ className }) => <Icon className={className} d={<path d="M17 2l3 3-3 3M3 11V9a4 4 0 0 1 4-4h13M7 22l-3-3 3-3M21 13v2a4 4 0 0 1-4 4H4" />} />
const NextGlyph = ({ className }) => <Icon className={className} d={<><path d="M5 5l9 7-9 7V5z" fill="currentColor" /><path d="M19 5v14" /></>} />

function Comments({ id, loggedIn, d, onClose, onAdd }) {
  const supabase = useMemo(() => createClient(), [])
  const { t: dict } = useLang()
  const [list, setList] = useState(null)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const inputRef = useRef(null)
  const sel = 'id,body,created_at,profiles!author_id(username,badge,avatar_path)'

  useEffect(() => {
    let active = true
    setList(null)
    setError('')
    supabase.from('video_comments').select(sel).eq('video_id', id).order('created_at', { ascending: false })
      .then(({ data, error: queryError }) => {
        if (!active) return
        if (queryError) { console.error('Could not load video comments:', queryError); setError(d.commentLoadError); setList([]); return }
        setList(data || [])
      })
    return () => { active = false }
  }, [id, supabase, d.commentLoadError])

  async function send(e) {
    e.preventDefault()
    const body = text.trim()
    if (!body || sending) return
    setError('')
    setSending(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setError(d.commentSendError); return }
      const { data, error: insertError } = await supabase.from('video_comments').insert({ video_id: id, author_id: user.id, body }).select(sel).single()
      if (insertError) {
        console.error('Could not send video comment:', insertError)
        setError(isRateLimited(insertError) ? dict.limits?.rateLimited || d.commentSendError : d.commentSendError)
        return
      }
      setList((current) => [data, ...(current || [])])
      setText('')
      onAdd()
    } finally {
      setSending(false)
    }
  }

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-label={d.comments}
      className="dx-sheet absolute inset-x-0 bottom-0 z-40 flex h-[72%] flex-col rounded-t-3xl bg-[#111827]/95 text-white shadow-2xl ring-1 ring-white/10 backdrop-blur-xl md:inset-y-0 md:left-auto md:right-0 md:h-full md:w-[380px] md:rounded-none md:rounded-l-3xl"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-white/25 md:hidden" aria-hidden="true" />
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
        <h3 className="text-base font-extrabold">{d.comments}{list ? <span className="ml-1.5 text-white/50">{list.length}</span> : null}</h3>
        <button type="button" onClick={onClose} aria-label={d.close} className="grid h-10 w-10 place-items-center rounded-full bg-white/10 hover:bg-white/20">
          <CloseGlyph className="h-4 w-4" />
        </button>
      </div>
      <ul className="dx-noscroll flex-1 space-y-4 overflow-y-auto px-5 py-4 text-sm">
        {list === null && [0, 1, 2].map((n) => (
          <li key={n} className="flex gap-3" aria-hidden="true"><span className="dx-skeleton h-9 w-9 rounded-full" /><span className="flex-1 space-y-2"><span className="dx-skeleton block h-3 w-24 rounded" /><span className="dx-skeleton block h-3 w-full rounded" /></span></li>
        ))}
        {list?.length === 0 && !error && (
          <li className="py-10 text-center text-white/60"><CommentIcon className="mx-auto mb-2 h-8 w-8 text-white/30" />{d.noComments}</li>
        )}
        {list?.map((comment) => (
          <li key={comment.id} className="flex items-start gap-3">
            <Link href={`/u/${comment.profiles.username}`} className="relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-heat text-[11px] font-bold text-ink">
              <AvatarFill path={comment.profiles?.avatar_path} letter={comment.profiles.username[0].toUpperCase()} />
            </Link>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <Link href={`/u/${comment.profiles.username}`} className="font-bold hover:underline">@{comment.profiles.username}</Link>
                <VerifiedBadge badge={comment.profiles.badge} className="h-3.5 w-3.5" />
                <span className="text-[11px] text-white/45"><LocalTime value={comment.created_at} mode="date" /></span>
              </div>
              <p className="mt-0.5 break-words text-white/90">{comment.body}</p>
            </div>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="px-5 pb-2 text-sm text-red-300">{error}</p>}
      {loggedIn ? (
        <form onSubmit={send} className="flex gap-2 border-t border-white/10 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
            placeholder={d.commentPlaceholder}
            aria-label={d.commentPlaceholder}
            className="min-h-11 flex-1 rounded-full border border-white/15 bg-white/10 px-4 text-sm text-white placeholder:text-white/45 focus:border-heat focus:outline-none"
          />
          <button disabled={!text.trim() || sending} className="min-h-11 shrink-0 rounded-full bg-heat px-4 text-sm font-extrabold text-ink disabled:opacity-40">{d.send}</button>
        </form>
      ) : (
        <p className="border-t border-white/10 p-4 text-center text-sm text-white/70">
          <Link href="/login" className="font-bold text-heat underline">{d.signIn}</Link> {d.loginToComment}.
        </p>
      )}
    </aside>
  )
}

function Scrubber({ el, time, d }) {
  const bar = useRef(null)
  const [drag, setDrag] = useState(null)
  const duration = time.dur || 0
  const shown = drag !== null ? drag : time.cur
  const pct = duration ? Math.min(100, (shown / duration) * 100) : 0
  const buf = duration ? Math.min(100, (time.buf / duration) * 100) : 0

  function ratioAt(clientX) {
    const rect = bar.current.getBoundingClientRect()
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
  }
  function down(e) {
    if (!duration || !el) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag(ratioAt(e.clientX) * duration)
  }
  function move(e) {
    if (drag === null) return
    e.stopPropagation()
    setDrag(ratioAt(e.clientX) * duration)
  }
  function up(e) {
    if (drag === null) return
    e.stopPropagation()
    const value = ratioAt(e.clientX) * duration
    if (el) el.currentTime = value
    setDrag(null)
  }

  return (
    <div className="pointer-events-auto">
      <div className="mb-1 flex justify-between font-mono text-[11px] font-semibold text-white/80 tabular-nums">
        <span>{formatTime(shown)}</span>
        <span>{formatTime(duration)}</span>
      </div>
      <div
        ref={bar}
        role="slider"
        tabIndex={-1}
        aria-label={d.seek}
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(shown)}
        aria-valuetext={`${formatTime(shown)} / ${formatTime(duration)}`}
        data-drag={drag !== null}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => setDrag(null)}
        onClick={(e) => e.stopPropagation()}
        className="dx-scrub relative flex h-6 cursor-pointer touch-none items-center"
      >
        <div className="dx-scrub-track relative h-1 w-full overflow-hidden rounded-full bg-white/25 transition-[height]">
          <div className="absolute inset-y-0 left-0 bg-white/35" style={{ width: `${buf}%` }} />
          <div className={`absolute inset-y-0 left-0 bg-heat ${drag === null ? 'transition-[width] duration-200 ease-linear' : ''}`} style={{ width: `${pct}%` }} />
        </div>
        <div className="dx-scrub-knob pointer-events-none absolute top-1/2 h-3.5 w-3.5 rounded-full bg-white opacity-0 shadow transition" style={{ left: `${pct}%`, transform: 'translate(-50%, -50%) scale(.6)' }} />
        {drag !== null && (
          <div className="pointer-events-none absolute -top-9 rounded-md bg-black/80 px-2 py-1 font-mono text-xs font-bold" style={{ left: `${pct}%`, transform: 'translateX(-50%)' }}>{formatTime(drag)}</div>
        )}
      </div>
    </div>
  )
}

export default function DiscoverPlayer({ videos, startIndex, fromHash, st, loggedIn, d, onLike, onSave, onComment, onNearEnd, onClose }) {
  const [mounted, setMounted] = useState(false)
  const [active, setActive] = useState(startIndex)
  const [prefs, setPrefs] = useState({ muted: false, volume: 1, speed: 1, autoNext: true })
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState({ cur: 0, dur: 0, buf: 0 })
  const [waiting, setWaiting] = useState(false)
  const [needsTap, setNeedsTap] = useState(false)
  const [comments, setComments] = useState(false)
  const [help, setHelp] = useState(false)
  const [speedMenu, setSpeedMenu] = useState(false)
  const [fs, setFs] = useState(false)
  const [fast, setFast] = useState(false)
  const [heart, setHeart] = useState(null)
  const [center, setCenter] = useState(null)
  const [toast, setToast] = useState(null)
  const [expanded, setExpanded] = useState(false)
  const [hint, setHint] = useState(false)
  const [failed, setFailed] = useState({})
  const [pipOk, setPipOk] = useState(false)
  const [popId, setPopId] = useState(null)
  const root = useRef(null)
  const scroller = useRef(null)
  const els = useRef({})
  const canvases = useRef({})
  const raf = useRef(null)
  const gesture = useRef({ timer: null, hold: null, last: 0, x: 0, y: 0, fast: false, moved: false })
  const prefsRef = useRef(prefs)
  const activeRef = useRef(active)
  const toastTimer = useRef(null)
  prefsRef.current = prefs
  activeRef.current = active

  const video = videos[active]
  const activeId = video?.id
  const activeEl = useCallback(() => (activeId ? els.current[activeId] : null), [activeId])

  // Mount: prefs, scroll lock, start position, back button closes the player.
  useLayoutEffect(() => {
    setMounted(true)
    const loaded = readPrefs()
    setPrefs(loaded)
    prefsRef.current = loaded
    setPipOk(typeof document !== 'undefined' && !!document.pictureInPictureEnabled)
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = overflow }
  }, [])

  useLayoutEffect(() => {
    if (!mounted || !scroller.current) return
    scroller.current.scrollTop = startIndex * scroller.current.clientHeight
    scroller.current.focus({ preventScroll: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted])

  const pushed = useRef(false)
  const didPush = useRef(false)
  useEffect(() => {
    const id = videos[startIndex]?.id
    if (!fromHash && id && !didPush.current) {
      didPush.current = true
      window.history.pushState({ ...(window.history.state || {}), dxPlayer: true }, '', `${window.location.pathname}${window.location.search}#video-${id}`)
      pushed.current = true
    }
    const onPop = () => { pushed.current = false; onClose() }
    window.addEventListener('popstate', onPop)
    if (videos.length > 1 && window.matchMedia('(pointer: coarse)').matches && !window.localStorage.getItem(HINT)) {
      setHint(true)
      window.localStorage.setItem(HINT, '1')
      window.setTimeout(() => setHint(false), 3500)
    }
    return () => window.removeEventListener('popstate', onPop)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const requestClose = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
    Object.values(els.current).forEach((el) => el?.pause())
    if (pushed.current) { window.history.back(); return }
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`)
    onClose()
  }, [onClose])

  function savePrefs(next) {
    const merged = { ...prefsRef.current, ...next }
    prefsRef.current = merged
    setPrefs(merged)
    try { window.localStorage.setItem(PREFS, JSON.stringify(merged)) } catch {}
  }

  function flash(message) {
    window.clearTimeout(toastTimer.current)
    setToast(message)
    toastTimer.current = window.setTimeout(() => setToast(null), 2200)
  }

  function startPlay(el) {
    if (!el) return
    const p = el.play()
    if (p?.catch) {
      p.catch((error) => {
        if (error?.name === 'NotAllowedError' && !el.muted) {
          el.muted = true
          setNeedsTap(true)
          el.play().catch(() => {})
        }
      })
    }
  }

  function drawBackdrop(id) {
    const el = els.current[id]
    const canvas = canvases.current[id]
    if (!el || !canvas || !el.videoWidth) return
    try {
      canvas.width = 48
      canvas.height = Math.round(48 * (el.videoHeight / el.videoWidth)) || 85
      canvas.getContext('2d').drawImage(el, 0, 0, canvas.width, canvas.height)
    } catch {}
  }

  // Active video plays, the rest pause.
  useEffect(() => {
    if (!mounted) return
    setTime({ cur: 0, dur: 0, buf: 0 })
    setExpanded(false)
    setWaiting(false)
    Object.entries(els.current).forEach(([id, el]) => {
      if (!el) return
      if (id === activeId) {
        el.muted = needsTap ? true : prefsRef.current.muted
        el.volume = prefsRef.current.volume
        el.playbackRate = prefsRef.current.speed
        if (el.readyState >= 1) setTime({ cur: el.currentTime, dur: el.duration || 0, buf: 0 })
        startPlay(el)
      } else {
        el.pause()
      }
    })
    if (activeId) {
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}#video-${activeId}`)
    }
    if (active >= videos.length - 3) onNearEnd?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, activeId, mounted])

  useEffect(() => {
    const el = activeEl()
    if (!el) return
    el.muted = needsTap ? true : prefs.muted
    el.volume = prefs.volume
    if (!gesture.current.fast) el.playbackRate = prefs.speed
  }, [prefs, needsTap, activeEl])

  useEffect(() => {
    function onFs() { setFs(!!(document.fullscreenElement || document.webkitFullscreenElement)) }
    document.addEventListener('fullscreenchange', onFs)
    document.addEventListener('webkitfullscreenchange', onFs)
    return () => {
      document.removeEventListener('fullscreenchange', onFs)
      document.removeEventListener('webkitfullscreenchange', onFs)
    }
  }, [])

  const goTo = useCallback((index) => {
    const box = scroller.current
    if (!box) return
    const next = Math.max(0, Math.min(videos.length - 1, index))
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    box.scrollTo({ top: next * box.clientHeight, behavior: reduce ? 'auto' : 'smooth' })
  }, [videos.length])

  function onScroll() {
    if (raf.current) cancelAnimationFrame(raf.current)
    raf.current = requestAnimationFrame(() => {
      const box = scroller.current
      if (!box?.clientHeight) return
      const index = Math.max(0, Math.min(videos.length - 1, Math.round(box.scrollTop / box.clientHeight)))
      if (index !== activeRef.current) {
        setActive(index)
        setSpeedMenu(false)
        setHint(false)
      }
    })
  }

  const togglePlay = useCallback(() => {
    const el = activeEl()
    if (!el) return
    if (el.paused) { startPlay(el); setCenter({ type: 'play', key: Date.now() }) } else { el.pause(); setCenter({ type: 'pause', key: Date.now() }) }
  }, [activeEl])

  const toggleMute = useCallback(() => {
    if (needsTap) { setNeedsTap(false); savePrefs({ muted: false }); return }
    savePrefs({ muted: !prefsRef.current.muted, volume: prefsRef.current.volume || 1 })
  }, [needsTap])

  const seekBy = useCallback((delta) => {
    const el = activeEl()
    if (!el || !el.duration) return
    el.currentTime = Math.max(0, Math.min(el.duration - 0.05, el.currentTime + delta))
  }, [activeEl])

  const toggleFs = useCallback(() => {
    const box = root.current
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)
      return
    }
    if (box?.requestFullscreen) box.requestFullscreen({ navigationUI: 'hide' }).catch(() => {})
    else if (box?.webkitRequestFullscreen) box.webkitRequestFullscreen()
    else activeEl()?.webkitEnterFullscreen?.()
  }, [activeEl])

  const togglePip = useCallback(async () => {
    const el = activeEl()
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture()
      else if (el) await el.requestPictureInPicture()
    } catch (error) { console.error('Picture in picture failed:', error) }
  }, [activeEl])

  const doLike = useCallback((id, forceOn = false, point = null) => {
    if (!loggedIn) { flash(d.loginToAct); return }
    const changed = onLike(id, forceOn)
    if (point) setHeart({ id, ...point, key: Date.now() })
    if (changed) { setPopId(`${id}:like`); window.setTimeout(() => setPopId(null), 400) }
  }, [loggedIn, onLike, d.loginToAct])

  const doSave = useCallback((id) => {
    if (!loggedIn) { flash(d.loginToAct); return }
    if (onSave(id)) { setPopId(`${id}:save`); window.setTimeout(() => setPopId(null), 400) }
  }, [loggedIn, onSave, d.loginToAct])

  async function share(id) {
    const url = `${window.location.origin}/discover#video-${id}`
    const item = videos.find((v) => v.id === id)
    try {
      if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: 'Dartelm', text: item?.caption || 'Dartelm', url })
        return
      }
      await navigator.clipboard.writeText(url)
      flash(d.copied)
    } catch (error) {
      if (error?.name === 'AbortError') return
      flash(d.shareError)
    }
  }

  // Keyboard
  useEffect(() => {
    function onKey(e) {
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) {
        if (e.key === 'Escape') e.target.blur()
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const key = e.key
      const lower = key.toLowerCase()
      if (key === 'Escape') {
        e.preventDefault()
        if (help) setHelp(false)
        else if (speedMenu) setSpeedMenu(false)
        else if (comments) setComments(false)
        else requestClose()
        return
      }
      if (key === ' ' || lower === 'k') { e.preventDefault(); togglePlay() }
      else if (key === 'ArrowDown' || key === 'PageDown') { e.preventDefault(); goTo(activeRef.current + 1) }
      else if (key === 'ArrowUp' || key === 'PageUp') { e.preventDefault(); goTo(activeRef.current - 1) }
      else if (key === 'ArrowRight') { e.preventDefault(); seekBy(5) }
      else if (key === 'ArrowLeft') { e.preventDefault(); seekBy(-5) }
      else if (lower === 'm') toggleMute()
      else if (lower === 'f') toggleFs()
      else if (lower === 'l' && activeId) doLike(activeId)
      else if (lower === 'c') setComments((v) => !v)
      else if (lower === 'p' && pipOk) togglePip()
      else if (key === '?') setHelp((v) => !v)
      else if (/^[0-9]$/.test(key)) {
        const el = activeEl()
        if (el?.duration) el.currentTime = (Number(key) / 10) * el.duration
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [help, speedMenu, comments, requestClose, togglePlay, goTo, seekBy, toggleMute, toggleFs, togglePip, doLike, activeId, activeEl, pipOk])

  // Tap = play/pause, double tap = like, press and hold = 2x speed.
  function pointerDown(e, id) {
    if (e.button && e.button !== 0) return
    const g = gesture.current
    g.x = e.clientX; g.y = e.clientY; g.moved = false
    window.clearTimeout(g.hold)
    g.hold = window.setTimeout(() => {
      const el = els.current[id]
      if (!el || el.paused || g.moved) return
      g.fast = true
      el.playbackRate = 2
      setFast(true)
    }, 420)
  }
  function pointerMove(e) {
    const g = gesture.current
    if (Math.abs(e.clientX - g.x) > 10 || Math.abs(e.clientY - g.y) > 10) { g.moved = true; window.clearTimeout(g.hold) }
  }
  function endFast(id) {
    const g = gesture.current
    window.clearTimeout(g.hold)
    if (!g.fast) return false
    g.fast = false
    const el = els.current[id]
    if (el) el.playbackRate = prefsRef.current.speed
    setFast(false)
    return true
  }
  function pointerUp(e, id) {
    if (endFast(id)) return
    const g = gesture.current
    if (g.moved) return
    if (needsTap) { setNeedsTap(false); savePrefs({ muted: false }) }
    const nowTs = Date.now()
    const rect = e.currentTarget.getBoundingClientRect()
    const point = { x: e.clientX - rect.left, y: e.clientY - rect.top }
    if (nowTs - g.last < 300) {
      window.clearTimeout(g.timer)
      g.last = 0
      doLike(id, true, point)
      return
    }
    g.last = nowTs
    window.clearTimeout(g.timer)
    g.timer = window.setTimeout(() => { if (speedMenu) setSpeedMenu(false); else togglePlay() }, 260)
  }

  if (!mounted) return null
  const total = videos.length
  const state = (id) => st[id] || { liked: false, n: 0, saved: false, c: 0 }
  const topBtn = 'grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-heat'

  return createPortal(
    <div ref={root} className="dx-player fixed inset-0 bg-black text-white" style={{ zIndex: 2147483600 }} role="dialog" aria-modal="true" aria-label={d.title}>
      {/* Top bar */}
      <div className={`pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-2 bg-gradient-to-b from-black/70 to-transparent px-3 pb-6 pt-[calc(0.75rem+env(safe-area-inset-top))] transition-[padding] duration-300 sm:px-5 ${comments ? 'md:pr-[400px]' : ''}`}>
        <div className="pointer-events-auto flex items-center gap-2">
          <button type="button" onClick={requestClose} aria-label={d.close} className={topBtn}><CloseGlyph className="h-5 w-5" /></button>
          <span className="rounded-full bg-white/10 px-3 py-1.5 font-mono text-xs font-bold tabular-nums backdrop-blur-md" aria-live="polite">
            {d.position.replace('{current}', String(active + 1)).replace('{total}', String(total))}
          </span>
        </div>
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => { savePrefs({ autoNext: !prefs.autoNext }); flash(prefs.autoNext ? d.autoNextOff : d.autoNextOn) }}
            aria-pressed={prefs.autoNext}
            aria-label={d.autoNext}
            title={prefs.autoNext ? d.autoNextOn : d.autoNextOff}
            className={`flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-bold backdrop-blur-md transition ${prefs.autoNext ? 'bg-heat text-ink' : 'bg-white/10 text-white hover:bg-white/20'}`}
          >
            {prefs.autoNext ? <NextGlyph className="h-4 w-4" /> : <LoopGlyph className="h-4 w-4" />}
            <span className="hidden sm:inline">{d.autoNext}</span>
          </button>
          <div className="relative">
            <button type="button" onClick={() => setSpeedMenu((v) => !v)} aria-haspopup="menu" aria-expanded={speedMenu} aria-label={d.speed} className={`${topBtn} w-auto px-3 font-mono text-xs font-bold`}>
              {prefs.speed}×
            </button>
            {speedMenu && (
              <div role="menu" className="absolute right-0 top-12 w-36 overflow-hidden rounded-2xl bg-[#111827]/95 p-1.5 shadow-2xl ring-1 ring-white/10 backdrop-blur-xl">
                <p className="px-3 pb-1 pt-1.5 text-[11px] font-bold uppercase tracking-wider text-white/50">{d.speed}</p>
                {SPEEDS.map((s) => (
                  <button key={s} type="button" role="menuitemradio" aria-checked={prefs.speed === s} onClick={() => { savePrefs({ speed: s }); setSpeedMenu(false) }} className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold hover:bg-white/10 ${prefs.speed === s ? 'text-heat' : ''}`}>
                    <span>{s === 1 ? d.normal : `${s}×`}</span>{prefs.speed === s && <CheckIcon className="h-4 w-4" />}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="group/vol flex items-center rounded-full bg-white/10 backdrop-blur-md">
            <button type="button" onClick={toggleMute} aria-label={prefs.muted || needsTap ? d.unmute : d.mute} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-heat">
              <VolumeIcon muted={prefs.muted || needsTap} className="h-5 w-5" />
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={prefs.muted || needsTap ? 0 : prefs.volume}
              onChange={(e) => { const v = Number(e.target.value); setNeedsTap(false); savePrefs({ volume: v, muted: v === 0 }) }}
              aria-label={d.volume}
              className="dx-range hidden w-0 opacity-0 transition-all duration-300 md:block md:group-hover/vol:mr-3 md:group-hover/vol:w-24 md:group-hover/vol:opacity-100 md:focus:mr-3 md:focus:w-24 md:focus:opacity-100"
            />
          </div>
          {pipOk && video?.video_url && (
            <button type="button" onClick={togglePip} aria-label={d.pip} title={d.pip} className={`${topBtn} hidden sm:grid`}><PipGlyph className="h-5 w-5" /></button>
          )}
          <button type="button" onClick={() => setHelp((v) => !v)} aria-label={d.shortcuts} title={d.shortcuts} className={`${topBtn} hidden md:grid`}><KeyGlyph className="h-5 w-5" /></button>
          <button type="button" onClick={toggleFs} aria-label={fs ? d.exitFullscreen : d.fullscreen} title={fs ? d.exitFullscreen : d.fullscreen} className={topBtn}>
            {fs ? <ShrinkGlyph className="h-5 w-5" /> : <ExpandGlyph className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Vertical feed */}
      <div
        ref={scroller}
        onScroll={onScroll}
        tabIndex={-1}
        className="dx-noscroll h-full snap-y snap-mandatory overflow-y-auto overscroll-contain focus:outline-none"
      >
        {videos.map((item, index) => {
          const near = Math.abs(index - active) <= 1
          const isActive = index === active
          const s = state(item.id)
          const name = item.profiles?.username || ''
          return (
            <section key={item.id} className="relative h-full w-full snap-start snap-always overflow-hidden" aria-label={d.position.replace('{current}', String(index + 1)).replace('{total}', String(total))}>
              <canvas ref={(c) => { canvases.current[item.id] = c }} className="dx-backdrop pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />
              <div className="absolute inset-0 bg-black/40" aria-hidden="true" />
              <div className={`relative flex h-full w-full items-center justify-center transition-[padding] duration-300 md:gap-5 md:py-5 ${isActive && comments ? 'md:pr-[380px]' : ''}`}>
                <div
                  className="relative h-full w-full overflow-hidden bg-black md:aspect-[9/16] md:h-full md:w-auto md:max-w-[calc(100vw-9rem)] md:rounded-[24px] md:shadow-[0_30px_80px_-20px_rgba(0,0,0,.9)] md:ring-1 md:ring-white/10"
                  onPointerDown={(e) => pointerDown(e, item.id)}
                  onPointerMove={pointerMove}
                  onPointerUp={(e) => pointerUp(e, item.id)}
                  onPointerCancel={() => endFast(item.id)}
                  onPointerLeave={() => endFast(item.id)}
                  onContextMenu={(e) => e.preventDefault()}
                >
                  {item.video_url ? (
                    near ? (
                      <video
                        ref={(el) => { els.current[item.id] = el }}
                        src={item.video_url}
                        playsInline
                        preload={isActive || index === active + 1 ? 'auto' : 'metadata'}
                        muted
                        disablePictureInPicture={false}
                        onLoadedMetadata={(e) => { const dur = e.currentTarget.duration; if (isActive) setTime((t) => ({ ...t, dur })) }}
                        onLoadedData={() => drawBackdrop(item.id)}
                        onPlay={() => { if (isActive) { setPlaying(true); drawBackdrop(item.id) } }}
                        onPause={() => { if (isActive) setPlaying(false) }}
                        onWaiting={() => { if (isActive) setWaiting(true) }}
                        onPlaying={() => { if (isActive) setWaiting(false) }}
                        onCanPlay={() => { if (isActive) setWaiting(false) }}
                        onTimeUpdate={(e) => {
                          if (!isActive) return
                          const el = e.currentTarget
                          const buf = el.buffered.length ? el.buffered.end(el.buffered.length - 1) : 0
                          setTime({ cur: el.currentTime, dur: el.duration || 0, buf })
                        }}
                        onEnded={(e) => {
                          if (!isActive) return
                          if (prefsRef.current.autoNext && index < videos.length - 1) goTo(index + 1)
                          else { e.currentTarget.currentTime = 0; startPlay(e.currentTarget) }
                        }}
                        onError={() => setFailed((f) => ({ ...f, [item.id]: true }))}
                        className="h-full w-full select-none object-contain"
                      />
                    ) : null
                  ) : (
                    <MediaCarousel images={item.media} className="absolute inset-0 h-full w-full rounded-none" fit="contain" />
                  )}

                  {failed[item.id] && (
                    <div className="absolute inset-0 grid place-items-center bg-black/70 p-6 text-center text-sm text-white/80">{d.videoError}</div>
                  )}

                  {isActive && waiting && !failed[item.id] && (
                    <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden="true">
                      <span className="dx-spin h-12 w-12 rounded-full border-[3px] border-white/25 border-t-heat" />
                    </div>
                  )}

                  {isActive && !playing && !waiting && item.video_url && !failed[item.id] && (
                    <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden="true">
                      <span className="grid h-20 w-20 place-items-center rounded-full bg-black/45 ring-1 ring-white/25 backdrop-blur-md"><PlayGlyph className="ml-1 h-9 w-9" /></span>
                    </div>
                  )}

                  {isActive && center && (
                    <div key={center.key} className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden="true">
                      <span className="dx-center-icon grid h-20 w-20 place-items-center rounded-full bg-black/50 backdrop-blur-md">
                        {center.type === 'play' ? <PlayGlyph className="ml-1 h-9 w-9" /> : <PauseGlyph className="h-9 w-9" />}
                      </span>
                    </div>
                  )}

                  {isActive && fast && (
                    <div className="pointer-events-none absolute left-1/2 top-20 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1.5 text-xs font-extrabold backdrop-blur-md">{d.holdFast} ▸▸</div>
                  )}

                  {isActive && needsTap && (
                    <button type="button" onPointerUp={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); setNeedsTap(false); savePrefs({ muted: false }) }} className="absolute left-1/2 top-20 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-ink shadow-xl">
                      <VolumeIcon muted className="h-4 w-4" />{d.tapUnmute}
                    </button>
                  )}

                  {heart?.id === item.id && (
                    <span key={heart.key} className="dx-heart pointer-events-none absolute z-10 text-heat drop-shadow-[0_6px_20px_rgba(227,167,47,.6)]" style={{ left: heart.x, top: heart.y }} aria-hidden="true">
                      <HeartIcon filled className="h-24 w-24" />
                    </span>
                  )}

                  {/* Caption + progress */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pr-20 pt-16 md:pr-4">
                    <Link href={`/u/${name}`} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} className="pointer-events-auto inline-flex items-center gap-1.5 text-[15px] font-extrabold hover:underline">
                      @{name}<VerifiedBadge badge={item.profiles?.badge} className="h-4 w-4" />
                    </Link>
                    {item.created_at && <span className="ml-2 text-xs text-white/55"><LocalTime value={item.created_at} mode="date" /></span>}
                    {item.caption && (
                      <p className={`mt-1.5 text-sm leading-snug text-white/90 ${isActive && expanded ? '' : 'line-clamp-2'}`}>
                        {item.caption}
                      </p>
                    )}
                    {item.caption && item.caption.length > 90 && isActive && (
                      <button type="button" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onClick={() => setExpanded((v) => !v)} className="pointer-events-auto mt-0.5 block text-xs font-bold text-white/70 hover:text-white">
                        {expanded ? d.less : d.more}
                      </button>
                    )}
                    {item.ideas && (
                      <div className="mt-2.5">
                        <Link href={`/ideas/${item.ideas.id}`} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} className="pointer-events-auto inline-flex max-w-full items-center gap-1.5 rounded-full bg-heat/95 px-3 py-1.5 text-xs font-extrabold text-ink shadow-lg hover:bg-heat">
                          <LightbulbIcon className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{item.ideas.title}</span>
                        </Link>
                      </div>
                    )}
                    {isActive && item.video_url && (
                      <div className="mt-3" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
                        <Scrubber el={els.current[item.id]} time={time} d={d} />
                      </div>
                    )}
                  </div>
                </div>

                {/* Action rail */}
                <div className="absolute bottom-[calc(7.5rem+env(safe-area-inset-bottom))] right-2.5 z-20 flex flex-col items-center gap-3.5 md:static md:mb-2 md:self-end">
                  <Link href={`/u/${name}`} aria-label={d.profile} className="relative mb-1 grid h-12 w-12 place-items-center overflow-hidden rounded-full bg-heat text-sm font-extrabold text-ink ring-2 ring-white">
                    <AvatarFill path={item.profiles?.avatar_path} letter={name[0]?.toUpperCase() || '?'} />
                  </Link>
                  <RailButton label={d.like} active={s.liked} pop={popId === `${item.id}:like`} onClick={() => doLike(item.id)} count={<span className="count-metric">{s.n}</span>}>
                    <HeartIcon filled={s.liked} className="h-6 w-6" />
                  </RailButton>
                  <RailButton label={d.comments} active={isActive && comments} onClick={() => { if (!isActive) goTo(index); setComments((v) => !v) }} count={s.c}>
                    <CommentIcon className="h-6 w-6" />
                  </RailButton>
                  <RailButton label={s.saved ? d.saved : d.save} active={s.saved} pop={popId === `${item.id}:save`} onClick={() => doSave(item.id)} count={s.saved ? d.saved : d.save}>
                    <BookmarkIcon filled={s.saved} className="h-6 w-6" />
                  </RailButton>
                  <RailButton label={d.share} onClick={() => share(item.id)} count={d.share}>
                    <ShareIcon className="h-6 w-6" />
                  </RailButton>
                </div>
              </div>
            </section>
          )
        })}
      </div>

      {/* Desktop up/down */}
      <div className={`pointer-events-none absolute top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-3 transition-[right] duration-300 md:flex ${comments ? 'right-[400px]' : 'right-5'}`}>
        <button type="button" onClick={() => goTo(active - 1)} disabled={active === 0} aria-label={d.previous} className={`${topBtn} pointer-events-auto h-12 w-12 disabled:opacity-30`}><UpGlyph className="h-6 w-6" /></button>
        <button type="button" onClick={() => goTo(active + 1)} disabled={active >= total - 1} aria-label={d.next} className={`${topBtn} pointer-events-auto h-12 w-12 disabled:opacity-30`}><DownGlyph className="h-6 w-6" /></button>
      </div>

      {comments && activeId && (
        <Comments id={activeId} loggedIn={loggedIn} d={d} onClose={() => setComments(false)} onAdd={() => onComment(activeId)} />
      )}

      {hint && (
        <div className="pointer-events-none absolute inset-x-0 bottom-36 z-30 flex flex-col items-center gap-2 text-center text-sm font-bold" aria-hidden="true">
          <span className="dx-bounce grid h-12 w-12 place-items-center rounded-full bg-white/15 backdrop-blur-md"><UpGlyph className="h-6 w-6" /></span>
          <span className="rounded-full bg-black/60 px-3 py-1.5 backdrop-blur-md">{d.swipeHint}</span>
        </div>
      )}

      {toast && (
        <div role="status" className="dx-fade-in pointer-events-none absolute bottom-[calc(2rem+env(safe-area-inset-bottom))] left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full bg-white px-4 py-2 text-sm font-bold text-ink shadow-2xl">
          {toast}
        </div>
      )}

      {help && (
        <div className="absolute inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={() => setHelp(false)}>
          <div className="w-full max-w-sm rounded-3xl bg-[#111827] p-6 shadow-2xl ring-1 ring-white/10" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-extrabold">{d.shortcuts}</h2>
              <button type="button" onClick={() => setHelp(false)} aria-label={d.close} className={topBtn}><CloseGlyph className="h-4 w-4" /></button>
            </div>
            <dl className="space-y-2.5 text-sm">
              {[['Space / K', d.keyPlay], ['↑ ↓', d.keyNav], ['← →', d.keySeek], ['M', d.keyMute], ['F', d.keyFull], ['L', d.keyLike], ['C', d.keyComments], ['0–9', d.seek], ['Esc', d.keyClose]].map(([k, label]) => (
                <div key={label} className="flex items-center justify-between gap-3">
                  <dt className="text-white/75">{label}</dt>
                  <dd><kbd className="rounded-lg border border-white/15 bg-white/10 px-2 py-1 font-mono text-xs font-bold">{k}</kbd></dd>
                </div>
              ))}
              <p className="pt-2 text-xs text-white/50">{d.keyHold}</p>
            </dl>
          </div>
        </div>
      )}
    </div>,
    document.body,
  )
}

function RailButton({ label, children, count, onClick, active = false, pop = false }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} aria-pressed={active} className="group flex min-w-12 flex-col items-center gap-1 text-[11px] font-bold text-white drop-shadow focus:outline-none">
      <span className={`grid h-12 w-12 place-items-center rounded-full backdrop-blur-md transition group-hover:bg-white/25 group-focus-visible:ring-2 group-focus-visible:ring-heat ${active ? 'bg-white/20 text-heat' : 'bg-white/10 text-white md:bg-white/10'} ${pop ? 'dx-pop' : ''}`}>
        {children}
      </span>
      <span className="max-w-[4.5rem] truncate">{count}</span>
    </button>
  )
}
