import * as React from "react"
import { toast } from "sonner"
import { localDb } from "@/lib/local-db-store"
import { notifyApp } from "@/lib/native-notification"
import { loadReminders, playReminderSound } from "@/lib/pos-reminders"

const SENT_STATE_KEY = "store_hours_notif_sent"
const CHECK_INTERVAL_MS = 30_000
/** Rentang pengingat: mulai 15 menit sebelum hingga 5 menit sesudah jadwal. */
const BEFORE_MINUTES = 15
const AFTER_MINUTES = 5

interface SentState {
  openDate?: string
  closeDate?: string
}

function parseTimeToMinutes(hhmm: string | undefined, fallback: string): number {
  const raw = (hhmm ?? fallback).trim()
  const match = /^(\d{1,2}):(\d{2})$/.exec(raw)
  if (!match) return parseTimeToMinutes(fallback, "08:00")
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return parseTimeToMinutes(fallback, "08:00")
  }
  return hours * 60 + minutes
}

function todayKey(now: Date): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, "0")
  const d = String(now.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

function isWithinReminderWindow(nowMinutes: number, targetMinutes: number): {
  inWindow: boolean
  diffMinutes: number
} {
  const diff = nowMinutes - targetMinutes
  return {
    inWindow: diff >= -BEFORE_MINUTES && diff <= AFTER_MINUTES,
    diffMinutes: diff,
  }
}

export function buildStoreOpenReminder(params: {
  storeName: string
  openTime: string
  diffMinutes: number
}) {
  const name = params.storeName.trim() || "toko Anda"
  const title =
    params.diffMinutes < 0
      ? `Sebentar Lagi Jam Buka (${params.openTime})`
      : `Waktunya Buka Toko (${params.openTime})`
  const body = `Pastikan ${name} siap beroperasi: cek stok, perangkat printer, dan koneksi internet.`
  return { title, body }
}

export function buildStoreCloseReminder(params: {
  storeName: string
  closeTime: string
  pendingSyncCount: number
  diffMinutes: number
}) {
  const name = params.storeName.trim() || "toko Anda"
  const title =
    params.diffMinutes < 0
      ? `Sebentar Lagi Jam Tutup (${params.closeTime})`
      : `Waktunya Tutup Toko (${params.closeTime})`
  const syncNote =
    params.pendingSyncCount > 0
      ? `masih ada ${params.pendingSyncCount} data belum tersinkron`
      : "semua transaksi sudah tersinkron"
  const body = `Sebelum menutup ${name}, cek rekap penjualan hari ini dan pastikan ${syncNote}.`
  return { title, body }
}

async function dispatchReminder(
  storeId: string,
  title: string,
  body: string
): Promise<void> {
  const reminders = loadReminders(storeId)
  if (reminders.soundEnabled) {
    playReminderSound()
  }
  if (reminders.systemPush) {
    await notifyApp({
      title,
      body,
      variant: "info",
      showToast: true,
    })
  } else {
    toast.info(title, { description: body })
  }
}

/**
 * Memantau jam buka dan jam tutup toko dari pengaturan toko,
 * lalu mengirim notifikasi pengingat maksimal 1x per hari untuk masing-masing.
 */
export function useStoreHoursReminder({
  storeId,
  storeName,
  openTime,
  closeTime,
  pendingSyncCount,
  enabled = true,
}: {
  storeId: string | null | undefined
  storeName: string
  openTime?: string
  closeTime?: string
  pendingSyncCount: number
  enabled?: boolean
}) {
  const pendingRef = React.useRef(pendingSyncCount)
  pendingRef.current = pendingSyncCount

  React.useEffect(() => {
    if (!enabled || !storeId) return

    const resolvedOpen = openTime?.trim() || "08:00"
    const resolvedClose = closeTime?.trim() || "21:00"
    const openMinutes = parseTimeToMinutes(resolvedOpen, "08:00")
    const closeMinutes = parseTimeToMinutes(resolvedClose, "21:00")

    const check = () => {
      const now = new Date()
      const today = todayKey(now)
      const nowMinutes = now.getHours() * 60 + now.getMinutes()
      const sent =
        localDb.readStoreScopedJson<SentState>(SENT_STATE_KEY, storeId) ?? {}

      const openWindow = isWithinReminderWindow(nowMinutes, openMinutes)
      if (openWindow.inWindow && sent.openDate !== today) {
        const next: SentState = { ...sent, openDate: today }
        localDb.writeStoreScopedJson(SENT_STATE_KEY, storeId, next)
        const msg = buildStoreOpenReminder({
          storeName,
          openTime: resolvedOpen,
          diffMinutes: openWindow.diffMinutes,
        })
        void dispatchReminder(storeId, msg.title, msg.body)
        return
      }

      const closeWindow = isWithinReminderWindow(nowMinutes, closeMinutes)
      if (closeWindow.inWindow && sent.closeDate !== today) {
        const next: SentState = { ...sent, closeDate: today }
        localDb.writeStoreScopedJson(SENT_STATE_KEY, storeId, next)
        const msg = buildStoreCloseReminder({
          storeName,
          closeTime: resolvedClose,
          pendingSyncCount: pendingRef.current,
          diffMinutes: closeWindow.diffMinutes,
        })
        void dispatchReminder(storeId, msg.title, msg.body)
      }
    }

    check()
    const timer = window.setInterval(check, CHECK_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [enabled, storeId, storeName, openTime, closeTime])
}
