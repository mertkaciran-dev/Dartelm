// Badge labels shared by server and client badge components.
export const LABELS = {
  official: {
    tr: 'Resmi Dartelm hesabı', en: 'Official Dartelm account', es: 'Cuenta oficial de Dartelm',
    ru: 'Официальный аккаунт Dartelm', de: 'Offizielles Dartelm-Konto', zh: 'Dartelm 官方账号',
  },
  verified: {
    tr: 'Dartelm onaylı hesap', en: 'Verified by Dartelm', es: 'Verificado por Dartelm',
    ru: 'Подтверждено Dartelm', de: 'Von Dartelm verifiziert', zh: 'Dartelm 认证',
  },
}
export const SHORT = {
  official: { tr: 'Resmi hesap', en: 'Official account', es: 'Cuenta oficial', ru: 'Официальный', de: 'Offizielles Konto', zh: '官方账号' },
  verified: { tr: 'Onaylı', en: 'Verified', es: 'Verificado', ru: 'Подтверждён', de: 'Verifiziert', zh: '已认证' },
}

export function badgeLabel(badge, lang = 'en', short = false) {
  const set = (short ? SHORT : LABELS)[badge]
  if (!set) return ''
  return set[lang] || set.en
}
