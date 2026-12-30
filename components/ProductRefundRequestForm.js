'use client'
import { useState } from 'react'
import { requestProductRefund } from '@/app/actions5'
import { useLang } from './LanguageProvider'

export default function ProductRefundRequestForm({ orderId }) {
  const { t: dict } = useLang()
  const t = dict.market.refunds
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = await requestProductRefund(orderId, reason)
      if (result?.error === 'refund_exists') setError(t.duplicate)
      else if (result?.error) setError(t.failed)
      else {
        setReason('')
        setSubmitted(true)
        setMessage(t.submitted)
      }
    } catch (refundError) {
      console.error('Refund request form failed:', refundError)
      setError(t.failed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2 rounded-xl border border-line p-4">
      <label className="block text-sm font-semibold text-ink">
        {t.reason}
        <textarea value={reason} onChange={(event) => setReason(event.target.value)} required minLength={10} maxLength={2000} rows={3} className="input mt-1.5" />
      </label>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      {message && <p role="status" aria-live="polite" className="text-xs text-emerald-700">{message}</p>}
      <button disabled={busy || submitted} className="min-h-11 rounded-full border border-line px-4 text-xs font-bold text-ink disabled:opacity-60">
        {busy ? t.submitting : t.submit}
      </button>
    </form>
  )
}
