'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useLang } from '@/components/LanguageProvider'
export default function Reset() {
  const { t: dict } = useLang()
  const t = dict.password.reset
  const router = useRouter(), [err, setErr] = useState('')
  async function submit(e) {
    e.preventDefault(); setErr('')
    const { error } = await createClient().auth.updateUser({ password: new FormData(e.target).get('password') })
    if (error) setErr(t.failed); else { router.push('/ideas'); router.refresh() }
  }
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-5 text-2xl font-extrabold">{t.title}</h1>
      <form onSubmit={submit} className="space-y-3">
        <input name="password" type="password" minLength={6} required autoComplete="new-password" placeholder={t.placeholder} className="input" />
        {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
        <button className="btn w-full">{t.submit}</button>
      </form>
    </div>
  )
}
