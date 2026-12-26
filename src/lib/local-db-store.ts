/**
 * Implementasi LocalPosRepository persisten untuk koneksi UI <-> Database Lokal.
 *
 * - Menggunakan struktur tabel identik dengan src-tauri/sql/001_initial_schema.sql
 *   dan model data src/types/database.ts.
 * - Saat berjalan di Tauri Native dengan tauri-plugin-sql aktif, adapter ini
 *   dapat diganti langsung dengan driver SQLite fisik tanpa mengubah kode UI.
 */

import {
  createSyncQueueEntry,
  computeNextRetryIso,
  isTauriRuntime,
  type LocalPosRepository,
  type LocalShiftRow,
  type SyncQueueRow,
  type SyncQueueStatus,
} from "@/lib/local-db"
import {
  getSqliteDb,
  sqliteListCategories,
  sqliteListCustomers,
  sqliteListProducts,
  sqliteListStockHistory,
  sqliteListStores,
  sqliteListTransactions,
  sqliteReplaceCategories,
  sqliteReplaceProducts,
  sqliteReplaceStockHistory,
  sqliteSaveTransaction,
  sqliteUpsertStore,
} from "@/lib/local-sqlite-driver"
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

const DB_PREFIX = "tauri-pos-sql:"

function readTable<T>(tableName: string): T[] {
  try {
    const raw = localStorage.getItem(`${DB_PREFIX}${tableName}`)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as T[]) : []
  } catch {
    return []
  }
}

function writeTable<T>(tableName: string, rows: T[]): void {
  try {
    localStorage.setItem(`${DB_PREFIX}${tableName}`, JSON.stringify(rows))
  } catch {
    // Abaikan jika quota storage penuh
  }
}

function upsertById<T extends { id: string }>(tableName: string, row: T): void {
  const rows = readTable<T>(tableName)
  const idx = rows.findIndex((r) => r.id === row.id)
  if (idx >= 0) {
    rows[idx] = row
  } else {
    rows.unshift(row)
  }
  writeTable(tableName, rows)
}

class LocalDbStore implements LocalPosRepository {
  private initialized = false

  async init(): Promise<void> {
    if (this.initialized) return
    this.initialized = true
    try {
      const db = await getSqliteDb()
      if (db && isTauriRuntime()) {
        // Bebaskan kuota localStorage di Tauri Native agar token sesi Supabase Auth
        // tidak gagal disimpan akibat duplikasi tabel besar (transactions, items, dll.)
        for (const legacyTable of [
          "transactions",
          "transaction_items",
          "products",
          "stock_history",
        ]) {
          try {
            localStorage.removeItem(`${DB_PREFIX}${legacyTable}`)
          } catch {
            // Abaikan
          }
        }
      }
      if (!localStorage.getItem(`${DB_PREFIX}meta:schema_version`)) {
        localStorage.setItem(`${DB_PREFIX}meta:schema_version`, "001")
      }
    } catch {
      // Abaikan jika SQLite belum siap atau storage penuh
    }
  }

  // Stores & Categories
  async listStores(): Promise<Store[]> {
    const sqlRows = await sqliteListStores().catch(() => null)
    if (sqlRows) return sqlRows
    return readTable<Store>("stores")
  }

  async upsertPulledStore(store: Store): Promise<void> {
    await sqliteUpsertStore(store).catch(() => undefined)
    upsertById("stores", store)
  }

  async upsertStore(store: Store): Promise<void> {
    await sqliteUpsertStore(store).catch(() => undefined)
    upsertById("stores", store)
    upsertById(
      "sync_queue",
      createSyncQueueEntry({
        storeId: store.id,
        entityType: "store",
        entityId: store.id,
        operation: "UPDATE",
        payload: store as unknown as Record<string, unknown>,
      })
    )
  }

  async listCategories(storeId: UUID): Promise<Category[]> {
    const sqlRows = await sqliteListCategories(storeId).catch(() => null)
    if (sqlRows && sqlRows.length > 0) return sqlRows
    return readTable<Category>("categories").filter(
      (c) => c.store_id === storeId
    )
  }

  async replaceCategoryRows(
    storeId: UUID,
    categories: Category[]
  ): Promise<void> {
    await sqliteReplaceCategories(storeId, categories).catch(() => undefined)
    const others = readTable<Category>("categories").filter(
      (c) => c.store_id !== storeId
    )
    const now = new Date().toISOString()
    const next: Category[] = categories.map((c) => ({
      ...c,
      store_id: storeId,
      created_at: c.created_at ?? now,
    }))
    writeTable("categories", [...others, ...next])
  }

