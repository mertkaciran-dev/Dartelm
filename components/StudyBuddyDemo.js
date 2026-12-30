'use client'
import { useEffect, useState } from 'react'

// Auto-playing example of the four StudyBuddy modes for the home page. Example content only.
export default function StudyBuddyDemo({ t }) {
  const [tab, setTab] = useState(0)
  const [paused, setPaused] = useState(false)
  const [flipped, setFlipped] = useState(false)

  useEffect(() => {
    if (paused) return undefined
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce) return undefined
    const id = setInterval(() => setTab((i) => (i + 1) % 4), 5200)
    return () => clearInterval(id)
  }, [paused])

  useEffect(() => {
    if (tab !== 2) { setFlipped(false); return undefined }
    const id = setTimeout(() => setFlipped(true), 1900)
    return () => clearTimeout(id)
  }, [tab])

  return (
    <div
      className="relative rounded-[1.75rem] border border-white/10 bg-white/[0.04] p-3 shadow-2xl backdrop-blur-xl sm:p-4"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="flex items-center gap-1 overflow-x-auto rounded-2xl bg-black/30 p-1" role="tablist">
        {t.tabs.map((label, index) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={tab === index}
            onClick={() => { setTab(index); setPaused(true) }}
            className={`relative min-h-10 flex-1 whitespace-nowrap rounded-xl px-3 text-xs font-bold transition-colors sm:text-sm ${tab === index ? 'bg-heat text-ink' : 'text-white/65 hover:text-white'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-3 min-h-[17rem] rounded-2xl border border-white/10 bg-[#0B1220] p-4 sm:min-h-[16rem] sm:p-5">
        {tab === 0 && (
          <div key="ask" className="space-y-3">
            <div className="lp-fade-in ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-md bg-white/10 px-4 py-3 text-sm text-white">{t.askQ}</div>
            <div className="lp-fade-in flex gap-2.5" style={{ animationDelay: '0.5s' }}>
              <span className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-heat text-[11px] font-black text-ink">AI</span>
              <p className="rounded-2xl rounded-tl-md bg-heat/10 px-4 py-3 text-sm leading-relaxed text-white/90 ring-1 ring-heat/25">{t.askA}</p>
            </div>
          </div>
        )}
        {tab === 1 && (
          <div key="quiz" className="lp-fade-in">
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-heat">Quiz · 1/5</p>
            <p className="mt-2 text-base font-bold text-white">{t.quizQ}</p>
            <ul className="mt-4 space-y-2">
              {t.quizOpts.map((option, index) => (
                <li
                  key={option}
                  className={`lp-fade-in flex items-center justify-between rounded-xl border px-4 py-2.5 font-mono text-sm ${index === 1 ? 'border-emerald-400/60 bg-emerald-400/10 text-emerald-200' : 'border-white/10 bg-white/[0.03] text-white/70'}`}
                  style={{ animationDelay: `${0.2 + index * 0.15}s` }}
                >
                  {option}
                  {index === 1 && <span aria-hidden="true" className="text-emerald-300">✓</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
        {tab === 2 && (
          <div key="cards" className="lp-fade-in grid place-items-center pt-2">
            <div className="relative h-44 w-full max-w-sm [perspective:1000px]">
              <div className={`absolute inset-0 transition-transform duration-700 [transform-style:preserve-3d] ${flipped ? '[transform:rotateY(180deg)]' : ''}`}>
                <div className="absolute inset-0 grid place-items-center rounded-2xl border border-white/10 bg-gradient-to-br from-white/10 to-white/[0.02] p-5 text-center text-base font-bold text-white [backface-visibility:hidden]">
                  {t.cardFront}
                </div>
                <div className="absolute inset-0 grid place-items-center rounded-2xl border border-heat/40 bg-gradient-to-br from-heat/25 to-heat/5 p-5 text-center text-sm leading-relaxed text-white [backface-visibility:hidden] [transform:rotateY(180deg)]">
                  {t.cardBack}
                </div>
              </div>
            </div>
            <div className="mt-4 flex gap-1.5" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((dot) => <span key={dot} className={`h-1.5 rounded-full ${dot === 0 ? 'w-6 bg-heat' : 'w-1.5 bg-white/20'}`} />)}
            </div>
          </div>
        )}
        {tab === 3 && (
          <div key="plan" className="lp-fade-in">
            <p className="text-base font-bold text-white">{t.planTitle}</p>
            <ul className="mt-4 space-y-2.5">
              {t.plan.map((item, index) => (
                <li key={item} className="lp-fade-in flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white/85" style={{ animationDelay: `${0.2 + index * 0.2}s` }}>
                  <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border text-[11px] ${index === 0 ? 'border-heat bg-heat text-ink' : 'border-white/25 text-transparent'}`} aria-hidden="true">✓</span>
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="lp-bar h-full w-1/3 rounded-full bg-heat" /></div>
          </div>
        )}
      </div>
    </div>
  )
}
