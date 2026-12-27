/**
 * Helper izin runtime Android (via ZelloAndroid JavascriptInterface di MainActivity.kt).
 *
 * - Di Web / Desktop Windows: seluruh fungsi otomatis mengembalikan `true`.
 * - Di Android:
 *   1. Saat aplikasi baru dibuka, MainActivity meminta seluruh izin yang diperlukan.
 *   2. Saat pengguna memakai fitur tertentu (Kamera, Notifikasi, Media/Penyimpanan,
 *      Bluetooth), panggil `ensureAndroidPermission(group)` agar sistem meminta ulang
 *      izin bila belum diberikan — atau mengarahkan ke Pengaturan Aplikasi bila ditolak permanen.
 */

export type AndroidPermissionGroup =
  | "camera"
  | "notifications"
  | "storage"
  | "bluetooth"

interface ZelloAndroidPermissionBridge {
  exitApp: () => void
  hasPermission?: (group: string) => boolean
  ensurePermission?: (group: string) => boolean
  requestAllPermissions?: () => void
  openAppSettings?: () => void
}

function getBridge(): ZelloAndroidPermissionBridge | null {
  if (typeof window === "undefined") return null
  const bridge = window.ZelloAndroid as ZelloAndroidPermissionBridge | undefined
  return bridge ?? null
}

export function hasAndroidPermission(group: AndroidPermissionGroup): boolean {
  const bridge = getBridge()
  if (!bridge?.hasPermission) return true
  try {
    return Boolean(bridge.hasPermission(group))
  } catch {
    return true
  }
}

export function requestAllAndroidPermissions(): void {
  const bridge = getBridge()
  try {
    bridge?.requestAllPermissions?.()
  } catch {
    // Abaikan
  }
}

export function openAndroidAppSettings(): void {
  const bridge = getBridge()
  try {
    bridge?.openAppSettings?.()
  } catch {
    // Abaikan
  }
}

export function ensureAndroidPermission(
  group: AndroidPermissionGroup,
  timeoutMs = 20000
): Promise<boolean> {
  const bridge = getBridge()
  if (!bridge?.ensurePermission) return Promise.resolve(true)

  try {
    if (bridge.hasPermission?.(group)) {
      return Promise.resolve(true)
    }
  } catch {
    return Promise.resolve(true)
  }

  return new Promise<boolean>((resolve) => {
    let settled = false

    const finish = (granted: boolean) => {
      if (settled) return
      settled = true
      window.clearTimeout(timerId)
      window.removeEventListener("zello-permission-result", onResult)
      resolve(granted)
    }

    const onResult = (event: Event) => {
      const detail = (
        event as CustomEvent<{ group?: string; granted?: boolean }>
      ).detail
      if (detail?.group?.toLowerCase() === group.toLowerCase()) {
        finish(Boolean(detail.granted))
      }
    }

    const timerId = window.setTimeout(() => {
      finish(hasAndroidPermission(group))
    }, timeoutMs)

    window.addEventListener("zello-permission-result", onResult)

    try {
      const alreadyGranted = bridge.ensurePermission!(group)
      if (alreadyGranted) finish(true)
    } catch {
      finish(false)
    }
  })
}