  async replaceCategories(storeId: UUID, names: string[]): Promise<void> {
    const others = readTable<Category>("categories").filter(
      (c) => c.store_id !== storeId
    )
    const existingForStore = readTable<Category>("categories").filter(
      (c) => c.store_id === storeId
    )
    const existingByName = new Map(
      existingForStore.map((c) => [c.name.toLowerCase(), c])
    )
    const now = new Date().toISOString()
    const next: Category[] = names.map((name, idx) => {
      const matched = existingByName.get(name.toLowerCase())
      if (matched) return { ...matched, name }
      return {
        id: `${storeId}-cat-${idx}-${name.toLowerCase().replace(/\s+/g, "-")}`,
        store_id: storeId,
        name,
        created_at: now,
      }
    })
    writeTable("categories", [...others, ...next])
  }

  // Products & Stock
  async listProducts(storeId: UUID): Promise<Product[]> {
    const sqlRows = await sqliteListProducts(storeId).catch(() => null)
    if (sqlRows && sqlRows.length > 0) return sqlRows
    return readTable<Product>("products").filter(
      (p) => !storeId || p.store_id === storeId
    )
  }

  async replaceProducts(storeId: UUID, products: Product[]): Promise<void> {
    const normalized = products.map((p) => ({ ...p, store_id: storeId }))
    await sqliteReplaceProducts(storeId, normalized).catch(() => undefined)
    if (isTauriRuntime()) return
    const others = readTable<Product>("products").filter(
      (p) => p.store_id !== storeId
    )
    writeTable("products", [...others, ...normalized])
  }

  async upsertProduct(product: Product): Promise<void> {
    upsertById("products", product)
    upsertById(
      "sync_queue",
      createSyncQueueEntry({
        storeId: product.store_id,
        entityType: "product",
        entityId: product.id,
        operation: "UPDATE",
        payload: product as unknown as Record<string, unknown>,
      })
    )
  }

  async listStockHistory(storeId: UUID): Promise<StockHistory[]> {
    const sqlRows = await sqliteListStockHistory(storeId).catch(() => null)
    if (sqlRows && sqlRows.length > 0) return sqlRows
    return readTable<StockHistory>("stock_history").filter(
      (s) => s.store_id === storeId
    )
  }

  async recordStockHistory(entry: StockHistory): Promise<void> {
    upsertById("stock_history", entry)
    upsertById(
      "sync_queue",
      createSyncQueueEntry({
        storeId: entry.store_id,
        entityType: "stock_history",
        entityId: entry.id,
        operation: "INSERT",
        payload: entry as unknown as Record<string, unknown>,
      })
    )
  }

  async replaceStockHistory(
    storeId: UUID,
    entries: StockHistory[]
  ): Promise<void> {
    const normalized = entries.map((e) => ({ ...e, store_id: storeId }))
    await sqliteReplaceStockHistory(storeId, normalized).catch(() => undefined)
    if (isTauriRuntime()) return
    const others = readTable<StockHistory>("stock_history").filter(
      (s) => s.store_id !== storeId
    )
    writeTable("stock_history", [...others, ...normalized])
  }

  // Customers
  async listCustomers(storeId: UUID): Promise<Customer[]> {
    const sqlRows = await sqliteListCustomers(storeId).catch(() => null)
    if (sqlRows) return sqlRows
    return readTable<Customer>("customers").filter(
      (c) => c.store_id === storeId
    )
  }

  async upsertPulledTransaction(
    tx: Transaction,
    items: TransactionItem[]
  ): Promise<void> {
    const savedSqlite = await sqliteSaveTransaction(tx, items).catch(() => false)
    if (savedSqlite) return
    upsertById("transactions", tx)
    const allItems = readTable<TransactionItem>("transaction_items").filter(
      (i) => i.transaction_id !== tx.id
    )
    writeTable("transaction_items", [...allItems, ...items])
  }

