'use client'
import { useState } from 'react'
import { CheckIcon, ShareIcon } from './Icons'
import { useLang } from './LanguageProvider'

export default function ShareButton({ path, label, className = 'btn-ghost' }) {
  const { t: dict } = useLang()
  const t = dict.ui.share
  const [copied, setCopied] = useState(false)

  async function copy() {
    const url = path ? `${window.location.origin}${path}` : window.location.href
    try {
      if (navigator.share && window.innerWidth < 768) {
        await navigator.share({ url })
        return
      }
    } catch {}
    await navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <button type="button" onClick={copy} className={className} aria-label={copied ? t.copied : t.copy}>
      {copied ? <CheckIcon className="h-4 w-4 text-emerald-600" /> : <ShareIcon className="h-4 w-4" />}
      <span>{copied ? t.copied : label || t.share}</span>
    </button>
  )
}
