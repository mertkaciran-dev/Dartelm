import { getServerDict, getServerLang } from '@/lib/i18n-server'

const OG_LOCALES = {
  tr: 'tr_TR',
  en: 'en_US',
  es: 'es_ES',
  ru: 'ru_RU',
  de: 'de_DE',
  zh: 'zh_CN',
}

import { SITE_URL, HREFLANG } from '@/lib/lang-detect'

export { SITE_URL }

export function withLang(path, lang) {
  if (!path) return path
  const [base, hash] = String(path).split('#')
  const sep = base.includes('?') ? '&' : '?'
  return `${base}${sep}lang=${lang}${hash ? `#${hash}` : ''}`
}

function isIndexable(robots) {
  if (!robots) return true
  return robots.index !== false
}

// hreflang alternates: every language version of a public page, plus x-default.
export function buildAlternates(path, lang, robots) {
  if (!path) return undefined
  if (!isIndexable(robots)) return { canonical: path }
  // "/" gets its canonical and hreflang from the Link header set in middleware.
  // null also clears the root layout's own canonical for this page.
  if (path === '/') return null
  const languages = {}
  for (const code of Object.keys(OG_LOCALES)) languages[HREFLANG[code]] = withLang(path, code)
  languages['x-default'] = path
  return { canonical: withLang(path, lang), languages }
}

export function ogAlternateLocales(lang) {
  return Object.entries(OG_LOCALES).filter(([code]) => code !== lang).map(([, locale]) => locale)
}

export function getPageMetadata(key, options = {}) {
  const page = getServerDict().seo[key] || (options.title && options.description ? {} : null)
  if (!page) throw new Error(`Missing SEO metadata translation: ${key}`)

  const lang = getServerLang()
  const title = options.title || page.title
  const description = options.description || page.description
  const canonical = options.path
  const alternates = buildAlternates(canonical, lang, options.robots)
  const indexable = isIndexable(options.robots)

  return {
    title: options.absoluteTitle ? { absolute: title } : title,
    description,
    ...(alternates !== undefined ? { alternates } : {}),
    ...(options.robots ? { robots: options.robots } : {}),
    openGraph: {
      type: options.type || 'website',
      title,
      description,
      siteName: 'DARTELM',
      locale: OG_LOCALES[lang],
      alternateLocale: ogAlternateLocales(lang),
      ...(canonical ? { url: indexable ? withLang(canonical, lang) : canonical } : {}),
      images: options.image ? [{ url: options.image, alt: title }] : [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'DARTELM' }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [options.image || '/opengraph-image'],
    },
  }
}
