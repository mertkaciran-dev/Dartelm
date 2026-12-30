'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { setFollow } from '@/app/actions-social'
import { useLang } from './LanguageProvider'

export default function FollowButton({ targetId, initialFollowing }) {
  const router = useRouter()
  const { t: dict } = useLang()
  const t = dict.platform.social
  const [following, setFollowingState] = useState(initialFollowing)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function toggle() {
    if (busy) return
    const previous = following
    const next = !previous
    setFollowingState(next)
    setBusy(true)
    setError('')
    try {
      const result = await setFollow(targetId, next)
      if (result?.error) {
        setFollowingState(previous)
        setError(t.followError)
        return
      }
      router.refresh()
    } catch (followError) {
      console.error('Follow button action failed:', followError)
      setFollowingState(previous)
      setError(t.followError)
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
        aria-label={following ? t.following : t.followButtonLabel}
        aria-pressed={following}
        className={`btn min-h-11 rounded-full ${following ? 'bg-paper text-ink' : ''} disabled:opacity-60`}
      >
        {following ? t.following : t.follow}
      </button>
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  )
}
