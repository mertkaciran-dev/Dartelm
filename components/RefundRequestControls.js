'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { decideProductRefund } from '@/app/actions5'
import { useLang } from './LanguageProvider'

export default function RefundRequestControls({ requestId }) {
  const { t: dict } = useLang()
  const t = dict.market.seller
  const router = useRouter()
  const [response, setResponse] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function decide(event, decision) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = await decideProductRefund(requestId, decision, response)
      if (result?.error) {
        setError(t.refundFailed)
      } else {
        setMessage(decision === 'accepted' ? t.refundAccepted : t.refundDeclined)
        router.refresh()
      }
    } catch (decisionError) {
      console.error('Refund decision control failed:', decisionError)
      setError(t.refundFailed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(event) => decide(event, 'accepted')} className="mt-3 space-y-2 border-t border-line pt-3">
      <p className="text-xs text-amber-800">{t.noRefundPayment}</p>
      <label className="block text-xs font-semibold text-ink">
        {t.response}
        <textarea value={response} onChange={(event) => setResponse(event.target.value)} maxLength={2000} rows={2} className="input mt-1.5" />
      </label>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      {message && <p role="status" aria-live="polite" className="text-xs text-emerald-700">{message}</p>}
      <div className="flex flex-wrap gap-2">
        <button disabled={busy} type="submit" className="min-h-11 rounded-full bg-ink px-4 text-xs font-bold text-white disabled:opacity-60">{t.accept}</button>
        <button disabled={busy} type="button" onClick={(event) => decide(event, 'declined')} className="min-h-11 rounded-full border border-line px-4 text-xs font-bold text-ink disabled:opacity-60">{t.decline}</button>
      </div>
    </form>
  )
}
