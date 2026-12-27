/**
 * Server-side Analytics & Report RPC Service
 *
 * Memanggil RPC agregat Supabase `get_pos_report_summary` sehingga
 * Dashboard, Analitik Riwayat, dan Laporan Laba/HPP bisa menampilkan
 * data lintas bulan/tahun (termasuk toko 50.000+ transaksi) hanya dengan
 * beberapa KB payload JSON — tanpa menarik seluruh baris transaksi ke perangkat.
 *
 * Dilengkapi cache memori singkat (TTL 2 menit) agar perpindahan tab/filter
 * tidak memanggil RPC berulang-ulang, serta fallback otomatis ke SQLite lokal
 * saat offline atau saat Supabase belum dikonfigurasi.
 */

import * as React from "react"
import { isValidUuid } from "@/lib/local-db"
import { localDb } from "@/lib/local-db-store"
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase-client"

export type ReportBucket = "hour" | "day" | "week" | "month"
export type AnalyticsRangeKey = "today" | "7d" | "30d" | "all"

export interface ReportSeriesRow {
  bucket: string // Local naive ISO: "YYYY-MM-DDTHH:mm:ss"
  tx_count: number
  cash: number
  non_cash: number
  discount: number
  tax: number
  net_total: number
}

export interface ReportPaymentRow {
  method: string
  amount: number
  tx_count: number
}

export interface ReportTopProductRow {
  product_id: string | null
  name: string
  sku: string
  quantity: number
  revenue: number
  cost: number
  profit: number
}

export interface PosReportSummary {
  total_revenue: number
  total_transactions: number
  total_discount: number
  total_tax: number
  total_cost: number
  has_cost_data: boolean
  series: ReportSeriesRow[]
  by_payment: ReportPaymentRow[]
  top_products: ReportTopProductRow[]
  bucket: ReportBucket
  fetchedAt: string
}

interface CacheEntry {
  expiresAt: number
  data: PosReportSummary
}

const CACHE_TTL_MS = 2 * 60 * 1000 // 2 menit
const summaryCache = new Map<string, CacheEntry>()

export function invalidateAnalyticsCache(storeId?: string): void {
  if (!storeId) {
    summaryCache.clear()
    return
  }
  const prefix = `${storeId}|`
  for (const key of Array.from(summaryCache.keys())) {
    if (key.startsWith(prefix)) {
      summaryCache.delete(key)
    }
  }
}

export function resolveReportRange(range: AnalyticsRangeKey): {
  dateFrom: string | null
  dateTo: string | null
  bucket: ReportBucket
} {
  const now = new Date()
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  )

  if (range === "today") {
    const startOfTomorrow = new Date(startOfToday.getTime() + 86400000)
    return {
      dateFrom: startOfToday.toISOString(),
      dateTo: startOfTomorrow.toISOString(),
      bucket: "hour",
    }
  }

  if (range === "7d") {
    const from = new Date(startOfToday.getTime() - 6 * 86400000)
    return {
      dateFrom: from.toISOString(),
      dateTo: null,
      bucket: "day",
    }
  }

  if (range === "30d") {
    const from = new Date(startOfToday.getTime() - 29 * 86400000)
    return {
      dateFrom: from.toISOString(),
      dateTo: null,
      bucket: "day",
    }
  }

  // Untuk "all", gunakan agregasi bulanan agar tetap ringkas & terbaca rapi
  return {
    dateFrom: null,
    dateTo: null,
    bucket: "month",
  }
}

export function formatReportBucketLabel(
  bucketIso: string,
  bucket: ReportBucket
): string {
  // bucketIso dikirim server dalam waktu lokal toko ("YYYY-MM-DDTHH:mm:ss")
  const [datePart = "", timePart = "00:00:00"] = bucketIso.split("T")
  const [yStr, mStr, dStr] = datePart.split("-")
  const year = Number(yStr)
  const month = Number(mStr) - 1
  const day = Number(dStr)
  const hour = timePart.slice(0, 2)

  if (bucket === "hour") {
    return `${hour}:00`
  }

  const dt = new Date(year, Math.max(0, month), Math.max(1, day))
  if (Number.isNaN(dt.getTime())) return datePart

  if (bucket === "month") {
    return dt.toLocaleDateString("id-ID", { month: "short", year: "2-digit" })
  }
  return dt.toLocaleDateString("id-ID", { day: "2-digit", month: "short" })
}

