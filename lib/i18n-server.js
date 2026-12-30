import { cookies, headers } from 'next/headers'
import { DICT, getDict } from './i18n'
import { LANG_COOKIE, langFromAcceptLanguage } from './lang-detect'

export function getServerLang() {
  const val = cookies().get(LANG_COOKIE)?.value
  if (val && DICT[val]) return val
  // Middleware normally sets the cookie; this is only a safety net.
  return 'en'
}

export function getServerDict() {
  return getDict(getServerLang())
}
