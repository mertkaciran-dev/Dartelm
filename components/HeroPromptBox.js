'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useLang } from './LanguageProvider'

export default function HeroPromptBox({ searchTabs = [] }) {
  const { t } = useLang()
  const [text, setText] = useState('')
  const [phIndex, setPhIndex] = useState(0)
  const router = useRouter()

  const hints = t.hero.promptHints

  useEffect(() => {
    const id = setInterval(() => {
      setPhIndex((i) => (i + 1) % hints.length)
    }, 3400)
    return () => clearInterval(id)
  }, [hints.length])

  function handleSubmit(e) {
    e.preventDefault()
    const q = text.trim()
    if (!q) {
      router.push('/ideas')
      return
    }
    router.push(`/search?q=${encodeURIComponent(q)}`)
  }

  return (
    <div className="mx-auto mt-8 w-full max-w-xl lg:mx-0">
      <form
        onSubmit={handleSubmit}
        className="group relative flex flex-col rounded-3xl border border-white/90 bg-white/95 p-4 shadow-[0_20px_50px_rgba(15,23,42,0.14)] backdrop-blur-md transition-all focus-within:ring-4 focus-within:ring-heat/45"
      >
        <textarea
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              handleSubmit(e)
            }
          }}
          inputMode="search"
          enterKeyHint="search"
          placeholder={hints[phIndex % hints.length]}
          className="w-full resize-none bg-transparent px-2 pt-1 text-sm text-ink placeholder:text-steel/75 focus:outline-none sm:text-base"
        />
        <div className="mt-2 flex items-center justify-between px-1">
          <span className="text-[11px] font-medium text-steel/80">
            {t.hero.promptSub} · <kbd className="font-mono">Enter</kbd>
          </span>
          <button
            type="submit"
            aria-label={t.hero.promptSub}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-white shadow-sm transition-all hover:scale-105 hover:bg-ink/90 active:scale-95"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
              <path d="M12 19V5" />
              <path d="m5 12 7-7 7 7" />
            </svg>
          </button>
        </div>
      </form>

      {searchTabs.length > 0 && (
        <nav aria-label={t.home.searchTabsLabel} className="mt-3 flex flex-wrap items-center justify-center gap-2 lg:justify-start">
          {searchTabs.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              className="min-h-11 rounded-full border border-white/80 bg-white/75 px-4 py-2.5 text-sm font-semibold text-ink shadow-sm backdrop-blur transition-colors hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  )
}
