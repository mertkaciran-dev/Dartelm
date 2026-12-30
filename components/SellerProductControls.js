'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { setProductStatus } from '@/app/actions5'
import { useLang } from './LanguageProvider'

export default function SellerProductControls({ productId, status }) {
  const { t: dict } = useLang()
  const t = dict.market.seller
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const nextStatus = status === 'published' ? 'paused' : 'published'
  const nextLabel = status === 'published' ? t.pause : t.publish

  async function updateStatus(next) {
    setBusy(true)
    setError('')
    try {
      const result = await setProductStatus(productId, next)
      if (result?.error) setError(t.statusFailed)
      else router.refresh()
    } catch (statusError) {
      console.error('Product status control failed:', statusError)
      setError(t.statusFailed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy} onClick={() => updateStatus(nextStatus)} className="min-h-11 rounded-full border border-line px-4 text-xs font-semibold text-ink disabled:opacity-60">
        {nextLabel}
      </button>
      {status !== 'archived' && (
        <button type="button" disabled={busy} onClick={() => updateStatus('archived')} className="min-h-11 rounded-full px-3 text-xs font-semibold text-steel hover:bg-paper disabled:opacity-60">
          {t.archive}
        </button>
      )}
      {error && <p role="alert" className="basis-full text-xs text-red-700">{error}</p>}
    </div>
  )
}
