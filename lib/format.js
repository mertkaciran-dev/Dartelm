export const PCOLS = 'id,project_id,seller_id,title,description,category,price_cents,currency,license,status,product_type,demo_url,technology_tags,version_notes,created_at'

// Site language -> full locale used for numbers, currencies and dates.
export const LOCALES = { tr: 'tr-TR', en: 'en-US', es: 'es-ES', ru: 'ru-RU', de: 'de-DE', zh: 'zh-CN' }
export const SUPPORTED_CURRENCIES = ['USD', 'EUR', 'TRY']

export function toLocale(lang) {
  if (!lang) return 'tr-TR'
  if (LOCALES[lang]) return LOCALES[lang]
  return String(lang).includes('-') ? lang : (LOCALES[String(lang).slice(0, 2)] || 'en-US')
}

export function formatMoney(cents, cur = 'TRY', lang = 'tr', freeLabel = 'Free') {
  if (cents === 0) return freeLabel
  const amount = Number(cents || 0) / 100
  const currency = String(cur || 'TRY').toUpperCase()
  const locale = toLocale(lang)
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(amount)
  } catch {
    try {
      return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount)
    } catch {
      return `${amount.toFixed(2)} ${currency}`
    }
  }
}

// Kept for existing callers: money(cents, currency, lang, freeLabel)
export const money = formatMoney

export function formatDate(value, lang = 'tr', options = {}, timeZone) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const opts = { ...options }
  if (timeZone) opts.timeZone = timeZone
  try {
    return new Intl.DateTimeFormat(toLocale(lang), opts).format(date)
  } catch {
    return date.toISOString().slice(0, 10)
  }
}