  // Transactions (atomik: transaksi + items + enqueue outbox)
  async saveTransactionAtomic(
    tx: Transaction,
    items: TransactionItem[]
  ): Promise<void> {
    const savedSqlite = await sqliteSaveTransaction(tx, items).catch(() => false)
    if (!savedSqlite) {
      upsertById("transactions", tx)
      const allItems = readTable<TransactionItem>("transaction_items").filter(
        (i) => i.transaction_id !== tx.id
      )
      writeTable("transaction_items", [...allItems, ...items])
    }
    upsertById(
      "sync_queue",
      createSyncQueueEntry({
        storeId: tx.store_id,
        entityType: "transaction",
        entityId: tx.id,
        operation: "RPC",
        payload: { transaction: tx, items },
      })
    )
  }

  async listTransactions(storeId: UUID): Promise<Transaction[]> {
    const sqlRows = await sqliteListTransactions(storeId).catch(() => null)
    if (sqlRows && sqlRows.length > 0) return sqlRows
    return readTable<Transaction>("transactions").filter(
      (t) => t.store_id === storeId
    )
  }

  async listTransactionItems(transactionId: UUID): Promise<TransactionItem[]> {
    return readTable<TransactionItem>("transaction_items").filter(
      (i) => i.transaction_id === transactionId
    )
  }

  async listTransactionsWithItems(
    storeId: UUID
  ): Promise<{ transaction: Transaction; items: TransactionItem[] }[]> {
    const txs = await this.listTransactions(storeId)
    const allItems = readTable<TransactionItem>("transaction_items")
    return txs.map((transaction) => ({
      transaction,
      items: allItems.filter((i) => i.transaction_id === transaction.id),
    }))
  }

  // Shifts
  async getOpenShift(storeId: UUID): Promise<LocalShiftRow | null> {
    return (
      readTable<LocalShiftRow>("shifts").find(
        (s) => s.store_id === storeId && s.status === "open"
      ) ?? null
    )
  }

  async openShift(
    storeId: UUID,
    cashierId: UUID | null,
    openingCash: number
  ): Promise<LocalShiftRow> {
    const shift: LocalShiftRow = {
      id:
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `shift-${Date.now()}`,
      store_id: storeId,
      cashier_id: cashierId,
      opening_cash: openingCash,
      closing_cash_expected: null,
      closing_cash_actual: null,
      difference: null,
      status: "open",
      opened_at: new Date().toISOString(),
      closed_at: null,
      notes: null,
      synced_at: null,
    }
    upsertById("shifts", shift)
    upsertById(
      "sync_queue",
      createSyncQueueEntry({
        storeId,
        entityType: "shift",
        entityId: shift.id,
        operation: "INSERT",
        payload: shift as unknown as Record<string, unknown>,
      })
    )
    return shift
  }

  // Sync Queue (Outbox)
  async listPendingSync(limit = 50): Promise<SyncQueueRow[]> {
    const nowIso = new Date().toISOString()
    return readTable<SyncQueueRow>("sync_queue")
      .filter(
        (q) =>
          (q.status === "pending" || q.status === "failed") &&
          q.retry_count < q.max_retries &&
          (!q.next_retry_at || q.next_retry_at <= nowIso)
      )
      .slice(0, limit)
  }

  async markSyncResult(
    id: UUID,
    status: SyncQueueStatus,
    errorMessage?: string
  ): Promise<void> {
    const rows = readTable<SyncQueueRow>("sync_queue")
    const idx = rows.findIndex((r) => r.id === id)
    if (idx < 0) return
    const current = rows[idx]
    const nextRetryCount =
      status === "failed" ? current.retry_count + 1 : current.retry_count
    rows[idx] = {
      ...current,
      status,
      retry_count: nextRetryCount,
      next_retry_at:
        status === "failed" ? computeNextRetryIso(nextRetryCount) : null,
      last_error: errorMessage ?? null,
      updated_at: new Date().toISOString(),
    }
    writeTable("sync_queue", rows)
  }

  /** Helper key-value untuk menyimpan tabel UI tambahan terisolasi per toko */
  readStoreScopedJson<T>(key: string, storeId: string): T | null {
    try {
      const raw = localStorage.getItem(`${DB_PREFIX}${storeId}:${key}`)
      return raw ? (JSON.parse(raw) as T) : null
    } catch {
      return null
    }
  }

  writeStoreScopedJson<T>(key: string, storeId: string, value: T): void {
    try {
      localStorage.setItem(
        `${DB_PREFIX}${storeId}:${key}`,
        JSON.stringify(value)
      )
    } catch {
      // Abaikan jika storage penuh
    }
  }
}

export const localDb = new LocalDbStore()
