'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createCommunityInvite, joinCommunity, leaveCommunity } from '@/app/actions-communities'
import { useLang } from './LanguageProvider'

export default function CommunityActions({
  communityId,
  slug,
  visibility,
  membership,
  inviteToken,
  canModerate,
  t,
}) {
  const router = useRouter()
  const { t: dict } = useLang()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [inviteUrl, setInviteUrl] = useState('')

  async function handleJoin() {
    setBusy(true)
    setError('')
    setInfo('')
    try {
      const result = await joinCommunity(communityId, slug, inviteToken || null)
      if (result?.error || !result?.status) {
        setError(result?.error === 'rate_limited' ? dict.limits.rateLimited : t.joinFailed)
      } else if (result.status === 'invite_required') {
        setError(t.inviteRequired)
      } else if (result.status === 'invalid_invite') {
        setError(t.joinFailed)
      } else if (result.status === 'banned') {
        setError(t.banned)
      } else {
        router.refresh()
      }
    } catch (joinError) {
      console.error('Community join request failed:', joinError)
      setError(t.joinFailed)
    } finally {
      setBusy(false)
    }
  }

  async function handleLeave() {
    setBusy(true)
    setError('')
    setInfo('')
    try {
      const result = await leaveCommunity(communityId, slug)
      if (result?.error) {
        setError(t.leaveFailed)
      } else {
        router.refresh()
      }
    } catch (leaveError) {
      console.error('Community leave request failed:', leaveError)
      setError(t.leaveFailed)
    } finally {
      setBusy(false)
    }
  }

  async function handleCreateInvite() {
    setBusy(true)
    setError('')
    setInfo('')
    try {
      const result = await createCommunityInvite(communityId)
      if (result?.error || !result?.token) {
        setError(t.moderationFailed)
        return
      }
      const url = `${window.location.origin}/t/${slug}?invite=${encodeURIComponent(result.token)}`
      setInviteUrl(url)
      setInfo(t.inviteCreated)
    } catch (inviteError) {
      console.error('Community invite request failed:', inviteError)
      setError(t.moderationFailed)
    } finally {
      setBusy(false)
    }
  }

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setInfo(t.inviteCopied)
      setError('')
    } catch (copyError) {
      console.error('Could not copy community invite link:', copyError)
      setError(t.inviteCopyFailed)
    }
  }

  const active = membership?.status === 'active'
  const pending = membership?.status === 'pending'
  const banned = membership?.status === 'banned'
  const roleOwner = membership?.role === 'owner'

  return (
    <div className="space-y-2">
      {active ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex min-h-11 items-center rounded-full bg-white/80 px-4 text-sm font-semibold text-ink">
            {membership.role === 'owner' ? t.owner : membership.role === 'moderator' ? t.moderator : t.member}
          </span>
          {!roleOwner && (
            <button type="button" disabled={busy} onClick={handleLeave} className="min-h-11 rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink disabled:opacity-60">
              {t.leave}
            </button>
          )}
        </div>
      ) : pending ? (
        <p role="status" className="rounded-xl bg-white/80 px-4 py-3 text-sm text-ink">{t.pending}</p>
      ) : banned ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{t.banned}</p>
      ) : inviteToken || visibility !== 'private' ? (
        <button type="button" disabled={busy} onClick={handleJoin} className="btn min-h-11 rounded-full px-5 disabled:opacity-60">
          {inviteToken ? t.joinWithInvite : visibility === 'approval' ? t.requestJoin : t.join}
        </button>
      ) : (
        <p className="rounded-xl bg-white/80 px-4 py-3 text-sm text-ink">{t.inviteRequired}</p>
      )}

      {canModerate && (
        <button type="button" disabled={busy} onClick={handleCreateInvite} className="min-h-11 rounded-full border border-white/30 px-4 text-sm font-semibold text-white hover:bg-white/10 disabled:opacity-60">
          {t.inviteCreate}
        </button>
      )}
      {inviteUrl && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white/95 p-2">
          <label htmlFor="community-invite-url" className="sr-only">{t.inviteLink}</label>
          <input id="community-invite-url" readOnly value={inviteUrl} className="input min-w-0 flex-1 text-xs" />
          <button type="button" onClick={copyInvite} className="min-h-11 rounded-full bg-ink px-4 text-xs font-bold text-white">{t.inviteCopy}</button>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-red-100">{error}</p>}
      {info && <p role="status" aria-live="polite" className="text-sm text-white/90">{info}</p>}
    </div>
  )
}
