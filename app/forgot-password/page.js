'use client'
import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useLang } from '@/components/LanguageProvider'
export default function Forgot() {
  const { t: dict } = useLang()
  const t = dict.password.forgot
  const [msg, setMsg] = useState(''), [err, setErr] = useState('')
  async function submit(e) {
    e.preventDefault(); setErr(''); setMsg('')
    const email = new FormData(e.target).get('email')
    const { error } = await createClient().auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/auth/callback?next=/reset-password` })
    if (error) setErr(t.failed); else setMsg(t.sent)
  }
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-2 text-2xl font-extrabold">{t.title}</h1>
      <p className="mb-5 text-sm text-steel">{t.subtitle}</p>
      <form onSubmit={submit} className="space-y-3">
        <input name="email" type="email" autoComplete="email" required placeholder={t.email} className="input" />
        {err && <p role="alert" className="text-sm text-red-700">{err}</p>}{msg && <p className="text-sm text-steel">{msg}</p>}
        <button className="btn w-full">{t.submit}</button>
      </form>
      <Link href="/login" className="mt-4 block text-sm text-steel underline">{t.back}</Link>
    </div>
  )
}
