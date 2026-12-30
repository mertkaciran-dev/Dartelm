'use client'
import { badgeLabel } from '@/lib/badge-labels'
import { useLang } from './LanguageProvider'

export default function VerifiedBadgeIcon({ badge, lang, className = 'h-4 w-4' }) {
  const ctx = useLang()
  if (badge !== 'official' && badge !== 'verified') return null
  const official = badge === 'official'
  const label = badgeLabel(badge, lang || ctx.lang || 'en')
  return (
    <svg
      viewBox="0 0 24 24"
      role="img"
      aria-label={label}
      className={`inline-block shrink-0 align-[-0.15em] ${className}`}
    >
      <title>{label}</title>
      <g fill={official ? '#E3A72F' : '#0F172A'}>
        <rect x="4.2" y="4.2" width="15.6" height="15.6" rx="1.5" />
        <rect x="4.2" y="4.2" width="15.6" height="15.6" rx="1.5" transform="rotate(45 12 12)" />
      </g>
      <path
        d="M8.4 12.3l2.4 2.4 4.9-5.1"
        fill="none"
        stroke={official ? '#0F172A' : '#E3A72F'}
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

