// Shared by middleware (edge) and server components. No Node-only APIs here.
export const SUPPORTED_LANGS = ['tr', 'en', 'es', 'ru', 'de', 'zh']
export const LANG_COOKIE = 'dartelm_locale'
export const SITE_URL = 'https://dartelm.vercel.app'
export const HREFLANG = { tr: 'tr', en: 'en', es: 'es', ru: 'ru', de: 'de', zh: 'zh-Hans' }

// The home page URL has no path, and Next.js drops the query string when it
// renders <link rel="alternate"> for "/". So the home page sends its canonical
// and hreflang links as an HTTP Link header instead (supported by search engines).
export function homeLinkHeader(lang) {
  const url = (code) => `${SITE_URL}/?lang=${code}`
  const links = [`<${url(lang)}>; rel="canonical"`]
  for (const code of SUPPORTED_LANGS) links.push(`<${url(code)}>; rel="alternate"; hreflang="${HREFLANG[code]}"`)
  links.push(`<${SITE_URL}/>; rel="alternate"; hreflang="x-default"`)
  return links.join(', ')
}

export function isSupportedLang(value) {
  return SUPPORTED_LANGS.includes(value)
}

// First visit default: Turkish browsers get tr, everyone else en.
export function langFromAcceptLanguage(header) {
  if (!header) return 'en'
  let best = null
  let bestQ = -1
  for (const part of String(header).split(',')) {
    const [tag, ...params] = part.trim().split(';')
    if (!tag || tag === '*') continue
    let q = 1
    for (const param of params) {
      const [key, val] = param.trim().split('=')
      if (key === 'q') q = Number.parseFloat(val)
    }
    if (Number.isNaN(q)) q = 0
    if (q > bestQ) {
      bestQ = q
      best = tag.toLowerCase()
    }
  }
  return best && best.split('-')[0] === 'tr' ? 'tr' : 'en'
}
