import React, { createContext, useContext, useEffect, useState } from "react"

export type Lang = "fr" | "en"

interface I18nContextValue {
  lang: Lang
  setLang: (lang: Lang) => void
  toggleLang: () => void
  t: <T>(pair: { fr: T; en: T }) => T
}

const I18nContext = createContext<I18nContextValue | null>(null)

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem("lang")
      if (saved === "fr" || saved === "en") return saved
    } catch {
      // ignore
    }
    return "fr"
  })

  useEffect(() => {
    document.documentElement.lang = lang
    try {
      localStorage.setItem("lang", lang)
    } catch {
      // ignore
    }
  }, [lang])

  const setLang = (next: Lang) => setLangState(next)
  const toggleLang = () => setLangState((prev) => (prev === "fr" ? "en" : "fr"))
  const t = <T,>(pair: { fr: T; en: T }): T => pair[lang]

  return (
    <I18nContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </I18nContext.Provider>
  )
}

export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider")
  return ctx
}
