'use client'
import { useEffect, useRef, useState } from 'react'
import { useLang } from './LanguageProvider'

const KEY = 'dartelm_break_minutes'
const OPTIONS = [0, 15, 30, 60]

// Optional reminder on the video feed: after the chosen number of minutes on the page it suggests a break.
// The choice is kept in this browser only.
export default function BreakReminder() {
  const { t } = useLang()
  const s = t.studio
  const [minutes, setMinutes] = useState(0)
  const [show, setShow] = useState(false)
  const timer = useRef(null)

  useEffect(() => {
    const saved = Number(window.localStorage.getItem(KEY) || 0)
    if (OPTIONS.includes(saved)) setMinutes(saved)
  }, [])

  useEffect(() => {
    window.clearTimeout(timer.current)
    if (!minutes) return undefined
    timer.current = window.setTimeout(() => setShow(true), minutes * 60 * 1000)
    return () => window.clearTimeout(timer.current)
  }, [minutes])

  function choose(value) {
    setMinutes(value)
    setShow(false)
    window.localStorage.setItem(KEY, String(value))
  }

  function keepWatching() {
    setShow(false)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setShow(true), minutes * 60 * 1000)
  }

  function takeBreak() {
    setShow(false)
    document.querySelectorAll('video').forEach((video) => video.pause())
    window.location.assign('/')
  }

  return (
    <>
      <label className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-semibold text-steel">
        <span>{s.breakSetting}</span>
        <select
          value={minutes}
          onChange={(event) => choose(Number(event.target.value))}
          className="rounded-full border border-line bg-white px-2 py-0.5 text-[11px] font-semibold text-ink"
        >
          {OPTIONS.map((value) => (
            <option key={value} value={value}>{value ? s.minutes.replace('{n}', value) : s.off}</option>
          ))}
        </select>
      </label>
      {show && (
        <div role="dialog" aria-modal="true" aria-labelledby="break-title" className="fixed inset-0 z-50 grid place-items-center bg-ink/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-elevated">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-heat/20 text-2xl" aria-hidden="true">☕</div>
            <h2 id="break-title" className="mt-4 text-xl font-extrabold text-ink">{s.breakTitle}</h2>
            <p className="mt-2 text-sm text-steel">{s.breakBody.replace('{min}', minutes)}</p>
            <div className="mt-5 grid gap-2">
              <button type="button" onClick={takeBreak} className="btn min-h-11 rounded-full">{s.breakStop}</button>
              <button type="button" onClick={keepWatching} className="btn-ghost min-h-11 rounded-full">{s.breakContinue}</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
