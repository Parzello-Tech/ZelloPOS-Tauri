/**
 * Bidirectional Sync Engine: Local SQLite (localDb) <-> Supabase (nolawradcdkemdyumoqs)
 *
 * Prinsip:
 * 1. Push Outbox dulu (anti-duplikasi via idempotency_key & RPC sync_pos_transaction).
 * 2. Pull Master Data terbaru (stores, categories, products) ke database lokal.
 * 3. Exponential backoff otomatis saat gagal / offline.
 * 4. Guard anti-concurrent run agar dua worker tidak berjalan bersamaan.
 */

import { localDb } from "@/lib/local-db-store"
import { type SyncQueueRow } from "@/lib/local-db"
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase-client"
import {
  type Category,
  type Product,
  type Store,
  type Transaction,
  type TransactionItem,
  type UUID,
} from "@/types/database"

export interface SyncRunResult {
  startedAt: string
  finishedAt: string
  pushed: number
  failed: number
  pulledStores: number
  pulledCategories: number
  pulledProducts: number
  errors: string[]
  skippedReason?: "offline" | "not_configured" | "unauthenticated" | "already_running"
}

let activeSyncPromise: Promise<SyncRunResult> | null = null

function isValidUuid(value: string | null | undefined): boolean {
  if (!value) return false
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  )
}

async function pushSingleOutboxItem(row: SyncQueueRow): Promise<void> {
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error("Supabase belum dikonfigurasi")

  const payload = JSON.parse(row.payload_json) as Record<string, unknown>

  switch (row.entity_type) {
    case "transaction": {
      const tx = payload.transaction as Transaction | undefined
      const items = (payload.items as TransactionItem[] | undefined) ?? []
      if (!tx) throw new Error("Payload transaksi tidak valid")

      const { error } = await supabase.rpc("sync_pos_transaction", {
        p_transaction_id: tx.id,
        p_store_id: tx.store_id,
        p_cashier_id: tx.cashier_id,
        p_total_amount: tx.total_amount,
        p_payment_method: tx.payment_method ?? "Tunai",
        p_discount_total: tx.discount_total ?? 0,
        p_voucher_info: tx.voucher_info ?? {},
        p_table_id: tx.table_id ?? null,
        p_items: items,
        p_status: tx.status ?? "Berhasil",
        p_cash_paid: tx.cash_paid ?? tx.total_amount,
        p_change_amount: tx.change_amount ?? 0,
      })
      if (error) throw new Error(error.message)
      return
    }

    case "product": {
      const { error } = await supabase
        .from("products")
        .upsert(payload, { onConflict: "id" })
      if (error) throw new Error(error.message)
      return
    }

    case "category": {
      const { error } = await supabase
        .from("categories")
        .upsert(payload, { onConflict: "id" })
      if (error) throw new Error(error.message)
      return
    }

    case "stock_history": {
      const { error } = await supabase
        .from("stock_history")
        .upsert(payload, { onConflict: "id" })
      if (error) throw new Error(error.message)
      return
    }

    case "store": {
      const { error } = await supabase
        .from("stores")
        .upsert(payload, { onConflict: "id" })
      if (error) throw new Error(error.message)
      return
    }

    case "customer": {
      const { error } = await supabase
        .from("customers")
        .upsert(payload, { onConflict: "id" })
      if (error) throw new Error(error.message)
      return
    }

    case "shift": {
      // Tabel shifts saat ini bersifat lokal (belum ada di Supabase)
      return
    }
  }
}

export async function pushPendingQueue(limit = 50): Promise<{
  pushed: number
  failed: number
  errors: string[]
}> {
  const pending = await localDb.listPendingSync(limit)
  let pushed = 0
  let failed = 0
  const errors: string[] = []

  for (const row of pending) {
    try {
      await localDb.markSyncResult(row.id, "syncing")
      await pushSingleOutboxItem(row)
      await localDb.markSyncResult(row.id, "synced")
      pushed += 1
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      await localDb.markSyncResult(row.id, "failed", msg)
      errors.push(`${row.entity_type}:${row.entity_id} — ${msg}`)
      failed += 1
    }
  }

  return { pushed, failed, errors }
}

