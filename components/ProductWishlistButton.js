'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toggleProductWishlist } from '@/app/actions5'
import { useLang } from './LanguageProvider'

export default function ProductWishlistButton({ productId, saved }) {
  const { t: dict } = useLang()
  const t = dict.market.wishlist
  const router = useRouter()
  const [isSaved, setIsSaved] = useState(saved)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function toggle() {
    setBusy(true)
    setError('')
    try {
      const result = await toggleProductWishlist(productId, !isSaved)
      if (result?.error) {
        setError(t.failed)
        return
      }
      setIsSaved(!isSaved)
      router.refresh()
    } catch (actionError) {
      console.error('Wishlist action failed:', actionError)
      setError(t.failed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        aria-pressed={isSaved}
        className="min-h-11 w-full rounded-full border border-line px-4 text-sm font-semibold text-ink hover:bg-paper disabled:opacity-60"
      >
        {isSaved ? t.remove : t.add}
      </button>
      {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
    </div>
  )
}
