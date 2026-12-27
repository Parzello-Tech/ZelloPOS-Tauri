/**
 * Global Back Navigation & Android Back Button Registry
 *
 * Urutan prioritas saat tombol Back (Android / Browser / Header) ditekan:
 * 1. Dialog / Drawer / Sheet yang sedang terbuka (Escape)
 * 2. Sub-halaman yang mendaftarkan handler via registerBackHandler (LIFO)
 * 3. Riwayat halaman utama (activeMenu / authScreen) di App.tsx
 * 4. Dialog konfirmasi keluar aplikasi di halaman root
 */

type BackHandler = () => boolean

const handlers: BackHandler[] = []

declare global {
  interface Window {
    __zelloHandleBack?: () => boolean
    ZelloAndroid?: {
      exitApp: () => void
    }
  }
}

export function registerBackHandler(handler: BackHandler): () => void {
  handlers.push(handler)
  return () => {
    const idx = handlers.lastIndexOf(handler)
    if (idx !== -1) handlers.splice(idx, 1)
  }
}

export function dispatchSubPageBack(): boolean {
  for (let i = handlers.length - 1; i >= 0; i -= 1) {
    try {
      if (handlers[i]()) return true
    } catch {
      // Abaikan error handler agar tidak mengunci tombol back
    }
  }
  return false
}

export function tryCloseOpenOverlay(): boolean {
  if (typeof document === "undefined") return false
  const overlay = document.querySelector(
    '[data-slot="drawer-content"][data-state="open"], [data-slot="sheet-content"][data-state="open"], [role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"][data-state="open"], [data-open][role="dialog"]'
  )
  if (!overlay) return false
  const evt = new KeyboardEvent("keydown", {
    key: "Escape",
    code: "Escape",
    bubbles: true,
    cancelable: true,
  })
  document.dispatchEvent(evt)
  return true
}

export function exitNativeApp(): boolean {
  if (typeof window !== "undefined" && window.ZelloAndroid?.exitApp) {
    window.ZelloAndroid.exitApp()
    return true
  }
  return false
}

export function isAndroidNativeApp(): boolean {
  return typeof window !== "undefined" && Boolean(window.ZelloAndroid?.exitApp)
}