export async function pullStoreMasterData(storeId: UUID): Promise<{
  pulledStores: number
  pulledCategories: number
  pulledProducts: number
  errors: string[]
}> {
  const supabase = getSupabaseClient()
  if (!supabase || !isValidUuid(storeId)) {
    return {
      pulledStores: 0,
      pulledCategories: 0,
      pulledProducts: 0,
      errors: [],
    }
  }

  const errors: string[] = []
  let pulledStores = 0
  let pulledCategories = 0
  let pulledProducts = 0

  // 1. Pull store detail (termasuk settings.receipt)
  const storeRes = await supabase
    .from("stores")
    .select("*")
    .eq("id", storeId)
    .maybeSingle()

  if (storeRes.error) {
    errors.push(`stores: ${storeRes.error.message}`)
  } else if (storeRes.data) {
    const storeRow = storeRes.data as Store
    await localDb.upsertStore(storeRow)
    pulledStores = 1
  }

  // 2. Pull categories
  const catRes = await supabase
    .from("categories")
    .select("*")
    .eq("store_id", storeId)
    .order("name", { ascending: true })

  if (catRes.error) {
    errors.push(`categories: ${catRes.error.message}`)
  } else if (Array.isArray(catRes.data)) {
    const catRows = catRes.data as Category[]
    await localDb.replaceCategories(
      storeId,
      catRows.map((c) => c.name)
    )
    pulledCategories = catRows.length
  }

  // 3. Pull products (non-deleted)
  const prodRes = await supabase
    .from("products")
    .select("*")
    .eq("store_id", storeId)
    .is("deleted_at", null)
    .order("name", { ascending: true })

  if (prodRes.error) {
    errors.push(`products: ${prodRes.error.message}`)
  } else if (Array.isArray(prodRes.data)) {
    const prodRows = prodRes.data as Product[]
    await localDb.replaceProducts(storeId, prodRows)
    pulledProducts = prodRows.length
  }

  return { pulledStores, pulledCategories, pulledProducts, errors }
}

/**
 * Jalankan siklus sinkronisasi penuh: Push Outbox -> Pull Master Data.
 */
export async function runFullSync(storeId: UUID): Promise<SyncRunResult> {
  const startedAt = new Date().toISOString()

  if (activeSyncPromise) {
    return {
      startedAt,
      finishedAt: new Date().toISOString(),
      pushed: 0,
      failed: 0,
      pulledStores: 0,
      pulledCategories: 0,
      pulledProducts: 0,
      errors: [],
      skippedReason: "already_running",
    }
  }

  if (!isSupabaseConfigured()) {
    return {
      startedAt,
      finishedAt: new Date().toISOString(),
      pushed: 0,
      failed: 0,
      pulledStores: 0,
      pulledCategories: 0,
      pulledProducts: 0,
      errors: [],
      skippedReason: "not_configured",
    }
  }

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return {
      startedAt,
      finishedAt: new Date().toISOString(),
      pushed: 0,
      failed: 0,
      pulledStores: 0,
      pulledCategories: 0,
      pulledProducts: 0,
      errors: [],
      skippedReason: "offline",
    }
  }

  const supabase = getSupabaseClient()
  const { data: sessionData } = (await supabase?.auth.getSession()) ?? {
    data: { session: null },
  }
  if (!sessionData.session) {
    return {
      startedAt,
      finishedAt: new Date().toISOString(),
      pushed: 0,
      failed: 0,
      pulledStores: 0,
      pulledCategories: 0,
      pulledProducts: 0,
      errors: [],
      skippedReason: "unauthenticated",
    }
  }

  activeSyncPromise = (async (): Promise<SyncRunResult> => {
    try {
      const pushRes = await pushPendingQueue(50)
      const pullRes = await pullStoreMasterData(storeId)
      return {
        startedAt,
        finishedAt: new Date().toISOString(),
        pushed: pushRes.pushed,
        failed: pushRes.failed,
        pulledStores: pullRes.pulledStores,
        pulledCategories: pullRes.pulledCategories,
        pulledProducts: pullRes.pulledProducts,
        errors: [...pushRes.errors, ...pullRes.errors],
      }
    } finally {
      activeSyncPromise = null
    }
  })()

  return activeSyncPromise
}

/**
 * Jalankan auto-sync saat koneksi kembali online dan secara berkala.
 */
export function startAutoSyncWatcher(
  getStoreId: () => UUID | null,
  intervalMs = 60_000,
  onSyncComplete?: (result: SyncRunResult) => void
): () => void {
  const trigger = () => {
    const storeId = getStoreId()
    if (!storeId) return
    void runFullSync(storeId).then((res) => {
      onSyncComplete?.(res)
    })
  }

  const handleOnline = () => {
    trigger()
  }

  window.addEventListener("online", handleOnline)
  const timerId = window.setInterval(trigger, intervalMs)

  return () => {
    window.removeEventListener("online", handleOnline)
    window.clearInterval(timerId)
  }
}
