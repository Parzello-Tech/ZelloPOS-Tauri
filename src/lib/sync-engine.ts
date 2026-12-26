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
  type StockHistory,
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
  pulledTransactions: number
  pulledStockHistory: number
  pulledMembers: number
  pulledCustomers: number
  pulledDiscounts: number
  pulledVouchers: number
  pulledTables: number
  pulledReservations: number
  pulledNotifications: number
  pulledSubscription: number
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

export interface SyncOptions {
  /** "auto" melakukan delta sync & throttle master data; "manual" memaksa refresh penuh master & delta transaksi */
  mode?: "auto" | "manual"
  /** Paksa tarik ulang master data walau belum melewati interval throttle */
  forceMaster?: boolean
}

export interface SyncCursors {
  lastMasterPullAt: string | null
  lastProductsUpdatedAt: string | null
  lastTransactionCreatedAt: string | null
  lastStockHistoryCreatedAt: string | null
  lastNotificationCreatedAt: string | null
}

const DEFAULT_MASTER_THROTTLE_MS = 15 * 60 * 1000 // 15 menit
const DEFAULT_AUTO_SYNC_INTERVAL_MS = 3 * 60 * 1000 // 3 menit
const INITIAL_TX_LIMIT = 200
const DELTA_TX_LIMIT = 200
const INITIAL_STOCK_LIMIT = 150
const DELTA_STOCK_LIMIT = 200
const INITIAL_NOTIF_LIMIT = 50
const DELTA_NOTIF_LIMIT = 100
const INITIAL_RESERVATION_LIMIT = 100

function readCursors(storeId: UUID): SyncCursors {
  const saved = localDb.readStoreScopedJson<Partial<SyncCursors>>(
    "sync_cursors",
    storeId
  )
  return {
    lastMasterPullAt: saved?.lastMasterPullAt ?? null,
    lastProductsUpdatedAt: saved?.lastProductsUpdatedAt ?? null,
    lastTransactionCreatedAt: saved?.lastTransactionCreatedAt ?? null,
    lastStockHistoryCreatedAt: saved?.lastStockHistoryCreatedAt ?? null,
    lastNotificationCreatedAt: saved?.lastNotificationCreatedAt ?? null,
  }
}

function writeCursors(storeId: UUID, cursors: SyncCursors): void {
  localDb.writeStoreScopedJson("sync_cursors", storeId, cursors)
}

function maxIso(a: string | null, b: string | null | undefined): string | null {
  if (!b) return a
  if (!a) return b
  return b > a ? b : a
}

