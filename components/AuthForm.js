'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useLang } from './LanguageProvider'
import { CheckIcon, DartelmLogo } from './Icons'
import { PixelCloudsBackdrop } from './SkyClouds'

function verificationErrorMessage(error, t) {
  const code = String(error?.code || '').toLowerCase()
  const message = String(error?.message || '').toLowerCase()

  if (error?.status === 429 || code.includes('rate') || code.includes('too_many')) {
    return t.errors.tooManyAttempts
  }
  if (code === 'otp_expired') return t.errors.expiredCode
  if (code === 'invalid_otp' || code === 'invalid_grant') return t.errors.wrongCode
  if (message.includes('expired') || message.includes('invalid')) return t.errors.invalidOrExpired
  return t.errors.verifyFailed
}

function getSafeReturnPath() {
  const requested = new URLSearchParams(window.location.search).get('next')
  if (!requested || !requested.startsWith('/') || requested.startsWith('//')) return '/dashboard'
  const destination = new URL(requested, window.location.origin)
  if (destination.origin !== window.location.origin) return '/dashboard'
  return `${destination.pathname}${destination.search}${destination.hash}`
}

export default function AuthForm({ mode }) {
  const signup = mode === 'signup'
  const router = useRouter()
  const { t: dict } = useLang()
  const t = dict.auth
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const [show, setShow] = useState(false)
  const [stage, setStage] = useState('form')
  const [verificationEmail, setVerificationEmail] = useState('')
  const [returnPath, setReturnPath] = useState(null)
  const [token, setToken] = useState('')
  const [resendCountdown, setResendCountdown] = useState(0)

  useEffect(() => {
    if (resendCountdown <= 0) return undefined
    const timer = window.setTimeout(() => {
      setResendCountdown((seconds) => Math.max(0, seconds - 1))
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [resendCountdown])

  async function submit(e) {
    e.preventDefault()
    setError('')
    setInfo('')
    const f = new FormData(e.target)
    const email = String(f.get('email') || '').trim()
    const password = String(f.get('password') || '')
    const username = String(f.get('username') || '').toLowerCase().trim()
    const destination = getSafeReturnPath()
    setReturnPath(destination)

    if (signup) {
      if (!/^[a-z0-9_]{3,24}$/.test(username)) {
        setError(t.usernameInvalid)
        return
      }
    }

    setBusy(true)
    try {
      const supabase = createClient()
      if (signup) {
        const { data, error: signupError } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { username } },
        })
        if (signupError) {
          const message = String(signupError.message || '').toLowerCase()
          setError(
            signupError.code === '23505' ||
            message.includes('profiles_username') ||
            message.includes('duplicate key')
              ? t.usernameTaken
              : t.errors.signupFailed,
          )
        } else if (data.session) {
          router.replace(destination)
          router.refresh()
        } else if (data.user) {
          setVerificationEmail(email)
          setStage('verify')
          setInfo(t.verification.sent)
          setResendCountdown(60)
        } else {
          setError(t.errors.signupFailed)
        }
      } else {
        const { error: loginError } = await supabase.auth.signInWithPassword({ email, password })
        if (loginError) {
          const code = String(loginError.code || '').toLowerCase()
          const message = String(loginError.message || '').toLowerCase()
          if (code === 'email_not_confirmed' || message.includes('email not confirmed')) {
            setVerificationEmail(email)
            setToken('')
            setStage('verify')
            setInfo(t.verification.loginUnconfirmed)
          } else {
            setError(t.errors.loginFailed)
          }
        } else {
          router.replace(destination)
          router.refresh()
        }
      }
    } catch (requestError) {
      console.error('Auth form request failed:', requestError)
      setError(signup ? t.errors.signupFailed : t.errors.loginFailed)
    } finally {
      setBusy(false)
    }
  }

  async function verifyEmail(e) {
    e.preventDefault()
    setError('')
    setInfo('')
    setBusy(true)
    try {
      const supabase = createClient()
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: verificationEmail,
        token,
        type: 'signup',
      })
      if (verifyError) {
        setError(verificationErrorMessage(verifyError, t))
        return
      }
      router.replace(returnPath || getSafeReturnPath())
      router.refresh()
    } catch (requestError) {
      console.error('Email verification request failed:', requestError)
      setError(t.errors.verifyFailed)
    } finally {
      setBusy(false)
    }
  }

  async function resendCode() {
    if (busy || resendCountdown > 0) return
    setError('')
    setInfo('')
    setBusy(true)
    try {
      const supabase = createClient()
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email: verificationEmail,
      })
      if (resendError) {
        const code = String(resendError.code || '').toLowerCase()
        const message = String(resendError.message || '').toLowerCase()
        if (resendError.status === 429 || code.includes('rate') || message.includes('too many')) {
          setError(t.errors.tooManyAttempts)
          setResendCountdown(60)
        } else {
          setError(t.errors.resendFailed)
        }
      } else {
        setInfo(t.verification.sent)
        setResendCountdown(60)
      }
    } catch (requestError) {
      console.error('Verification code resend failed:', requestError)
      setError(t.errors.resendFailed)
    } finally {
      setBusy(false)
    }
  }

  function returnToForm() {
    setStage('form')
    setError('')
    setInfo('')
    setToken('')
    setResendCountdown(0)
  }

  const panelTitle = signup ? t.signupTitle : t.loginTitle

  return (
    <div className="mx-auto grid max-w-4xl overflow-hidden rounded-3xl border border-line bg-white shadow-elevated md:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-b from-[#66ACF6] via-[#89C3FA] to-[#0F172A] p-10 text-white md:flex">
        <PixelCloudsBackdrop />
        <div className="relative z-10">
          <div className="flex items-center gap-2.5 text-xl font-extrabold text-ink">
            <DartelmLogo className="h-8 w-8" />
            <span>DARTELM</span>
          </div>
          <h2 className="mt-10 text-4xl font-extrabold leading-tight text-ink">
            {t.marketing.title}
          </h2>
          <ul className="mt-8 space-y-3 rounded-2xl bg-ink/80 p-5 text-sm text-white/90 backdrop-blur-md">
            {t.marketing.bullets.map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <CheckIcon className="h-4 w-4 shrink-0 text-heat" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative z-10 text-xs text-white/70">{t.marketing.tagline}</p>
      </div>

      <div className="p-6 sm:p-10">
        {stage === 'verify' ? (
          <>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">{t.verification.title}</h1>
            <p className="mt-2 break-all text-sm text-steel">
              {t.verification.description.replace('{email}', verificationEmail)}
            </p>

            <form onSubmit={verifyEmail} className="mt-6 space-y-4">
              <label htmlFor="verification-code" className="block text-sm font-semibold text-ink">
                {t.verification.codeLabel}
              </label>
              <input
                id="verification-code"
                name="token"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                value={token}
                onChange={(event) => setToken(event.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder={t.verification.codePlaceholder}
                aria-describedby="verification-code-help"
                className="input text-center font-mono text-2xl tracking-[0.5em]"
                required
              />
              <p id="verification-code-help" className="sr-only">
                {t.verification.description.replace('{email}', verificationEmail)}
              </p>
              {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
              {info && <p role="status" aria-live="polite" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">{info}</p>}
              <button disabled={busy || token.length !== 6} className="btn min-h-11 w-full rounded-full py-2.5 disabled:cursor-not-allowed disabled:opacity-60">
                {busy ? t.verification.verifying : t.verification.submit}
              </button>
            </form>

            <button
              type="button"
              onClick={resendCode}
              disabled={busy || resendCountdown > 0}
              className="mt-3 min-h-11 w-full rounded-full px-3 text-sm font-semibold text-ink underline underline-offset-4 disabled:cursor-not-allowed disabled:text-steel"
            >
              {busy
                ? t.verification.sending
                : resendCountdown > 0
                  ? t.verification.resendWait.replace('{seconds}', String(resendCountdown))
                  : t.verification.resend}
            </button>
            <button
              type="button"
              onClick={returnToForm}
              className="mt-2 min-h-11 w-full rounded-full px-3 text-sm font-medium text-steel hover:text-ink"
            >
              {t.verification.back}
            </button>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">{panelTitle}</h1>
            <p className="mt-1 text-sm text-steel">
              {signup ? t.signupSubtitle : t.loginSubtitle}
            </p>

            <form onSubmit={submit} className="mt-6 space-y-3.5">
              {signup && (
                <input
                  name="username"
                  required
                  autoComplete="username"
                  placeholder={t.usernamePlaceholder}
                  className="input"
                />
              )}
              <input
                name="email"
                type="email"
                inputMode="email"
                required
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={t.emailPlaceholder}
                className="input"
              />
              <div className="relative">
                <input
                  name="password"
                  type={show ? 'text' : 'password'}
                  minLength={6}
                  required
                  autoComplete={signup ? 'new-password' : 'current-password'}
                  placeholder={t.passwordPlaceholder}
                  className="input pr-20"
                />
                <button
                  type="button"
                  onClick={() => setShow(!show)}
                  aria-label={show ? t.hidePassword : t.showPassword}
                  className="absolute right-2 top-1/2 inline-flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-full px-2 text-xs font-semibold text-steel hover:text-ink"
                >
                  {show ? t.hidePassword : t.showPassword}
                </button>
              </div>
              {!signup && (
                <Link href="/forgot-password" className="block min-h-11 py-3 text-right text-xs font-medium text-steel hover:text-ink hover:underline">
                  {t.forgotPassword}
                </Link>
              )}
              {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
              {info && <p role="status" aria-live="polite" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">{info}</p>}
              <button disabled={busy} className="btn min-h-11 w-full rounded-full py-2.5">
                {busy ? t.busy : signup ? t.signupButton : t.loginButton}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-steel">
              {signup ? (
                <>{t.haveAccount} <Link href="/login" className="font-semibold text-ink underline">{t.loginLink}</Link></>
              ) : (
                <>{t.noAccount} <Link href="/signup" className="font-semibold text-ink underline">{t.signupLink}</Link></>
              )}
            </p>
          </>
        )}
      </div>
    </div>
  )
}
