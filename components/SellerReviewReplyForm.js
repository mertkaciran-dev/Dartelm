'use client'
import { useState } from 'react'
import { respondToProductReview } from '@/app/actions5'
import { useLang } from './LanguageProvider'

export default function SellerReviewReplyForm({ reviewId, productId, response }) {
  const { t: dict } = useLang()
  const t = dict.market.reviews
  const [value, setValue] = useState(response || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = await respondToProductReview(reviewId, productId, value)
      if (result?.error) setError(t.failed)
      else setMessage(t.replySaved)
    } catch (replyError) {
      console.error('Seller review reply failed:', replyError)
      setError(t.failed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mt-3 space-y-2 border-t border-line pt-3">
      <label className="block text-xs font-bold text-ink">
        {t.sellerReply}
        <textarea value={value} onChange={(event) => setValue(event.target.value)} required minLength={3} maxLength={3000} rows={3} className="input mt-1.5 text-sm" />
      </label>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      {message && <p role="status" aria-live="polite" className="text-xs text-emerald-700">{message}</p>}
      <button disabled={busy} className="min-h-11 rounded-full bg-paper px-4 text-xs font-bold text-ink disabled:opacity-60">
        {busy ? t.submitting : t.reply}
      </button>
    </form>
  )
}