export async function pullStoreMasterData(
  storeId: UUID,
  options: SyncOptions = {}
): Promise<{
  pulledStores: number
  pulledCategories: number
  pulledProducts: number
  pulledTransactions: number
  pulledStockHistory: number
  pulledMembers: number
  pulledCustomers: number
  pulledDiscounts: number
  pulledVouchers: number
  pulledTables: number
  pulledReservations: number
  pulledNotifications: number
  pulledSubscription: number
  errors: string[]
}> {
  const empty = {
    pulledStores: 0,
    pulledCategories: 0,
    pulledProducts: 0,
    pulledTransactions: 0,
    pulledStockHistory: 0,
    pulledMembers: 0,
    pulledCustomers: 0,
    pulledDiscounts: 0,
    pulledVouchers: 0,
    pulledTables: 0,
    pulledReservations: 0,
    pulledNotifications: 0,
    pulledSubscription: 0,
    errors: [] as string[],
  }
  const supabase = getSupabaseClient()
  if (!supabase || !isValidUuid(storeId)) return empty

  const result = { ...empty, errors: [] as string[] }
  const mode = options.mode ?? "auto"
  const cursors = readCursors(storeId)
  const nowMs = Date.now()
  const lastMasterMs = cursors.lastMasterPullAt
    ? Date.parse(cursors.lastMasterPullAt)
    : 0
  const shouldPullMaster =
    mode === "manual" ||
    Boolean(options.forceMaster) ||
    !cursors.lastMasterPullAt ||
    nowMs - lastMasterMs >= DEFAULT_MASTER_THROTTLE_MS

  const categoryNameById = new Map<string, string>()

  // ── TAHAP 1: Profil Toko, Staf (store_members), & Kategori (di-throttle saat auto-sync) ──
  if (shouldPullMaster) {
    const [storeRes, memberRes, catRes] = await Promise.all([
      supabase.from("stores").select("*").eq("id", storeId).maybeSingle(),
      supabase
        .from("store_members")
        .select("*, user:users(id, full_name, email, role, created_at)")
        .eq("store_id", storeId),
      supabase
        .from("categories")
        .select("*")
        .eq("store_id", storeId)
        .order("name", { ascending: true }),
    ])

    if (storeRes.error) {
      result.errors.push(`stores: ${storeRes.error.message}`)
    } else if (storeRes.data) {
      await localDb.upsertPulledStore(storeRes.data as Store)
      result.pulledStores = 1
    }

    if (memberRes.error) {
      result.errors.push(`store_members: ${memberRes.error.message}`)
    } else if (Array.isArray(memberRes.data)) {
      localDb.writeStoreScopedJson("db_store_members", storeId, memberRes.data)
      result.pulledMembers = memberRes.data.length
    }

    if (catRes.error) {
      result.errors.push(`categories: ${catRes.error.message}`)
    } else if (Array.isArray(catRes.data)) {
      const catRows = catRes.data as Category[]
      for (const c of catRows) {
        categoryNameById.set(c.id, c.name)
      }
      await localDb.replaceCategoryRows(storeId, catRows)
      result.pulledCategories = catRows.length
    }
  } else {
    const localCats = await localDb.listCategories(storeId)
    for (const c of localCats) {
      categoryNameById.set(c.id, c.name)
    }
  }

  // ── TAHAP 2: Katalog Produk (delta via updated_at), Diskon, & Voucher ──
  const useProductsDelta =
    mode === "auto" &&
    !options.forceMaster &&
    Boolean(cursors.lastProductsUpdatedAt)

  const prodQuery = useProductsDelta
    ? supabase
        .from("products")
        .select("*")
        .eq("store_id", storeId)
        .gt("updated_at", cursors.lastProductsUpdatedAt!)
        .order("updated_at", { ascending: true })
    : supabase
        .from("products")
        .select("*")
        .eq("store_id", storeId)
        .is("deleted_at", null)
        .order("name", { ascending: true })

  const [prodRes, discRes, vouchRes] = await Promise.all([
    prodQuery,
    shouldPullMaster
      ? supabase.from("discounts").select("*").eq("store_id", storeId)
      : Promise.resolve({ data: null, error: null }),
    shouldPullMaster
      ? supabase.from("vouchers").select("*").eq("store_id", storeId)
      : Promise.resolve({ data: null, error: null }),
  ])

  if (prodRes.error) {
    result.errors.push(`products: ${prodRes.error.message}`)
  } else if (Array.isArray(prodRes.data)) {
    const fetched = prodRes.data as Product[]
    let nextProdCursor = cursors.lastProductsUpdatedAt
    for (const p of fetched) {
      nextProdCursor = maxIso(nextProdCursor, p.updated_at ?? p.created_at)
    }
    cursors.lastProductsUpdatedAt = nextProdCursor

    if (useProductsDelta) {
      if (fetched.length > 0) {
        const existing = await localDb.listProducts(storeId)
        const map = new Map<string, Product>(existing.map((p) => [p.id, p]))
        for (const p of fetched) {
          if (p.deleted_at) {
            map.delete(p.id)
          } else {
            const resolvedName = p.category_id
              ? categoryNameById.get(p.category_id)
              : undefined
            map.set(p.id, resolvedName ? { ...p, category: resolvedName } : p)
          }
        }
        await localDb.replaceProducts(storeId, Array.from(map.values()))
        result.pulledProducts = fetched.length
      }
    } else {
      const prodRows = fetched.map((p) => {
        const resolvedName = p.category_id
          ? categoryNameById.get(p.category_id)
          : undefined
        return resolvedName ? { ...p, category: resolvedName } : p
      })
      await localDb.replaceProducts(storeId, prodRows)
      result.pulledProducts = prodRows.length
    }
  }

  if (discRes.error) {
    result.errors.push(`discounts: ${discRes.error.message}`)
  } else if (Array.isArray(discRes.data)) {
    localDb.writeStoreScopedJson("db_discounts", storeId, discRes.data)
    result.pulledDiscounts = discRes.data.length
  }

  if (vouchRes.error) {
    result.errors.push(`vouchers: ${vouchRes.error.message}`)
  } else if (Array.isArray(vouchRes.data)) {
    localDb.writeStoreScopedJson("db_vouchers", storeId, vouchRes.data)
    result.pulledVouchers = vouchRes.data.length
  }

  // ── TAHAP 3: Pelanggan, Meja, & Reservasi (di-throttle saat auto-sync) ──
  if (shouldPullMaster) {
    const [custRes, tableRes, resvRes] = await Promise.all([
      supabase
        .from("customers")
        .select("*")
        .eq("store_id", storeId)
        .order("name", { ascending: true }),
      supabase
        .from("tables")
        .select("*")
        .eq("store_id", storeId)
        .order("name", { ascending: true }),
      supabase
        .from("reservations")
        .select("*")
        .eq("store_id", storeId)
        .order("reservation_date", { ascending: false })
        .limit(INITIAL_RESERVATION_LIMIT),
    ])

    if (custRes.error) {
      result.errors.push(`customers: ${custRes.error.message}`)
    } else if (Array.isArray(custRes.data)) {
      localDb.writeStoreScopedJson("db_customers", storeId, custRes.data)
      result.pulledCustomers = custRes.data.length
    }

    if (tableRes.error) {
      result.errors.push(`tables: ${tableRes.error.message}`)
    } else if (Array.isArray(tableRes.data)) {
      localDb.writeStoreScopedJson("db_tables", storeId, tableRes.data)
      result.pulledTables = tableRes.data.length
    }

    if (resvRes.error) {
      result.errors.push(`reservations: ${resvRes.error.message}`)
    } else if (Array.isArray(resvRes.data)) {
      localDb.writeStoreScopedJson("db_reservations", storeId, resvRes.data)
      result.pulledReservations = resvRes.data.length
    }

    cursors.lastMasterPullAt = new Date().toISOString()
  }

  // ── TAHAP 4: Transaksi + Items (INKREMENTAL via created_at) & Mutasi Stok ──
  const txQuery = cursors.lastTransactionCreatedAt
    ? supabase
        .from("transactions")
        .select("*, transaction_items(*)")
        .eq("store_id", storeId)
        .gt("created_at", cursors.lastTransactionCreatedAt)
        .order("created_at", { ascending: true })
        .limit(DELTA_TX_LIMIT)
    : supabase
        .from("transactions")
        .select("*, transaction_items(*)")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false })
        .limit(INITIAL_TX_LIMIT)

  const stockQuery = cursors.lastStockHistoryCreatedAt
    ? supabase
        .from("stock_history")
        .select("*")
        .eq("store_id", storeId)
        .gt("created_at", cursors.lastStockHistoryCreatedAt)
        .order("created_at", { ascending: true })
        .limit(DELTA_STOCK_LIMIT)
    : supabase
        .from("stock_history")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false })
        .limit(INITIAL_STOCK_LIMIT)

  const [txRes, stockRes] = await Promise.all([txQuery, stockQuery])

  if (txRes.error) {
    result.errors.push(`transactions: ${txRes.error.message}`)
  } else if (Array.isArray(txRes.data)) {
    let nextTxCursor = cursors.lastTransactionCreatedAt
    for (const raw of txRes.data) {
      const { transaction_items, ...tx } = raw as Transaction & {
        transaction_items?: TransactionItem[]
      }
      await localDb.upsertPulledTransaction(
        tx as Transaction,
        Array.isArray(transaction_items) ? transaction_items : []
      )
      nextTxCursor = maxIso(nextTxCursor, tx.created_at)
      result.pulledTransactions += 1
    }
    cursors.lastTransactionCreatedAt = nextTxCursor
  }

  if (stockRes.error) {
    result.errors.push(`stock_history: ${stockRes.error.message}`)
  } else if (Array.isArray(stockRes.data)) {
    const newEntries = stockRes.data as StockHistory[]
    const hadStockCursor = Boolean(cursors.lastStockHistoryCreatedAt)
    let nextStockCursor = cursors.lastStockHistoryCreatedAt
    for (const s of newEntries) {
      nextStockCursor = maxIso(nextStockCursor, s.created_at)
    }
    cursors.lastStockHistoryCreatedAt = nextStockCursor

    if (newEntries.length > 0) {
      if (hadStockCursor) {
        const existing = await localDb.listStockHistory(storeId)
        const byId = new Map<string, StockHistory>(existing.map((e) => [e.id, e]))
        for (const s of newEntries) byId.set(s.id, s)
        const merged = Array.from(byId.values()).sort((a, b) =>
          (b.created_at ?? "").localeCompare(a.created_at ?? "")
        )
        await localDb.replaceStockHistory(storeId, merged)
      } else {
        await localDb.replaceStockHistory(storeId, newEntries)
      }
      result.pulledStockHistory = newEntries.length
    }
  }

  // ── TAHAP 5: Notifikasi (INKREMENTAL via created_at) & Langganan Toko ──
  const notifQuery = cursors.lastNotificationCreatedAt
    ? supabase
        .from("notifications")
        .select("*")
        .eq("store_id", storeId)
        .gt("created_at", cursors.lastNotificationCreatedAt)
        .order("created_at", { ascending: true })
        .limit(DELTA_NOTIF_LIMIT)
    : supabase
        .from("notifications")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false })
        .limit(INITIAL_NOTIF_LIMIT)

  const [notifRes, subRes] = await Promise.all([
    notifQuery,
    shouldPullMaster
      ? supabase
          .from("subscriptions")
          .select("*, plan:subscription_plans(*)")
          .eq("store_id", storeId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ])

  if (notifRes.error) {
    result.errors.push(`notifications: ${notifRes.error.message}`)
  } else if (Array.isArray(notifRes.data)) {
    const newNotifs = notifRes.data as Array<{ id: string; created_at?: string | null }>
    let nextNotifCursor = cursors.lastNotificationCreatedAt
    for (const n of newNotifs) {
      nextNotifCursor = maxIso(nextNotifCursor, n.created_at)
    }
    cursors.lastNotificationCreatedAt = nextNotifCursor

    if (newNotifs.length > 0) {
      const existing =
        localDb.readStoreScopedJson<Array<{ id: string; created_at?: string | null }>>(
          "db_notifications",
          storeId
        ) ?? []
      const byId = new Map(existing.map((n) => [n.id, n]))
      for (const n of newNotifs) byId.set(n.id, n)
      const merged = Array.from(byId.values()).sort((a, b) =>
        (b.created_at ?? "").localeCompare(a.created_at ?? "")
      )
      localDb.writeStoreScopedJson("db_notifications", storeId, merged)
      result.pulledNotifications = newNotifs.length
    }
  }

  if (subRes.error) {
    result.errors.push(`subscriptions: ${subRes.error.message}`)
  } else if (subRes.data) {
    localDb.writeStoreScopedJson("db_subscription", storeId, subRes.data)
    result.pulledSubscription = 1
  }

  writeCursors(storeId, cursors)
  return result
}

