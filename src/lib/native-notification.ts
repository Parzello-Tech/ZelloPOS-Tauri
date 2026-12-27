import { isTauri } from "@tauri-apps/api/core"
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification"
import { toast } from "sonner"
import {
  ensureAndroidPermission,
  hasAndroidPermission,
} from "@/lib/android-permissions"

export type AppNotifyVariant = "success" | "info" | "warning" | "error"

export interface NativeNotificationPayload {
  title: string
  body?: string
  /** Jika true, juga menampilkan toast in-app sebagai pelengkap. */
  showToast?: boolean
  variant?: AppNotifyVariant
  /** Paksa hanya native OS notification tanpa fallback toast saat izin ditolak. */
  nativeOnly?: boolean
}

function isAndroidRuntime(): boolean {
  if (typeof navigator === "undefined") return false
  return /android/i.test(navigator.userAgent)
}

/**
 * Mengecek apakah izin notifikasi sistem sudah diberikan
 * (Android native bridge / Tauri plugin / Web Notification API).
 */
export async function checkNotificationPermission(): Promise<boolean> {
  if (isTauri()) {
    if (isAndroidRuntime() && !hasAndroidPermission("notifications")) {
      return false
    }
    try {
      return await isPermissionGranted()
    } catch {
      return isAndroidRuntime() ? hasAndroidPermission("notifications") : false
    }
  }

  if (typeof window !== "undefined" && "Notification" in window) {
    return Notification.permission === "granted"
  }

  return false
}

/**
 * Meminta izin notifikasi sistem sesuai platform:
 * - Android: bridge izin runtime + plugin notification Tauri
 * - Desktop (Windows/macOS/Linux) & iOS: plugin notification Tauri
 * - Web: browser Notification API
 */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (isTauri()) {
    if (isAndroidRuntime()) {
      const bridgeGranted = await ensureAndroidPermission("notifications")
      if (!bridgeGranted) return false
    }
    try {
      const granted = await isPermissionGranted()
      if (granted) return true
      const permission = await requestPermission()
      return permission === "granted"
    } catch {
      return isAndroidRuntime() ? hasAndroidPermission("notifications") : false
    }
  }

  if (typeof window !== "undefined" && "Notification" in window) {
    if (Notification.permission === "granted") return true
    if (Notification.permission === "denied") return false
    try {
      const res = await Notification.requestPermission()
      return res === "granted"
    } catch {
      return false
    }
  }

  return false
}

/**
 * Mengirim notifikasi native OS (Android / Windows / macOS / Linux / iOS / Web).
 * Mengembalikan `true` bila notifikasi sistem berhasil dikirim.
 */
export async function sendNativeNotification(
  title: string,
  body?: string
): Promise<boolean> {
  const granted = await ensureNotificationPermission()
  if (!granted) return false

  if (isTauri()) {
    try {
      sendNotification(body ? { title, body } : { title })
      return true
    } catch {
      return false
    }
  }

  if (typeof window !== "undefined" && "Notification" in window) {
    try {
      new Notification(title, body ? { body } : undefined)
      return true
    } catch {
      return false
    }
  }

  return false
}

function showInAppToast(
  title: string,
  body: string | undefined,
  variant: AppNotifyVariant
) {
  const opts = body ? { description: body } : undefined
  switch (variant) {
    case "success":
      toast.success(title, opts)
      break
    case "warning":
      toast.warning(title, opts)
      break
    case "error":
      toast.error(title, opts)
      break
    default:
      toast.info(title, opts)
      break
  }
}

/**
 * Helper modular untuk memunculkan notifikasi lintas platform:
 * - Di Android / Desktop Tauri: mengirim notifikasi native OS
 * - Di Web: mengirim Browser Notification jika diizinkan
 * - Opsional menampilkan toast in-app (`showToast`) atau sebagai fallback jika izin ditolak
 */
export async function notifyApp({
  title,
  body,
  variant = "info",
  showToast = false,
  nativeOnly = false,
}: NativeNotificationPayload): Promise<boolean> {
  const sentNative = await sendNativeNotification(title, body)
  if (showToast || (!sentNative && !nativeOnly)) {
    showInAppToast(title, body, variant)
  }
  return sentNative
}
