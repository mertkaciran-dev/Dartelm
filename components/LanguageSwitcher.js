'use client'
import { useState, useRef, useEffect } from 'react'
import { LANGS } from '@/lib/i18n'
import { useLang } from './LanguageProvider'

export default function LanguageSwitcher() {
  const { lang, setLang } = useLang()
  const { t: dict } = useLang()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const current = LANGS.find((l) => l.code === lang) || LANGS[0]

  useEffect(() => {
    function onClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    window.addEventListener('mousedown', onClick)
    return () => window.removeEventListener('mousedown', onClick)
  }, [])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-line bg-white/90 px-2.5 py-1.5 text-xs font-bold text-ink shadow-sm transition-colors hover:border-ink/40"
        aria-label={dict.ui.navigation.language}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5 text-steel">
          <circle cx="12" cy="12" r="10" />
          <path d="M2 12h20" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
        <span className="font-mono">{current.short}</span>
      </button>

      {open && (
        <div className="absolute right-0 top-10 z-50 w-36 overflow-hidden rounded-2xl border border-line bg-white p-1.5 shadow-elevated">
          {LANGS.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => { setLang(l.code); setOpen(false) }}
              className={`flex min-h-11 w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${
                l.code === lang ? 'bg-ink text-white' : 'text-ink hover:bg-paper'
              }`}
            >
              <span>{l.label}</span>
              <span className={`font-mono text-[10px] ${l.code === lang ? 'text-heat' : 'text-steel'}`}>{l.short}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
