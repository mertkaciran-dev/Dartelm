'use client'
import { useMemo, useRef, useState } from 'react'
import { createClient } from './supabase/client'
import { useLang } from '@/components/LanguageProvider'
import { removeMediaUploads, uploadMediaFiles } from './media-client'

export function useMediaForm(images) {
  const { t: dict } = useLang()
  const t = dict.media
  const supabase = useMemo(() => createClient(), [])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [errorCode, setErrorCode] = useState('')
  const pendingRef = useRef(false)

  async function submit(event, action) {
    event.preventDefault()
    if (pendingRef.current) return
    pendingRef.current = true
    setPending(true)
    setError('')
    setErrorCode('')
    const formData = new FormData(event.currentTarget)
    let uploaded = []
    try {
      uploaded = await uploadMediaFiles(images, supabase)
      formData.set('media_payload', JSON.stringify(uploaded))
      const result = await action(formData)
      if (result?.error) {
        await removeMediaUploads(supabase, uploaded)
        const mediaError = result.error === 'media_attach_failed' || result.error === 'invalid_media_payload'
        const ideaErrorKey = {
          idea_title_short: 'title',
          idea_description_short: 'description',
          idea_save_failed: 'failed',
        }[result.error]
        const ideaError = ideaErrorKey ? dict.ideas?.create?.errors?.[ideaErrorKey] : null
        setErrorCode(result.error)
        const limitError = result.error === 'rate_limited' ? dict.limits?.rateLimited : null
        setError(mediaError ? t.attachError : limitError || ideaError || result.error)
      }
    } catch (cause) {
      console.error('Could not submit media form:', cause)
      await removeMediaUploads(supabase, uploaded)
      setError(t.uploadError)
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }

  return { pending, error, errorCode, submit, supabase }
}