/**
 * Muat transaksi lama secara on-demand (berguna untuk toko besar seperti Eatstedi
 * dengan puluhan ribu transaksi agar tidak membebani egress saat sync awal).
 */
export async function pullOlderTransactions(
  storeId: UUID,
  beforeCreatedAt: string,
  limit = 100
): Promise<{ pulled: number; hasMore: boolean; error?: string }> {
  const supabase = getSupabaseClient()
  if (!supabase || !isValidUuid(storeId)) {
    return { pulled: 0, hasMore: false, error: "Supabase belum dikonfigurasi" }
  }

  const { data, error } = await supabase
    .from("transactions")
    .select("*, transaction_items(*)")
    .eq("store_id", storeId)
    .lt("created_at", beforeCreatedAt)
    .order("created_at", { ascending: false })
    .limit(limit)

  if (error) {
    return { pulled: 0, hasMore: false, error: error.message }
  }

  const rows = Array.isArray(data) ? data : []
  for (const raw of rows) {
    const { transaction_items, ...tx } = raw as Transaction & {
      transaction_items?: TransactionItem[]
    }
    await localDb.upsertPulledTransaction(
      tx as Transaction,
      Array.isArray(transaction_items) ? transaction_items : []
    )
  }

  return { pulled: rows.length, hasMore: rows.length === limit }
}

