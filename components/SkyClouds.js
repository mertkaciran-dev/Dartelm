export function DartelmCloudMascot({ className = '' }) {
  return (
    <div className={`animate-float relative mx-auto mb-6 grid h-20 w-20 place-items-center ${className}`} aria-hidden="true">
      {/* Warm solar/forge aura */}
      <div className="absolute inset-0 rounded-full bg-heat/45 blur-xl" />
      <div className="absolute -inset-2 rounded-full border border-heat/30" />
      <svg viewBox="0 0 88 88" fill="none" className="relative h-20 w-20 drop-shadow-[0_12px_24px_rgba(227,167,47,0.4)]">
        <defs>
          <radialGradient id="sunCore" cx="40%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#FFF7D6" />
            <stop offset="45%" stopColor="#FBBF24" />
            <stop offset="100%" stopColor="#D97706" />
          </radialGradient>
        </defs>
        {/* Solar rays */}
        <g stroke="#FDE68A" strokeWidth="3.2" strokeLinecap="round">
          <line x1="44" y1="4" x2="44" y2="12" />
          <line x1="44" y1="76" x2="44" y2="84" />
          <line x1="4" y1="44" x2="12" y2="44" />
          <line x1="76" y1="44" x2="84" y2="44" />
          <line x1="15.7" y1="15.7" x2="21.4" y2="21.4" />
          <line x1="66.6" y1="66.6" x2="72.3" y2="72.3" />
          <line x1="72.3" y1="15.7" x2="66.6" y2="21.4" />
          <line x1="21.4" y1="66.6" x2="15.7" y2="72.3" />
        </g>
        {/* Radiant 3D Sun / Forge Sphere */}
        <circle cx="44" cy="44" r="24" fill="url(#sunCore)" />
        {/* Inner DARTELM flame / spark */}
        <path
          d="M44 29c3.5 5.2 9 8.8 9 15.2a9 9 0 1 1-18 0c0-3.2 1.4-6.2 3.8-8.8.4 2.2 1.8 3.6 3.2 4.2-.8-3.6.2-7.4 2-10.6z"
          fill="#0F172A"
          fillOpacity="0.88"
        />
        <circle cx="44" cy="48" r="2.8" fill="#FDE68A" />
      </svg>
    </div>
  )
}

export function PixelCloudsBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {/* Ambient solar/radial rings & warm studio light — no clouds */}
      <div className="absolute left-1/2 top-0 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/3 rounded-full bg-heat/20 blur-3xl" />
      <div className="absolute left-1/2 top-1/2 h-[640px] w-[640px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/25" />
      <div className="absolute left-1/2 top-1/2 h-[880px] w-[880px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/15" />
      <div className="absolute -bottom-24 left-10 h-56 w-56 rounded-full bg-white/20 blur-3xl" />
      <div className="absolute -bottom-20 right-10 h-64 w-64 rounded-full bg-heat/15 blur-3xl" />
    </div>
  )
}
