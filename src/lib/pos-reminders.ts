import { localDb } from "@/lib/local-db-store"

const LEGACY_STORAGE_KEY = "tauri-pos-reminders"
const REMINDERS_TABLE_KEY = "reminders_settings"

export interface ReminderSettings {
  lowStock: boolean
  lowStockThreshold: number
  outOfStock: boolean
  pendingSync: boolean
  voidAlert: boolean
  dailySummary: boolean
  dailySummaryTime: string
  shiftClosing: boolean
  subscriptionAlert: boolean
  soundEnabled: boolean
  systemPush: boolean
}

export const DEFAULT_REMINDERS: ReminderSettings = {
  lowStock: true,
  lowStockThreshold: 5,
  outOfStock: true,
  pendingSync: true,
  voidAlert: true,
  dailySummary: true,
  dailySummaryTime: "21:00",
  shiftClosing: false,
  subscriptionAlert: true,
  soundEnabled: true,
  systemPush: true,
}

export function loadReminders(storeId = "default"): ReminderSettings {
  const scoped = localDb.readStoreScopedJson<Partial<ReminderSettings>>(
    REMINDERS_TABLE_KEY,
    storeId
  )
  if (scoped) {
    return { ...DEFAULT_REMINDERS, ...scoped }
  }
  // Migrasi ringan dari localStorage legacy bila ada
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY)
    if (raw) {
      return { ...DEFAULT_REMINDERS, ...JSON.parse(raw) }
    }
  } catch {
    // Abaikan error localStorage
  }
  return DEFAULT_REMINDERS
}

export function saveReminders(
  next: ReminderSettings,
  storeId = "default"
): void {
  localDb.writeStoreScopedJson(REMINDERS_TABLE_KEY, storeId, next)
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY)
  } catch {
    // Abaikan
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("tauri-pos-reminders-changed"))
  }
}

export function playReminderSound(): void {
  if (typeof window === "undefined") return
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = "sine"
    osc.frequency.setValueAtTime(880, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(1174.66, ctx.currentTime + 0.12)
    gain.gain.setValueAtTime(0.08, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.3)
  } catch {
    // Abaikan bila Web Audio diblokir
  }
}
