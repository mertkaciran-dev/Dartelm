import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'
import { LANG_COOKIE, homeLinkHeader, isSupportedLang, langFromAcceptLanguage } from './lib/lang-detect'

const ONE_YEAR = 60 * 60 * 24 * 365

function resolveLang(request) {
  // 1) The visitor's own choice (cookie) always wins.
  const saved = request.cookies.get(LANG_COOKIE)?.value
  if (isSupportedLang(saved)) return { lang: saved, persist: false }
  // 2) A language-specific link (used by hreflang alternates), e.g. /market?lang=de
  const fromQuery = request.nextUrl.searchParams.get('lang')
  if (isSupportedLang(fromQuery)) return { lang: fromQuery, persist: true }
  // 3) First visit: English (global default).
  return { lang: 'en', persist: true }
}

export async function middleware(request) {
  const { lang, persist } = resolveLang(request)
  if (persist) request.cookies.set(LANG_COOKIE, lang)

  let response = NextResponse.next({ request })
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
      }
    }
  })
  await supabase.auth.getUser()
  if (persist) {
    response.cookies.set(LANG_COOKIE, lang, { path: '/', maxAge: ONE_YEAR, sameSite: 'lax' })
  }
  if (request.nextUrl.pathname === '/') {
    response.headers.set('Link', homeLinkHeader(lang))
  }
  return response
}
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] }
