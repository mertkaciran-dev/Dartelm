'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  moderateCommunityMember,
  removeCommunityPost,
  toggleCommunityPostPin,
} from '@/app/actions-communities'

function roleLabel(role, t) {
  if (role === 'owner') return t.owner
  if (role === 'moderator') return t.moderator
  return t.member
}

export function CommunityMemberList({
  communityId,
  slug,
  members,
  pendingMembers,
  canModerate,
  t,
}) {
  const router = useRouter()
  const [busyUser, setBusyUser] = useState('')
  const [error, setError] = useState('')

  async function runAction(userId, action) {
    if (action === 'remove' && !window.confirm(t.confirmRemoveMember)) return
    if (action === 'ban' && !window.confirm(t.confirmBanMember)) return
    setBusyUser(userId)
    setError('')
    try {
      const result = await moderateCommunityMember(communityId, userId, slug, action)
      if (result?.error) {
        setError(t.moderationFailed)
      } else {
        router.refresh()
      }
    } catch (moderationError) {
      console.error('Community member action failed:', moderationError)
      setError(t.moderationFailed)
    } finally {
      setBusyUser('')
    }
  }

  return (
    <section className="card p-5">
      <h2 className="text-lg font-extrabold text-ink">{t.members}</h2>
      {canModerate && pendingMembers.length > 0 && (
        <div className="mt-4 border-b border-line pb-4">
          <h3 className="text-sm font-bold text-ink">{t.pendingMembers}</h3>
          <ul className="mt-2 space-y-2">
            {pendingMembers.map((member) => (
              <li key={member.user_id} className="flex flex-wrap items-center gap-2 rounded-xl bg-paper/70 p-3">
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">
                  @{member.profiles?.username}
                </span>
                <button type="button" disabled={busyUser === member.user_id} onClick={() => runAction(member.user_id, 'approve')} className="min-h-11 rounded-full bg-ink px-3 text-xs font-bold text-white disabled:opacity-60">
                  {t.approve}
                </button>
                <button type="button" disabled={busyUser === member.user_id} onClick={() => runAction(member.user_id, 'reject')} className="min-h-11 rounded-full px-3 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">
                  {t.reject}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <ul className="mt-3 divide-y divide-line">
        {members.map((member) => (
          <li key={member.user_id} className="flex flex-wrap items-center gap-2 py-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-heat">
              {member.profiles?.username?.[0]?.toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-ink">@{member.profiles?.username}</span>
              <span className="block text-xs text-steel">{roleLabel(member.role, t)}</span>
            </span>
            {canModerate && member.role === 'member' && (
              <>
                <button type="button" disabled={busyUser === member.user_id} onClick={() => runAction(member.user_id, 'remove')} className="min-h-11 rounded-full px-3 text-xs font-semibold text-steel hover:bg-paper disabled:opacity-60">
                  {t.removeMember}
                </button>
                <button type="button" disabled={busyUser === member.user_id} onClick={() => runAction(member.user_id, 'ban')} className="min-h-11 rounded-full px-3 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">
                  {t.banMember}
                </button>
              </>
            )}
          </li>
        ))}
        {!members.length && <li className="py-4 text-sm text-steel">{t.emptyMembers}</li>}
      </ul>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    </section>
  )
}

export function CommunityPostActions({ communityId, postId, slug, isPinned, t }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function togglePin() {
    setBusy(true)
    setError('')
    try {
      const result = await toggleCommunityPostPin(communityId, postId, slug)
      if (result?.error) setError(t.moderationFailed)
      else router.refresh()
    } catch (moderationError) {
      console.error('Community post pin action failed:', moderationError)
      setError(t.moderationFailed)
    } finally {
      setBusy(false)
    }
  }

  async function removePost() {
    if (!window.confirm(t.confirmRemovePost)) return
    setBusy(true)
    setError('')
    try {
      const result = await removeCommunityPost(communityId, postId, slug)
      if (result?.error) setError(t.moderationFailed)
      else router.refresh()
    } catch (moderationError) {
      console.error('Community post removal action failed:', moderationError)
      setError(t.moderationFailed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1">
      <button type="button" disabled={busy} onClick={togglePin} className="min-h-11 rounded-full px-3 text-xs font-semibold text-steel hover:bg-paper disabled:opacity-60">
        {isPinned ? t.unpin : t.pin}
      </button>
      <button type="button" disabled={busy} onClick={removePost} className="min-h-11 rounded-full px-3 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">
        {t.removePost}
      </button>
      {error && <p role="alert" className="basis-full text-xs text-red-700">{error}</p>}
    </div>
  )
}
