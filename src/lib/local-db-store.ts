/**
 * Implementasi LocalPosRepository persisten untuk koneksi UI <-> Database Lokal.
 *
 * - Di Tauri Native (Desktop/Android), seluruh tabel inti (stores, users, store_members,
 *   categories, products, stock_history, transactions, transaction_items, customers,
 *   discounts, vouchers, dining_tables, reservations, shifts, sync_queue, local_settings)
 *   disimpan langsung di SQLite fisik (`sqlite:tauri_pos.db`).
 * - Di browser dev (`vite dev`), memakai fallback localStorage yang terstruktur sama.
 */

import {
  computeNextRetryIso,
  createSyncQueueEntry,
  generateUuid,
  isTauriRuntime,
  type LocalPosRepository,
  type LocalShiftRow,
  type SyncQueueEntityType,
  type SyncQueueOperation,
  type SyncQueueRow,
  type SyncQueueStatus,
} from "@/lib/local-db"
import {
  getSqliteDb,
  sqliteBulkSaveTransactions,
  sqliteCountStoreRows,
  sqliteDeleteLocalSetting,
  sqliteDeleteProduct,
  sqliteDeleteStore,
  sqliteDeleteSyncedQueue,
  sqliteEnqueueSync,
  sqliteGetOpenShift,
  sqliteInsertStockHistory,
  sqliteListCategories,
  sqliteListCustomers,
  sqliteListPendingSync,
  sqliteListProducts,
  sqliteListStockHistory,
  sqliteListStoreMembers,
  sqliteListStores,
  sqliteListSyncQueue,
  sqliteListTransactionItems,
  sqliteListTransactions,
  sqliteListTransactionsWithItems,
  sqliteLoadAllLocalSettings,
  sqliteReplaceCategories,
  sqliteReplaceCustomers,
  sqliteReplaceDiscounts,
  sqliteReplaceProducts,
  sqliteReplaceReservations,
  sqliteReplaceStockHistory,
  sqliteReplaceStoreMembers,
  sqliteReplaceTables,
  sqliteReplaceVouchers,
  sqliteSaveShift,
  sqliteSaveTransaction,
  sqliteSetLocalSetting,
  sqliteUpdateSyncResult,
  sqliteUpdateTransactionStatus,
  sqliteUpdateTransactionTransferProof,
  sqliteUpsertProduct,
  sqliteUpsertStore,
  sqliteUpsertUser,
  type RawStoreMemberRow,
} from "@/lib/local-sqlite-driver"
import {
  type AppUser,
  type Category,
  type Customer,
  type DiningTable,
  type Discount,
  type Product,
  type Reservation,
  type StockHistory,
  type Store,
  type Transaction,
  type TransactionItem,
  type UUID,
  type Voucher,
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
  private settingsCache = new Map<string, string>()

  async init(): Promise<void> {
    if (this.initialized) return
    this.initialized = true
    try {
      const db = await getSqliteDb()
      if (db && isTauriRuntime()) {
        // Hydrate cache sinkron untuk local_settings dari SQLite
        const allSettings = await sqliteLoadAllLocalSettings()
        if (allSettings) {
          for (const [k, v] of Object.entries(allSettings)) {
            this.settingsCache.set(k, v)
          }
        }
        // Saat migrasi v2 (setelah perbaikan parser DDL SQLite), reset sync_cursors SEKALI
        // agar seluruh transaksi, riwayat stok, produk, & kategori ditarik ulang ke SQLite fisik.
        const migratedKey = `${DB_PREFIX}meta:sqlite_migrated_v2`
        if (!localStorage.getItem(migratedKey)) {
          const keysToReset: string[] = []
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i)
            if (k && k.endsWith(":sync_cursors")) {
              keysToReset.push(k)
            }
          }
          for (const k of keysToReset) {
            localStorage.removeItem(k)
            const shortKey = k.replace(DB_PREFIX, "")
            this.settingsCache.delete(shortKey)
            await sqliteDeleteLocalSetting(shortKey).catch(() => undefined)
          }
          localStorage.setItem(migratedKey, "1")
        }
        // Bersihkan duplikasi tabel besar dari localStorage agar token sesi Supabase Auth aman
        for (const legacyTable of [
          "transactions",
          "transaction_items",
          "products",
          "stock_history",
          "sync_queue",
          "categories",
          "stores",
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
    } catch (err) {
      console.error("[localDb] init error:", err)
    }
  }

  // ===========================================================================
  // STORES & USERS
  // ===========================================================================

  async listStores(): Promise<Store[]> {
    const sqlRows = await sqliteListStores().catch(() => null)
    if (sqlRows !== null) return sqlRows
    return readTable<Store>("stores").filter((s) => !s.deleted_at)
  }

  async upsertPulledStore(store: Store): Promise<void> {
    await sqliteUpsertStore(store).catch(() => undefined)
    if (isTauriRuntime()) return
    upsertById("stores", store)
  }

  async upsertStore(store: Store): Promise<void> {
    await sqliteUpsertStore(store).catch(() => undefined)
    if (!isTauriRuntime()) {
      upsertById("stores", store)
    }
    await this.enqueueSync({
      storeId: store.id,
      entityType: "store",
      entityId: store.id,
      operation: "UPDATE",
      payload: store as unknown as Record<string, unknown>,
    })
  }

  async deleteStoreLocal(storeId: UUID): Promise<void> {
    await sqliteDeleteStore(storeId).catch(() => undefined)
    if (isTauriRuntime()) return
    const rows = readTable<Store>("stores").filter((s) => s.id !== storeId)
    writeTable("stores", rows)
  }

  async upsertUser(user: AppUser): Promise<void> {
    await sqliteUpsertUser(user).catch(() => undefined)
  }

  async replaceStoreMembers(
    storeId: UUID,
    members: RawStoreMemberRow[]
  ): Promise<void> {
    const saved = await sqliteReplaceStoreMembers(storeId, members).catch(() => false)
    if (!saved) {
      this.writeStoreScopedJson("db_store_members", storeId, members)
    } else {
      this.writeStoreScopedJson("db_store_members", storeId, members)
    }
  }

  async listStoreMembers(storeId: UUID): Promise<RawStoreMemberRow[]> {
    const sqlRows = await sqliteListStoreMembers(storeId).catch(() => null)
    if (sqlRows !== null && sqlRows.length > 0) return sqlRows
    return (
      this.readStoreScopedJson<RawStoreMemberRow[]>("db_store_members", storeId) ??
      []
    )
  }

  // ===========================================================================
  // CATEGORIES
  // ===========================================================================

  async listCategories(storeId: UUID): Promise<Category[]> {
    const sqlRows = await sqliteListCategories(storeId).catch(() => null)
    if (sqlRows !== null) return sqlRows
    return readTable<Category>("categories").filter(
      (c) => c.store_id === storeId
    )
  }

  async replaceCategoryRows(
    storeId: UUID,
    categories: Category[]
  ): Promise<void> {
    await sqliteReplaceCategories(storeId, categories).catch(() => undefined)
    if (isTauriRuntime()) return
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
    const existingForStore = await this.listCategories(storeId)
    const existingByName = new Map(
      existingForStore.map((c) => [c.name.toLowerCase(), c])
    )
    const now = new Date().toISOString()
    const next: Category[] = names.map((name) => {
      const matched = existingByName.get(name.toLowerCase())
      if (matched) return { ...matched, name }
      return {
        id: generateUuid(),
        store_id: storeId,
        name,
        created_at: now,
      }
    })
    await this.replaceCategoryRows(storeId, next)
  }

  // ===========================================================================
  // PRODUCTS & STOCK
  // ===========================================================================

  async listProducts(storeId: UUID): Promise<Product[]> {
    const sqlRows = await sqliteListProducts(storeId).catch(() => null)
    if (sqlRows !== null) return sqlRows
    return readTable<Product>("products").filter(
      (p) => (!storeId || p.store_id === storeId) && !p.deleted_at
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

  async upsertPulledProduct(product: Product): Promise<void> {
    await sqliteUpsertProduct(product).catch(() => undefined)
    if (isTauriRuntime()) return
    upsertById("products", product)
  }

  async upsertProduct(product: Product, operation: SyncQueueOperation = "UPDATE"): Promise<void> {
    await sqliteUpsertProduct(product).catch(() => undefined)
    if (!isTauriRuntime()) {
      upsertById("products", product)
    }
    await this.enqueueSync({
      storeId: product.store_id,
      entityType: "product",
      entityId: product.id,
      operation,
      payload: product as unknown as Record<string, unknown>,
    })
  }

  async deleteProductLocal(productId: UUID): Promise<void> {
    await sqliteDeleteProduct(productId).catch(() => undefined)
    if (isTauriRuntime()) return
    const remaining = readTable<Product>("products").filter((p) => p.id !== productId)
    writeTable("products", remaining)
  }

  async listStockHistory(storeId: UUID): Promise<StockHistory[]> {
    const sqlRows = await sqliteListStockHistory(storeId).catch((err) => {
      console.error("[localDb] listStockHistory SQLite error:", err)
      return null
    })
    if (sqlRows !== null) return sqlRows
    return readTable<StockHistory>("stock_history")
      .filter((s) => s.store_id === storeId)
      .sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""))
  }

  async recordStockHistoryLocalOnly(entry: StockHistory): Promise<void> {
    await sqliteInsertStockHistory(entry).catch(() => undefined)
    if (isTauriRuntime()) return
    upsertById("stock_history", entry)
  }

  async recordStockHistory(entry: StockHistory): Promise<void> {
    await sqliteInsertStockHistory(entry).catch(() => undefined)
    if (!isTauriRuntime()) {
      upsertById("stock_history", entry)
    }
    await this.enqueueSync({
      storeId: entry.store_id,
      entityType: "stock_history",
      entityId: entry.id,
      operation: "INSERT",
      payload: entry as unknown as Record<string, unknown>,
    })
  }

  async replaceStockHistory(
    storeId: UUID,
    entries: StockHistory[]
  ): Promise<boolean> {
    const normalized = entries.map((e) => ({ ...e, store_id: storeId }))
    let sqliteOk = true
    if (isTauriRuntime()) {
      sqliteOk = await sqliteReplaceStockHistory(storeId, normalized)
        .then(() => true)
        .catch((err) => {
          console.error("[localDb] replaceStockHistory SQLite error:", err)
          return false
        })
      return sqliteOk
    }
    const others = readTable<StockHistory>("stock_history").filter(
      (s) => s.store_id !== storeId
    )
    writeTable("stock_history", [...others, ...normalized])
    return true
  }

  // ===========================================================================
  // CUSTOMERS, DISCOUNTS, VOUCHERS, TABLES, RESERVATIONS
  // ===========================================================================

  async listCustomers(storeId: UUID): Promise<Customer[]> {
    const sqlRows = await sqliteListCustomers(storeId).catch(() => null)
    if (sqlRows !== null) return sqlRows
    return readTable<Customer>("customers").filter(
      (c) => c.store_id === storeId
    )
  }

  async replaceCustomers(storeId: UUID, rows: Customer[]): Promise<void> {
    const ok = await sqliteReplaceCustomers(storeId, rows).catch(() => false)
    if (!ok) {
      const others = readTable<Customer>("customers").filter((c) => c.store_id !== storeId)
      writeTable("customers", [...others, ...rows])
    }
    this.writeStoreScopedJson("db_customers", storeId, rows)
  }

  async replaceDiscounts(storeId: UUID, rows: Discount[]): Promise<void> {
    await sqliteReplaceDiscounts(storeId, rows).catch(() => false)
    this.writeStoreScopedJson("db_discounts", storeId, rows)
  }

  async replaceVouchers(storeId: UUID, rows: Voucher[]): Promise<void> {
    await sqliteReplaceVouchers(storeId, rows).catch(() => false)
    this.writeStoreScopedJson("db_vouchers", storeId, rows)
  }

  async replaceTables(storeId: UUID, rows: DiningTable[]): Promise<void> {
    await sqliteReplaceTables(storeId, rows).catch(() => false)
    this.writeStoreScopedJson("db_tables", storeId, rows)
  }

  async replaceReservations(storeId: UUID, rows: Reservation[]): Promise<void> {
    await sqliteReplaceReservations(storeId, rows).catch(() => false)
    this.writeStoreScopedJson("db_reservations", storeId, rows)
  }

  // ===========================================================================
  // TRANSACTIONS
  // ===========================================================================

  async getStoreRowCounts(storeId: UUID): Promise<{
    hasStore: boolean
    categories: number
    products: number
    transactions: number
    stockHistory: number
  }> {
    const sqlCounts = await sqliteCountStoreRows(storeId).catch((err) => {
      console.error("[localDb] sqliteCountStoreRows error:", err)
      return null
    })
    if (sqlCounts !== null) return sqlCounts
    return {
      hasStore: readTable<Store>("stores").some((s) => s.id === storeId),
      categories: readTable<Category>("categories").filter((c) => c.store_id === storeId).length,
      products: readTable<Product>("products").filter((p) => p.store_id === storeId && !p.deleted_at).length,
      transactions: readTable<Transaction>("transactions").filter((t) => t.store_id === storeId).length,
      stockHistory: readTable<StockHistory>("stock_history").filter((s) => s.store_id === storeId).length,
    }
  }

  async bulkUpsertPulledTransactions(
    storeId: UUID,
    batch: { transaction: Transaction; items: TransactionItem[] }[]
  ): Promise<boolean> {
    if (batch.length === 0) return true
    const savedSqlite = await sqliteBulkSaveTransactions(storeId, batch).catch(
      (err) => {
        console.error("[localDb] bulkUpsertPulledTransactions SQLite error:", err)
        return false
      }
    )
    if (savedSqlite) return true
    if (isTauriRuntime()) return false

    const txRows = readTable<Transaction>("transactions")
    const txMap = new Map(txRows.map((t) => [t.id, t]))
    const touchedTxIds = new Set<string>()
    const newItems: TransactionItem[] = []
    for (const { transaction, items } of batch) {
      txMap.set(transaction.id, transaction)
      touchedTxIds.add(transaction.id)
      newItems.push(...items)
    }
    writeTable("transactions", Array.from(txMap.values()))
    const keptItems = readTable<TransactionItem>("transaction_items").filter(
      (i) => !i.transaction_id || !touchedTxIds.has(i.transaction_id)
    )
    writeTable("transaction_items", [...keptItems, ...newItems])
    return true
  }

  async upsertPulledTransaction(
    tx: Transaction,
    items: TransactionItem[]
  ): Promise<boolean> {
    const savedSqlite = await sqliteSaveTransaction(tx, items).catch((err) => {
      console.error("[localDb] upsertPulledTransaction SQLite error:", tx.id, err)
      return false
    })
    if (savedSqlite) return true
    if (isTauriRuntime()) return false
    upsertById("transactions", tx)
    const allItems = readTable<TransactionItem>("transaction_items").filter(
      (i) => i.transaction_id !== tx.id
    )
    writeTable("transaction_items", [...allItems, ...items])
    return true
  }

  async saveTransactionAtomic(
    tx: Transaction,
    items: TransactionItem[]
  ): Promise<void> {
    const savedSqlite = await sqliteSaveTransaction(tx, items).catch(() => false)
    if (!savedSqlite && !isTauriRuntime()) {
      upsertById("transactions", tx)
      const allItems = readTable<TransactionItem>("transaction_items").filter(
        (i) => i.transaction_id !== tx.id
      )
      writeTable("transaction_items", [...allItems, ...items])
    }
    await this.enqueueSync({
      storeId: tx.store_id,
      entityType: "transaction",
      entityId: tx.id,
      operation: "RPC",
      payload: { transaction: tx, items },
    })
  }

  async updateTransactionStatus(
    storeId: UUID,
    transactionId: UUID,
    status: Transaction["status"],
    notes?: string | null,
    enqueueCloudUpdate = true
  ): Promise<void> {
    const updated = await sqliteUpdateTransactionStatus(
      transactionId,
      status,
      notes
    ).catch(() => false)
    if (!updated && !isTauriRuntime()) {
      const rows = readTable<Transaction>("transactions")
      const idx = rows.findIndex((t) => t.id === transactionId)
      if (idx >= 0) {
        rows[idx] = {
          ...rows[idx],
          status,
          ...(notes !== undefined ? { notes } : {}),
        }
        writeTable("transactions", rows)
      }
    }
    if (enqueueCloudUpdate) {
      await this.enqueueSync({
        storeId,
        entityType: "transaction",
        entityId: transactionId,
        operation: "UPDATE",
        payload: {
          id: transactionId,
          status,
          ...(notes !== undefined ? { notes } : {}),
        },
      })
    }
  }

  async updateTransactionTransferProof(
    storeId: UUID,
    transactionId: UUID,
    transferProofUrl: string | null,
    previousTransferProofUrl?: string | null,
    enqueueCloudUpdate = true
  ): Promise<void> {
    const updated = await sqliteUpdateTransactionTransferProof(
      transactionId,
      transferProofUrl
    ).catch(() => false)
    if (!updated && !isTauriRuntime()) {
      const rows = readTable<Transaction>("transactions")
      const idx = rows.findIndex((t) => t.id === transactionId)
      if (idx >= 0) {
        rows[idx] = { ...rows[idx], transfer_proof_url: transferProofUrl }
        writeTable("transactions", rows)
      }
    }
    if (enqueueCloudUpdate) {
      await this.enqueueSync({
        storeId,
        entityType: "transaction",
        entityId: transactionId,
        operation: "UPDATE",
        payload: {
          id: transactionId,
          transfer_proof_url: transferProofUrl,
          ...(previousTransferProofUrl &&
          previousTransferProofUrl !== transferProofUrl
            ? { previous_transfer_proof_url: previousTransferProofUrl }
            : {}),
        },
      })
    }
  }

  async listTransactions(
    storeId: UUID,
    options?: { limit?: number; offset?: number }
  ): Promise<Transaction[]> {
    const sqlRows = await sqliteListTransactions(storeId, options).catch((err) => {
      console.error("[localDb] listTransactions SQLite error:", err)
      return null
    })
    if (sqlRows !== null) return sqlRows
    const sorted = readTable<Transaction>("transactions")
      .filter((t) => t.store_id === storeId)
      .sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""))
    if (typeof options?.limit === "number" && options.limit > 0) {
      const start = Math.max(0, options.offset ?? 0)
      return sorted.slice(start, start + options.limit)
    }
    return sorted
  }

  async listTransactionItems(transactionId: UUID): Promise<TransactionItem[]> {
    const sqlRows = await sqliteListTransactionItems(transactionId).catch((err) => {
      console.error("[localDb] listTransactionItems SQLite error:", err)
      return null
    })
    if (sqlRows !== null) return sqlRows
    return readTable<TransactionItem>("transaction_items").filter(
      (i) => i.transaction_id === transactionId
    )
  }

  async listTransactionsWithItems(
    storeId: UUID,
    options?: { limit?: number; offset?: number }
  ): Promise<{ transaction: Transaction; items: TransactionItem[] }[]> {
    const sqlRows = await sqliteListTransactionsWithItems(storeId, options).catch((err) => {
      console.error("[localDb] listTransactionsWithItems SQLite error:", err)
      return null
    })
    if (sqlRows !== null) return sqlRows
    const txs = await this.listTransactions(storeId, options)
    const allItems = readTable<TransactionItem>("transaction_items")
    return txs.map((transaction) => ({
      transaction,
      items: allItems.filter((i) => i.transaction_id === transaction.id),
    }))
  }

  // ===========================================================================
  // SHIFTS
  // ===========================================================================

  async getOpenShift(storeId: UUID): Promise<LocalShiftRow | null> {
    const sqlRow = await sqliteGetOpenShift(storeId).catch(() => null)
    if (sqlRow) return sqlRow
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
      id: generateUuid(),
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
    const saved = await sqliteSaveShift(shift).catch(() => false)
    if (!saved && !isTauriRuntime()) {
      upsertById("shifts", shift)
    }
    await this.enqueueSync({
      storeId,
      entityType: "shift",
      entityId: shift.id,
      operation: "INSERT",
      payload: shift as unknown as Record<string, unknown>,
    })
    return shift
  }

  // ===========================================================================
  // SYNC QUEUE (Outbox TUNGGAL — tidak ada dual queue!)
  // ===========================================================================

  async enqueueSync(params: {
    storeId: UUID | null
    entityType: SyncQueueEntityType
    entityId: string
    operation: SyncQueueOperation
    payload: Record<string, unknown>
    maxRetries?: number
  }): Promise<SyncQueueRow> {
    const entry = createSyncQueueEntry(params)
    const saved = await sqliteEnqueueSync(entry).catch(() => false)
    if (!saved && !isTauriRuntime()) {
      upsertById("sync_queue", entry)
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("tauri-pos-sync-queue-changed"))
      window.dispatchEvent(new CustomEvent("tauri-pos-sync-enqueued"))
    }
    return entry
  }

  async listSyncQueue(storeId?: UUID | null): Promise<SyncQueueRow[]> {
    const sqlRows = await sqliteListSyncQueue(storeId).catch(() => null)
    if (sqlRows !== null) return sqlRows
    const all = readTable<SyncQueueRow>("sync_queue")
    return storeId
      ? all.filter((q) => !q.store_id || q.store_id === storeId)
      : all
  }

  async listPendingSync(
    limit = 50,
    forceIncludeBackoff = false
  ): Promise<SyncQueueRow[]> {
    const sqlRows = await sqliteListPendingSync(limit, forceIncludeBackoff).catch(
      () => null
    )
    if (sqlRows !== null) return sqlRows
    const nowIso = new Date().toISOString()
    return readTable<SyncQueueRow>("sync_queue")
      .filter((q) => {
        if (q.status !== "pending" && q.status !== "failed") return false
        if (forceIncludeBackoff) return true
        return (
          q.retry_count < q.max_retries &&
          (!q.next_retry_at || q.next_retry_at <= nowIso)
        )
      })
      .slice(0, limit)
  }

  async markSyncResult(
    id: UUID,
    status: SyncQueueStatus,
    errorMessage?: string
  ): Promise<void> {
    const existingList = await this.listSyncQueue()
    const current = existingList.find((r) => r.id === id)
    if (!current) return

    const nextRetryCount =
      status === "failed" ? current.retry_count + 1 : current.retry_count
    const nextRetryAt =
      status === "failed" ? computeNextRetryIso(nextRetryCount) : null
    const nextError = errorMessage ?? null

    const ok = await sqliteUpdateSyncResult(
      id,
      status,
      nextRetryCount,
      nextRetryAt,
      nextError
    ).catch(() => false)

    if (!ok && !isTauriRuntime()) {
      const rows = readTable<SyncQueueRow>("sync_queue")
      const idx = rows.findIndex((r) => r.id === id)
      if (idx >= 0) {
        rows[idx] = {
          ...rows[idx],
          status,
          retry_count: nextRetryCount,
          next_retry_at: nextRetryAt,
          last_error: nextError,
          updated_at: new Date().toISOString(),
        }
        writeTable("sync_queue", rows)
      }
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("tauri-pos-sync-queue-changed"))
    }
  }

  async deleteSyncedQueue(storeId?: UUID | null): Promise<number> {
    const count = await sqliteDeleteSyncedQueue(storeId).catch(() => null)
    if (count !== null) {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("tauri-pos-sync-queue-changed"))
      }
      return count
    }
    const all = readTable<SyncQueueRow>("sync_queue")
    const remaining = all.filter((q) => {
      if (q.status !== "synced") return true
      if (storeId && q.store_id && q.store_id !== storeId) return true
      return false
    })
    const removed = all.length - remaining.length
    writeTable("sync_queue", remaining)
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("tauri-pos-sync-queue-changed"))
    }
    return removed
  }

  // ===========================================================================
  // STORE-SCOPED SETTINGS (Sinkron cache + SQLite local_settings)
  // ===========================================================================

  readStoreScopedJson<T>(key: string, storeId: string): T | null {
    const fullKey = `${storeId}:${key}`
    if (this.settingsCache.has(fullKey)) {
      try {
        return JSON.parse(this.settingsCache.get(fullKey)!) as T
      } catch {
        return null
      }
    }
    try {
      const raw = localStorage.getItem(`${DB_PREFIX}${fullKey}`)
      return raw ? (JSON.parse(raw) as T) : null
    } catch {
      return null
    }
  }

  writeStoreScopedJson<T>(key: string, storeId: string, value: T): void {
    const fullKey = `${storeId}:${key}`
    const serialized = JSON.stringify(value)
    this.settingsCache.set(fullKey, serialized)
    if (isTauriRuntime()) {
      void sqliteSetLocalSetting(fullKey, serialized).catch(() => undefined)
    }
    try {
      localStorage.setItem(`${DB_PREFIX}${fullKey}`, serialized)
    } catch {
      // Abaikan jika storage penuh
    }
  }

  deleteStoreScopedJson(key: string, storeId: string): void {
    const fullKey = `${storeId}:${key}`
    this.settingsCache.delete(fullKey)
    if (isTauriRuntime()) {
      void sqliteDeleteLocalSetting(fullKey).catch(() => undefined)
    }
    try {
      localStorage.removeItem(`${DB_PREFIX}${fullKey}`)
    } catch {
      // Abaikan
    }
  }
}

export const localDb = new LocalDbStore()
