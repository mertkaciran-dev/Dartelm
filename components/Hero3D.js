'use client'
import { useRef } from 'react'

export default function Hero3D({ labels }) {
  const ref = useRef(null)

  function move(e) {
    if (!ref.current) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    ref.current.style.setProperty('--tx', `${y * -16}deg`)
    ref.current.style.setProperty('--ty', `${x * 16}deg`)
  }

  function leave() {
    if (!ref.current) return
    ref.current.style.setProperty('--tx', '0deg')
    ref.current.style.setProperty('--ty', '0deg')
  }

  return (
    <div className="scene relative" onMouseMove={move} onMouseLeave={leave} aria-hidden="true">
      <div className="pointer-events-none absolute h-64 w-64 rounded-full bg-heat/25 blur-3xl" />
      <div ref={ref} className="tilt-wrap">
        <div className="stack">
          <div className="slab slab-ship" style={{ '--z': '150px', '--d': '0s' }}>
            <div className="max-w-[82%] rounded-xl bg-ink px-3 py-2 text-center text-xs leading-tight text-white shadow-lg sm:text-sm">
              <span className="mb-1 block font-mono text-[10px] text-heat">03</span>
              <span>{labels.publish}</span>
            </div>
          </div>
          <div className="slab slab-build" style={{ '--z': '75px', '--d': '-1.3s' }}>
            <div className="max-w-[82%] rounded-xl bg-ink/90 px-3 py-2 text-center text-xs leading-tight text-white shadow-lg sm:text-sm">
              <span className="mb-1 block font-mono text-[10px] text-heat">02</span>
              <span>{labels.build}</span>
            </div>
          </div>
          <div className="slab slab-discover" style={{ '--z': '0px', '--d': '-2.6s' }}>
            <div className="max-w-[82%] rounded-xl bg-white/10 px-3 py-2 text-center text-xs leading-tight text-white shadow-lg backdrop-blur sm:text-sm">
              <span className="mb-1 block font-mono text-[10px] text-heat">01</span>
              <span>{labels.discover}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