export function formatReportBucketDate(
  bucketIso: string,
  bucket: ReportBucket
): string {
  const [datePart = ""] = bucketIso.split("T")
  const [yStr, mStr, dStr] = datePart.split("-")
  const dt = new Date(Number(yStr), Math.max(0, Number(mStr) - 1), Math.max(1, Number(dStr)))
  if (Number.isNaN(dt.getTime())) return datePart
  if (bucket === "month") {
    return dt.toLocaleDateString("id-ID", { month: "long", year: "numeric" })
  }
  if (bucket === "hour") {
    const hour = (bucketIso.split("T")[1] ?? "00:00").slice(0, 5)
    return `${dt.toLocaleDateString("id-ID", { day: "2-digit", month: "short" })} • ${hour}`
  }
  return dt.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

export async function fetchPosReportSummary(params: {
  storeId: string
  range: AnalyticsRangeKey
  topLimit?: number
  topSort?: "revenue" | "quantity"
  forceRefresh?: boolean
}): Promise<PosReportSummary | null> {
  const {
    storeId,
    range,
    topLimit = 20,
    topSort = "revenue",
    forceRefresh = false,
  } = params

  if (
    !isSupabaseConfigured() ||
    !isValidUuid(storeId) ||
    (typeof navigator !== "undefined" && !navigator.onLine)
  ) {
    return null
  }

  const supabase = getSupabaseClient()
  if (!supabase) return null

  const { dateFrom, dateTo, bucket } = resolveReportRange(range)
  const tzOffsetMinutes = -new Date().getTimezoneOffset()
  const cacheKey = `${storeId}|${range}|${bucket}|${topLimit}|${topSort}`

  if (!forceRefresh) {
    const cached = summaryCache.get(cacheKey)
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data
    }
  }

  try {
    const { data, error } = await supabase.rpc("get_pos_report_summary", {
      p_store_id: storeId,
      p_date_from: dateFrom,
      p_date_to: dateTo,
      p_bucket: bucket,
      p_tz_offset_minutes: tzOffsetMinutes,
      p_top_limit: topLimit,
      p_top_sort: topSort,
    })

    if (error || !data || typeof data !== "object") {
      if (error) {
        console.warn("[analytics-service] get_pos_report_summary:", error.message)
      }
      return null
    }

    const raw = data as Record<string, unknown>
    const summary: PosReportSummary = {
      total_revenue: Number(raw.total_revenue ?? 0),
      total_transactions: Number(raw.total_transactions ?? 0),
      total_discount: Number(raw.total_discount ?? 0),
      total_tax: Number(raw.total_tax ?? 0),
      total_cost: Number(raw.total_cost ?? 0),
      has_cost_data: Boolean(raw.has_cost_data),
      series: Array.isArray(raw.series)
        ? (raw.series as Record<string, unknown>[]).map((r) => ({
            bucket: String(r.bucket ?? ""),
            tx_count: Number(r.tx_count ?? 0),
            cash: Number(r.cash ?? 0),
            non_cash: Number(r.non_cash ?? 0),
            discount: Number(r.discount ?? 0),
            tax: Number(r.tax ?? 0),
            net_total: Number(r.net_total ?? 0),
          }))
        : [],
      by_payment: Array.isArray(raw.by_payment)
        ? (raw.by_payment as Record<string, unknown>[]).map((p) => ({
            method: String(p.method ?? "Tunai"),
            amount: Number(p.amount ?? 0),
            tx_count: Number(p.tx_count ?? 0),
          }))
        : [],
      top_products: Array.isArray(raw.top_products)
        ? (raw.top_products as Record<string, unknown>[]).map((t) => ({
            product_id: t.product_id ? String(t.product_id) : null,
            name: String(t.name ?? "Produk"),
            sku: String(t.sku ?? "-"),
            quantity: Number(t.quantity ?? 0),
            revenue: Number(t.revenue ?? 0),
            cost: Number(t.cost ?? 0),
            profit: Number(t.profit ?? 0),
          }))
        : [],
      bucket,
      fetchedAt: new Date().toISOString(),
    }

    summaryCache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      data: summary,
    })
    return summary
  } catch (err) {
    console.warn("[analytics-service] gagal memanggil RPC:", err)
    return null
  }
}

export function usePendingTxSyncCount(storeId: string): number {
  const [count, setCount] = React.useState(0)

  React.useEffect(() => {
    let cancelled = false
    const refresh = async () => {
      try {
        const rows = await localDb.listPendingSync(200, true)
        if (cancelled) return
        const pending = rows.filter(
          (q) =>
            q.entity_type === "transaction" &&
            (!storeId || storeId === "default" || q.store_id === storeId)
        ).length
        setCount(pending)
      } catch {
        if (!cancelled) setCount(0)
      }
    }
    void refresh()
    window.addEventListener("tauri-pos-sync-queue-changed", refresh)
    return () => {
      cancelled = true
      window.removeEventListener("tauri-pos-sync-queue-changed", refresh)
    }
  }, [storeId])

  return count
}
