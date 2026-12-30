'use client'
import { useEffect, useState } from 'react'
import { useLang } from './LanguageProvider'
import { formatDate } from '@/lib/format'

const MODES = {
  date: { year: 'numeric', month: 'short', day: 'numeric' },
  datetime: { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' },
  time: { hour: '2-digit', minute: '2-digit' },
  short: { month: 'short', day: 'numeric' },
}

// Renders a date in the visitor's language and their own time zone.
// The server and the first client render use UTC so hydration matches;
// after mount the visitor's time zone is applied.
export default function LocalTime({ value, mode = 'date', className }) {
  const { lang } = useLang()
  const [timeZone, setTimeZone] = useState('UTC')
  useEffect(() => {
    try {
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
      if (zone) setTimeZone(zone)
    } catch {}
  }, [])
  if (!value) return null
  const iso = value instanceof Date ? value.toISOString() : String(value)
  return (
    <time dateTime={iso} className={className} suppressHydrationWarning>
      {formatDate(value, lang, MODES[mode] || MODES.date, timeZone)}
    </time>
  )
}
