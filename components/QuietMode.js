'use client'
import { useEffect, useState } from 'react'

// Quiet mode hides like counts (elements with the class "count-metric").
// It is a per-device preference kept in localStorage, so it needs no account data.
const KEY = 'dartelm_hide_counts'

function apply(on) {
  if (typeof document === 'undefined') return
  if (on) document.documentElement.setAttribute('data-hide-counts', '')
  else document.documentElement.removeAttribute('data-hide-counts')
}

function read() {
  try { return localStorage.getItem(KEY) === '1' } catch { return false }
}

export function QuietModeSync() {
  useEffect(() => {
    apply(read())
    const onStorage = (event) => { if (event.key === KEY) apply(event.newValue === '1') }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  return null
}

export function QuietModeToggle({ label }) {
  const [on, setOn] = useState(false)
  useEffect(() => { setOn(read()) }, [])
  function change(event) {
    const next = event.target.checked
    setOn(next)
    try { localStorage.setItem(KEY, next ? '1' : '0') } catch {}
    apply(next)
  }
  return (
    <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold text-ink">
      <input type="checkbox" checked={on} onChange={change} className="h-5 w-5 accent-[#E3A72F]" />
      <span>{label}</span>
    </label>
  )
}