/**
 * Jalankan siklus sinkronisasi penuh: Push Outbox -> Pull Master Data.
 */
function emptySyncResult(
  startedAt: string,
  skippedReason: SyncRunResult["skippedReason"]
): SyncRunResult {
  return {
    startedAt,
    finishedAt: new Date().toISOString(),
    pushed: 0,
    failed: 0,
    pulledStores: 0,
    pulledCategories: 0,
    pulledProducts: 0,
    pulledTransactions: 0,
    pulledStockHistory: 0,
    pulledMembers: 0,
    pulledCustomers: 0,
    pulledDiscounts: 0,
    pulledVouchers: 0,
    pulledTables: 0,
    pulledReservations: 0,
    pulledNotifications: 0,
    pulledSubscription: 0,
    errors: [],
    skippedReason,
  }
}

export async function runFullSync(
  storeId: UUID,
  options: SyncOptions = {}
): Promise<SyncRunResult> {
  const startedAt = new Date().toISOString()

  if (activeSyncPromise) return emptySyncResult(startedAt, "already_running")
  if (!isSupabaseConfigured()) return emptySyncResult(startedAt, "not_configured")
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return emptySyncResult(startedAt, "offline")
  }

  const supabase = getSupabaseClient()
  const { data: sessionData } = (await supabase?.auth.getSession()) ?? {
    data: { session: null },
  }
  if (!sessionData.session) return emptySyncResult(startedAt, "unauthenticated")

  activeSyncPromise = (async (): Promise<SyncRunResult> => {
    try {
      const pushRes = await pushPendingQueue(50)
      const pullRes = await pullStoreMasterData(storeId, options)
      return {
        startedAt,
        finishedAt: new Date().toISOString(),
        pushed: pushRes.pushed,
        failed: pushRes.failed,
        ...pullRes,
        errors: [...pushRes.errors, ...pullRes.errors],
      }
    } finally {
      activeSyncPromise = null
    }
  })()

  return activeSyncPromise
}

/**
 * Jalankan auto-sync delta saat koneksi kembali online dan secara berkala.
 * Otomatis dilewati saat tab/jendela aplikasi sedang tidak aktif (hidden).
 */
export function startAutoSyncWatcher(
  getStoreId: () => UUID | null,
  intervalMs = DEFAULT_AUTO_SYNC_INTERVAL_MS,
  onSyncComplete?: (result: SyncRunResult) => void
): () => void {
  const trigger = () => {
    if (typeof document !== "undefined" && document.hidden) return
    const storeId = getStoreId()
    if (!storeId) return
    void runFullSync(storeId, { mode: "auto" }).then((res) => {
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
