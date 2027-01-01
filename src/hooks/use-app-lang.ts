import * as React from "react"

export type AppLang = "ID" | "EN"

const STORAGE_LANG_KEY = "tauri-pos-login-lang"
const LANG_EVENT = "tauri-pos-lang-change"

export function getAppLang(): AppLang {
  try {
    const saved = localStorage.getItem(STORAGE_LANG_KEY)
    if (saved === "ID" || saved === "EN") return saved
  } catch {
    // Abaikan error localStorage
  }
  return "ID"
}

export function setAppLangGlobal(next: AppLang) {
  try {
    localStorage.setItem(STORAGE_LANG_KEY, next)
  } catch {
    // Abaikan error localStorage
  }
  if (typeof document !== "undefined") {
    document.documentElement.lang = next === "EN" ? "en" : "id"
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent<AppLang>(LANG_EVENT, { detail: next }))
  }
}

export function tr(idText: string, enText: string, lang?: AppLang): string {
  return (lang ?? getAppLang()) === "EN" ? enText : idText
}

export function useAppLang(): [AppLang, (next: AppLang) => void] {
  const [lang, setLangState] = React.useState<AppLang>(getAppLang)

  React.useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = lang === "EN" ? "en" : "id"
    }
  }, [lang])

  React.useEffect(() => {
    const handleCustom = (event: Event) => {
      const next = (event as CustomEvent<AppLang>).detail
      if (next === "ID" || next === "EN") {
        setLangState(next)
      }
    }
    const handleStorage = (event: StorageEvent) => {
      if (
        event.key === STORAGE_LANG_KEY &&
        (event.newValue === "ID" || event.newValue === "EN")
      ) {
        setLangState(event.newValue)
      }
    }
    window.addEventListener(LANG_EVENT, handleCustom)
    window.addEventListener("storage", handleStorage)
    return () => {
      window.removeEventListener(LANG_EVENT, handleCustom)
      window.removeEventListener("storage", handleStorage)
    }
  }, [])

  const setLang = React.useCallback((next: AppLang) => {
    setLangState(next)
    setAppLangGlobal(next)
  }, [])

  return [lang, setLang]
}

export function useI18n() {
  const [lang, setLang] = useAppLang()
  const isEn = lang === "EN"
  const locale = isEn ? "en-US" : "id-ID"
  const t = React.useCallback(
    (idText: string, enText: string) => (lang === "EN" ? enText : idText),
    [lang]
  )
  return { lang, setLang, isEn, locale, t }
}
