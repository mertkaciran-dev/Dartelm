'use client'
import { useState } from 'react'
import { submitProductReview } from '@/app/actions5'
import { useLang } from './LanguageProvider'

export default function ProductReviewForm({ productId }) {
  const { t: dict } = useLang()
  const t = dict.market.reviews
  const [rating, setRating] = useState('5')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = await submitProductReview(productId, { rating, title, body })
      if (result?.error === 'review_exists') {
        setError(t.alreadyReviewed)
      } else if (result?.error) {
        setError(result.error === 'review_not_eligible' ? t.notEligible : t.failed)
      } else {
        setMessage(t.thanks)
        setTitle('')
        setBody('')
      }
    } catch (reviewError) {
      console.error('Product review form failed:', reviewError)
      setError(t.failed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-line p-4">
      <label className="block text-sm font-semibold text-ink">
        {t.rating}
        <select value={rating} onChange={(event) => setRating(event.target.value)} className="input mt-1.5" required>
          {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
      </label>
      <label className="block text-sm font-semibold text-ink">
        {t.title}
        <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={100} className="input mt-1.5" />
      </label>
      <label className="block text-sm font-semibold text-ink">
        {t.body}
        <textarea value={body} onChange={(event) => setBody(event.target.value)} required minLength={3} maxLength={3000} rows={4} className="input mt-1.5" />
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {message && <p role="status" aria-live="polite" className="text-sm text-emerald-700">{message}</p>}
      <button disabled={busy} className="btn min-h-11 rounded-full px-5 disabled:opacity-60">
        {busy ? t.submitting : t.submit}
      </button>
    </form>
  )
}
