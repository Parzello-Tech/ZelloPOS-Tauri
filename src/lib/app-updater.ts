import type { Update } from "@tauri-apps/plugin-updater"
import { isAndroidNativeApp } from "@/lib/back-handler"
import { isTauriRuntime } from "@/lib/local-db"

export const FALLBACK_APP_VERSION = "2.0.0"

export type AppUpdateCheckResult =
  | {
      status: "available"
      update: Update
      currentVersion: string
      version: string
      body: string
      date: string | null
    }
  | {
      status: "up-to-date"
      currentVersion: string
    }
  | {
      status: "unsupported"
    }
  | {
      status: "error"
      message: string
      isConfigMissing?: boolean
    }

export interface UpdateDownloadProgress {
  phase: "downloading" | "installing"
  downloaded: number
  total: number | null
  percent: number | null
}

/** Deteksi apakah aplikasi berjalan di Tauri Desktop (Windows / macOS / Linux). */
export function isDesktopTauri(): boolean {
  if (!isTauriRuntime() || isAndroidNativeApp()) return false
  if (typeof navigator !== "undefined") {
    const ua = navigator.userAgent.toLowerCase()
    if (ua.includes("android") || ua.includes("iphone") || ua.includes("ipad")) {
      return false
    }
  }
  return true
}

/** Ambil versi aplikasi saat ini dari runtime Tauri (fallback ke konstanta). */
export async function getAppVersion(): Promise<string> {
  if (!isTauriRuntime()) return FALLBACK_APP_VERSION
  try {
    const { getVersion } = await import("@tauri-apps/api/app")
    return await getVersion()
  } catch {
    return FALLBACK_APP_VERSION
  }
}

/** Cek apakah error disebabkan oleh konfigurasi pubkey updater yang belum diisi. */
function isPubkeyOrConfigError(rawMessage: string): boolean {
  const lower = rawMessage.toLowerCase()
  return (
    lower.includes("pubkey") ||
    lower.includes("public key") ||
    lower.includes("invalid signature") ||
    lower.includes("missing field") ||
    lower.includes("failed to deserialize")
  )
}

/** Cek pembaruan aplikasi (khusus platform Desktop Tauri). */
export async function checkForAppUpdate(): Promise<AppUpdateCheckResult> {
  if (!isDesktopTauri()) {
    return { status: "unsupported" }
  }

  const currentVersion = await getAppVersion()

  try {
    const { check } = await import("@tauri-apps/plugin-updater")
    const update = await check()

    if (!update) {
      return {
        status: "up-to-date",
        currentVersion,
      }
    }

    return {
      status: "available",
      update,
      currentVersion: update.currentVersion || currentVersion,
      version: update.version,
      body: update.body ?? "",
      date: update.date ?? null,
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : typeof err === "string" ? err : String(err)
    return {
      status: "error",
      message,
      isConfigMissing: isPubkeyOrConfigError(message),
    }
  }
}

/** Unduh, pasang pembaruan, lalu restart aplikasi desktop. */
export async function downloadAndInstallAppUpdate(
  update: Update,
  onProgress?: (progress: UpdateDownloadProgress) => void
): Promise<void> {
  let downloaded = 0
  let total: number | null = null

  await update.downloadAndInstall((event) => {
    if (event.event === "Started") {
      total = event.data.contentLength ?? null
      downloaded = 0
      onProgress?.({
        phase: "downloading",
        downloaded: 0,
        total,
        percent: total && total > 0 ? 0 : null,
      })
    } else if (event.event === "Progress") {
      downloaded += event.data.chunkLength
      const percent =
        total && total > 0 ? Math.min(100, Math.round((downloaded / total) * 100)) : null
      onProgress?.({
        phase: "downloading",
        downloaded,
        total,
        percent,
      })
    } else if (event.event === "Finished") {
      onProgress?.({
        phase: "installing",
        downloaded,
        total,
        percent: 100,
      })
    }
  })

  const { relaunch } = await import("@tauri-apps/plugin-process")
  await relaunch()
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB"
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
