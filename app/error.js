'use client'
import { useEffect } from 'react'
import Link from 'next/link'
import { useLang } from '@/components/LanguageProvider'

export default function ErrorPage({ error, reset }) {
  const { t: dict } = useLang()
  const t = dict.platform.errors

  useEffect(() => {
    console.error('Application route error:', error)
  }, [error])

  return (
    <section className="mx-auto grid min-h-[50vh] max-w-xl content-center justify-items-center text-center">
      <h1 className="text-3xl font-extrabold text-ink">{t.errorTitle}</h1>
      <p role="alert" className="mt-2 text-sm text-steel">{t.errorBody}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className="btn min-h-11 rounded-full px-5">{t.retry}</button>
        <Link href="/" className="btn-ghost inline-flex min-h-11 items-center rounded-full px-5">{t.home}</Link>
      </div>
    </section>
  )
}
