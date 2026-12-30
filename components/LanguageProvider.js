'use client'
import { createContext, useContext, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getDict } from '@/lib/i18n'

const LangContext = createContext({
  lang: 'tr',
  t: getDict('tr'),
  setLang: () => {},
})

export function LanguageProvider({ initialLang = 'tr', children }) {
  const [lang, setLangState] = useState(initialLang)
  const router = useRouter()

  function setLang(next) {
    setLangState(next)
    document.cookie = `dartelm_locale=${next}; path=/; max-age=31536000; SameSite=Lax`
    router.refresh()
  }

  return (
    <LangContext.Provider value={{ lang, t: getDict(lang), setLang }}>
      {children}
    </LangContext.Provider>
  )
}

export function useLang() {
  return useContext(LangContext)
}
