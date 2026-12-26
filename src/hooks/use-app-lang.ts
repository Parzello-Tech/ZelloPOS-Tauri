import * as React from "react"

export type AppLang = "ID" | "EN"

const STORAGE_LANG_KEY = "tauri-pos-login-lang"
const LANG_EVENT = "tauri-pos-lang-change"

function readStoredLang(): AppLang {
  try {
    const saved = localStorage.getItem(STORAGE_LANG_KEY)
    if (saved === "ID" || saved === "EN") return saved
  } catch {
    // Abaikan error localStorage
  }
  return "ID"
}

export function useAppLang(): [AppLang, (next: AppLang) => void] {
  const [lang, setLangState] = React.useState<AppLang>(readStoredLang)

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
    try {
      localStorage.setItem(STORAGE_LANG_KEY, next)
    } catch {
      // Abaikan error localStorage
    }
    window.dispatchEvent(new CustomEvent<AppLang>(LANG_EVENT, { detail: next }))
  }, [])

  return [lang, setLang]
}
