'use client'
import { useState } from 'react'
import { applyToProject } from '@/app/actions-projects'
import { useLang } from './LanguageProvider'

export default function ProjectApplicationForm({ projectId, roles }) {
  const { t: dict } = useLang()
  const t = dict.projects.detail
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const formData = new FormData(form)
    setBusy(true)
    setMessage('')
    setError('')
    try {
      const result = await applyToProject(projectId, formData)
      if (result?.error === 'already_applied') setError(t.applicationAlready)
      else if (result?.error === 'invalid_application') setError(t.applicationInvalid)
      else if (result?.error) setError(t.applicationFailed)
      else {
        setMessage(t.applicationSent)
        setSubmitted(true)
        form.reset()
      }
    } catch (submitError) {
      console.error('Project application form failed:', submitError)
      setError(t.applicationFailed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-line p-4">
      <label className="block text-sm font-semibold text-ink">
        {t.desiredRole}
        <select name="desired_role" required defaultValue={roles[0]} className="input mt-1.5 min-h-11">
          {roles.map((role) => <option key={role} value={role}>{dict.projects.roles[role]}</option>)}
        </select>
      </label>
      <label className="block text-sm font-semibold text-ink">
        {t.applicationMessage}
        <textarea name="message" required minLength={10} maxLength={2000} rows={4} className="input mt-1.5" placeholder={t.applicationPlaceholder} />
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {message && <p role="status" aria-live="polite" className="text-sm text-emerald-700">{message}</p>}
      <button disabled={busy || submitted} className="btn min-h-11 rounded-full px-5 disabled:opacity-60">
        {busy ? t.submittingApplication : t.submitApplication}
      </button>
    </form>
  )
}
