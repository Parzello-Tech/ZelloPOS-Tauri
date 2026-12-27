/**
 * Local SQLite Repository & Outbox Sync Layer (Offline-First)
 *
 * Saat berjalan di dalam Tauri Native (Desktop/Android), seluruh operasi diarahkan
 * ke SQLite fisik melalui @tauri-apps/plugin-sql (`local-sqlite-driver.ts`).
 * Saat berjalan di browser dev (`vite dev`), fungsi memakai fallback localStorage
 * agar pengembangan UI tetap lancar tanpa error.
 */

import {
  type Category,
  type Customer,
  type Product,
  type StockHistory,
  type Store,
  type Transaction,
  type TransactionItem,
  type UUID,
} from "@/types/database"

export type SyncQueueEntityType =
  | "transaction"
  | "stock_history"
  | "product"
  | "category"
  | "customer"
  | "store"
  | "shift"

export type SyncQueueOperation = "INSERT" | "UPDATE" | "DELETE" | "RPC"
export type SyncQueueStatus = "pending" | "syncing" | "synced" | "failed"

export interface SyncQueueRow {
  id: UUID
  idempotency_key: string
  store_id: UUID | null
  entity_type: SyncQueueEntityType
  entity_id: string
  operation: SyncQueueOperation
  payload_json: string
  status: SyncQueueStatus
  retry_count: number
  max_retries: number
  next_retry_at: string | null
  last_error: string | null
  created_at: string
  updated_at: string
}

export interface LocalShiftRow {
  id: UUID
  store_id: UUID
  cashier_id: UUID | null
  opening_cash: number
  closing_cash_expected: number | null
  closing_cash_actual: number | null
  difference: number | null
  status: "open" | "closed"
  opened_at: string
  closed_at: string | null
  notes: string | null
  synced_at: string | null
}

/** Validasi format UUID v4/standar Postgres */
export function isValidUuid(value: string | null | undefined): value is UUID {
  if (!value) return false
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  )
}

/** Generate UUID v4 standar yang kompatibel di WebView & browser */
export function generateUuid(): UUID {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === "x" ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

/** Deteksi apakah berjalan di dalam WebView Tauri */
export function isTauriRuntime(): boolean {
  return (
    typeof window !== "undefined" &&
    ("__TAURI_INTERNALS__" in window || "__TAURI__" in window)
  )
}

/** Hitung waktu retry berikutnya dengan exponential backoff (maks 30 menit). */
export function computeNextRetryIso(retryCount: number): string {
  const baseSeconds = 5
  const delaySeconds = Math.min(30 * 60, baseSeconds * 2 ** retryCount)
  return new Date(Date.now() + delaySeconds * 1000).toISOString()
}

/** Buat item antrean sync baru dengan idempotency key unik. */
export function createSyncQueueEntry(params: {
  storeId: UUID | null
  entityType: SyncQueueEntityType
  entityId: string
  operation: SyncQueueOperation
  payload: Record<string, unknown>
  maxRetries?: number
}): SyncQueueRow {
  const now = new Date().toISOString()
  const id = generateUuid()
  return {
    id,
    idempotency_key: `${params.entityType}:${params.entityId}:${params.operation}:${id}`,
    store_id: params.storeId,
    entity_type: params.entityType,
    entity_id: params.entityId,
    operation: params.operation,
    payload_json: JSON.stringify(params.payload),
    status: "pending",
    retry_count: 0,
    max_retries: params.maxRetries ?? 5,
    next_retry_at: null,
    last_error: null,
    created_at: now,
    updated_at: now,
  }
}

/** Kontrak antarmuka repositori lokal (diimplementasikan SQLite / Fallback). */
export interface LocalPosRepository {
  init(): Promise<void>
  // Stores & Categories
  listStores(): Promise<Store[]>
  upsertStore(store: Store): Promise<void>
  listCategories(storeId: UUID): Promise<Category[]>
  // Products & Stock
  listProducts(storeId: UUID): Promise<Product[]>
  upsertProduct(product: Product): Promise<void>
  recordStockHistory(entry: StockHistory): Promise<void>
  // Customers
  listCustomers(storeId: UUID): Promise<Customer[]>
  // Transactions (atomik dengan items + pemotongan stok + enqueue sync)
  saveTransactionAtomic(
    tx: Transaction,
    items: TransactionItem[]
  ): Promise<void>
  listTransactions(storeId: UUID): Promise<Transaction[]>
  // Shifts
  getOpenShift(storeId: UUID): Promise<LocalShiftRow | null>
  openShift(storeId: UUID, cashierId: UUID | null, openingCash: number): Promise<LocalShiftRow>
  // Sync Queue (Outbox)
  listPendingSync(limit?: number): Promise<SyncQueueRow[]>
  markSyncResult(
    id: UUID,
    status: SyncQueueStatus,
    errorMessage?: string
  ): Promise<void>
}
