/**
 * Bidirectional Sync Engine: Local SQLite (localDb) <-> Supabase (nolawradcdkemdyumoqs)
 *
 * Prinsip:
 * 1. Push Outbox dulu (anti-duplikasi via idempotency_key & RPC sync_pos_transaction).
 * 2. Pull Master Data terbaru (stores, categories, products, members, customers, promo, dll.)
 *    langsung ke tabel SQLite asli.
 * 3. Exponential backoff otomatis saat gagal / offline.
 * 4. Guard anti-concurrent run agar dua worker tidak berjalan bersamaan.
 */

import { invalidateAnalyticsCache } from "@/lib/analytics-service"
import { isValidUuid, type SyncQueueRow } from "@/lib/local-db"
import { localDb } from "@/lib/local-db-store"
import { type RawStoreMemberRow } from "@/lib/local-sqlite-driver"
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase-client"
import {
  deleteImageAssetByUrl,
  uploadImageAsset,
} from "@/lib/supabase-storage"
import {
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

async function pushSingleOutboxItem(row: SyncQueueRow): Promise<void> {
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error("Supabase belum dikonfigurasi")

  const payload = JSON.parse(row.payload_json) as Record<string, unknown>

  switch (row.entity_type) {
    case "transaction": {
      if (row.operation === "UPDATE") {
        const txId = String(payload.id ?? row.entity_id)
        const patch: Record<string, unknown> = {}
        if (payload.status !== undefined) patch.status = payload.status
        if (payload.notes !== undefined) patch.notes = payload.notes
        if (payload.transfer_proof_url !== undefined) {
          let proofUrl =
            typeof payload.transfer_proof_url === "string"
              ? payload.transfer_proof_url
              : null
          if (proofUrl && proofUrl.startsWith("data:image/")) {
            try {
              const res = await fetch(proofUrl)
              const blob = await res.blob()
              const ext = blob.type.includes("png") ? "png" : "jpg"
              const file = new File([blob], `proof-${txId}.${ext}`, {
                type: blob.type || "image/jpeg",
              })
              const uploaded = await uploadImageAsset({
                bucket: "store-assets",
                file,
                folder: row.store_id
                  ? `transfer-proofs/${row.store_id}`
                  : "transfer-proofs",
                fileName: `proof-${txId}.${ext}`,
                upsert: true,
              })
              if (uploaded.uploadedToCloud) {
                proofUrl = uploaded.url
                if (row.store_id) {
                  await localDb.updateTransactionTransferProof(
                    row.store_id,
                    txId,
                    proofUrl,
                    null,
                    false
                  )
                }
              }
            } catch {
              // Jangan blokir sinkronisasi transaksi bila upload bukti gagal
            }
          }
          patch.transfer_proof_url = proofUrl
        }
        const { error } = await supabase
          .from("transactions")
          .update(patch)
          .eq("id", txId)
        if (error) throw new Error(error.message)
        // Hapus file bukti transfer lama dari bucket jika dihapus atau diganti
        const prevProofUrl =
          typeof payload.previous_transfer_proof_url === "string"
            ? payload.previous_transfer_proof_url
            : null
        if (prevProofUrl && prevProofUrl !== patch.transfer_proof_url) {
          void deleteImageAssetByUrl(prevProofUrl, "store-assets")
        }
        return
      }

      const tx = payload.transaction as Transaction | undefined
      const items = (payload.items as TransactionItem[] | undefined) ?? []
      if (!tx) throw new Error("Payload transaksi tidak valid")

      // Jika ada bukti transfer masih berupa Data URL lokal, unggah dulu ke Supabase Storage
      let resolvedTransferProof =
        typeof tx.transfer_proof_url === "string"
          ? tx.transfer_proof_url
          : null
      if (resolvedTransferProof && resolvedTransferProof.startsWith("data:image/")) {
        try {
          const res = await fetch(resolvedTransferProof)
          const blob = await res.blob()
          const ext = blob.type.includes("png") ? "png" : "jpg"
          const file = new File([blob], `proof-${tx.id}.${ext}`, {
            type: blob.type || "image/jpeg",
          })
          const uploaded = await uploadImageAsset({
            bucket: "store-assets",
            file,
            folder: tx.store_id
              ? `transfer-proofs/${tx.store_id}`
              : "transfer-proofs",
            fileName: `proof-${tx.id}.${ext}`,
            upsert: true,
          })
          if (uploaded.uploadedToCloud) {
            resolvedTransferProof = uploaded.url
            if (tx.store_id) {
              await localDb.updateTransactionTransferProof(
                tx.store_id,
                tx.id,
                resolvedTransferProof,
                null,
                false
              )
            }
          }
        } catch {
          // Jangan blokir sinkronisasi transaksi bila upload bukti gagal
        }
      }

      // Titipkan metadata tambahan (_local_id, _notes, _customer_id, _created_at)
      // melalui p_voucher_info agar signature RPC tetap kompatibel 12 parameter
      const enrichedVoucherInfo: Record<string, unknown> = {
        ...(tx.voucher_info ?? {}),
        ...(tx.local_id ? { _local_id: tx.local_id } : {}),
        ...(tx.notes ? { _notes: tx.notes } : {}),
        ...(isValidUuid(tx.customer_id) ? { _customer_id: tx.customer_id } : {}),
        ...(tx.created_at ? { _created_at: tx.created_at } : {}),
      }

      const { data, error } = await supabase.rpc("sync_pos_transaction", {
        p_transaction_id: tx.id,
        p_store_id: tx.store_id,
        p_cashier_id: isValidUuid(tx.cashier_id) ? tx.cashier_id : null,
        p_total_amount: tx.total_amount,
        p_payment_method: tx.payment_method ?? "Tunai",
        p_discount_total: tx.discount_total ?? 0,
        p_voucher_info: enrichedVoucherInfo,
        p_table_id: isValidUuid(tx.table_id) ? tx.table_id : null,
        p_items: items,
        p_status: tx.status ?? "Berhasil",
        p_cash_paid: tx.cash_paid ?? tx.total_amount,
        p_change_amount: tx.change_amount ?? 0,
      })
      if (error) throw new Error(error.message)
      const rpcRes = data as { success?: boolean; error?: string } | null
      if (rpcRes && rpcRes.success === false) {
        throw new Error(rpcRes.error || "RPC sync_pos_transaction gagal")
      }
      // Simpan kolom khusus (tax_amount, tax_rate, tax_mode, transfer_proof_url) langsung di public.transactions
      const extraPatch: Record<string, unknown> = {
        tax_amount: tx.tax_amount ?? 0,
        tax_rate: tx.tax_rate ?? 0,
        tax_mode: tx.tax_mode ?? "exclusive",
        ...(resolvedTransferProof
          ? { transfer_proof_url: resolvedTransferProof }
          : {}),
      }
      await supabase
        .from("transactions")
        .update(extraPatch)
        .eq("id", tx.id)
      return
    }

    case "product": {
      if (row.operation === "DELETE") {
        const deletedAt =
          typeof payload.deleted_at === "string"
            ? payload.deleted_at
            : new Date().toISOString()
        const { error } = await supabase
          .from("products")
          .update({ deleted_at: deletedAt, updated_at: new Date().toISOString() })
          .eq("id", row.entity_id)
        if (error) throw new Error(error.message)
        return
      }
      // Bersihkan field lokal / legacy yang tidak boleh gagal
      const { modal_price: _m, ...cleanPayload } = payload
      const { error } = await supabase
        .from("products")
        .upsert(cleanPayload, { onConflict: "id" })
      if (error) throw new Error(error.message)
      return
    }

    case "category": {
      if (row.operation === "DELETE") {
        const { error: clearErr } = await supabase
          .from("products")
          .update({
            category_id: null,
            category: "Umum",
            updated_at: new Date().toISOString(),
          })
          .eq("category_id", row.entity_id)
        if (clearErr) throw new Error(clearErr.message)
        const { error } = await supabase
          .from("categories")
          .delete()
          .eq("id", row.entity_id)
        if (error) throw new Error(error.message)
        return
      }
      const { error } = await supabase
        .from("categories")
        .upsert(payload, { onConflict: "id" })
      if (error) throw new Error(error.message)
      return
    }

    case "stock_history": {
      // Buang kolom khusus lokal (`local_note`) yang tidak ada di Supabase
      const { local_note: _ln, synced_at: _sa, ...cleanPayload } = payload
      const { error } = await supabase
        .from("stock_history")
        .upsert(cleanPayload, { onConflict: "id" })
      if (error) throw new Error(error.message)
      return
    }

    case "store": {
      const { synced_at: _sa, ...cleanPayload } = payload
      const { error } = await supabase
        .from("stores")
        .upsert(cleanPayload, { onConflict: "id" })
      if (error) throw new Error(error.message)
      return
    }

    case "customer": {
      const { synced_at: _sa, ...cleanPayload } = payload
      const { error } = await supabase
        .from("customers")
        .upsert(cleanPayload, { onConflict: "id" })
      if (error) throw new Error(error.message)
      return
    }

    case "shift": {
      // Tabel shifts saat ini bersifat lokal (belum ada di Supabase)
      return
    }
  }
}

/**
 * Push satu item spesifik dari antrean outbox ke Supabase (dipakai tombol Retry satuan).
 */
export async function pushSingleOutboxItemById(
  id: UUID
): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: "Supabase belum dikonfigurasi." }
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return { success: false, error: "Koneksi sedang offline." }
  }
  const all = await localDb.listSyncQueue()
  const target = all.find((q) => q.id === id)
  if (!target) {
    return { success: false, error: "Item antrean tidak ditemukan." }
  }

  try {
    await localDb.markSyncResult(target.id, "syncing")
    await pushSingleOutboxItem(target)
    await localDb.markSyncResult(target.id, "synced")
    return { success: true }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    await localDb.markSyncResult(target.id, "failed", msg)
    return { success: false, error: msg }
  }
}

export async function pushPendingQueue(
  limit = 50,
  forceIncludeBackoff = false
): Promise<{
  pushed: number
  failed: number
  errors: string[]
}> {
  const pending = await localDb.listPendingSync(limit, forceIncludeBackoff)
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
  /** "auto" melakukan delta sync & throttle master data; "manual" memaksa refresh penuh master & push semua retry */
  mode?: "auto" | "manual"
  /** Paksa tarik ulang master data walau belum melewati interval throttle */
  forceMaster?: boolean
}

export interface SyncCursors {
  lastSyncedAt: string | null
  lastMasterPullAt: string | null
  lastProductsUpdatedAt: string | null
  lastTransactionCreatedAt: string | null
  lastStockHistoryCreatedAt: string | null
  lastNotificationCreatedAt: string | null
  /** Checkpoint keyset terlama yang sudah tersimpan di SQLite (untuk resume backfill hemat egress) */
  oldestLoadedTxAt: string | null
  /** True jika seluruh riwayat transaksi dari Supabase sudah tersimpan di SQLite */
  allHistoryLoaded: boolean
  /** Estimasi total baris transaksi di Supabase (via HEAD count, 0 egress baris) */
  remoteTxTotal: number | null
}

/** Kolom ramping agar egress PostgREST jauh lebih hemat dibanding select("*") */
const TX_SLIM_SELECT =
  "id,local_id,store_id,cashier_id,table_id,customer_id,total_amount,discount_total,voucher_info,payment_method,cash_paid,change_amount,status,notes,tax_amount,tax_rate,tax_mode,transfer_proof_url,created_at,transaction_items(id,transaction_id,product_id,product_name,product_sku,unit_price,cost_price,quantity,subtotal,selected_variants,discount_applied,notes,status)"

const DEFAULT_MASTER_THROTTLE_MS = 15 * 60 * 1000 // 15 menit
const DEFAULT_AUTO_SYNC_INTERVAL_MS = 3 * 60 * 1000 // 3 menit
const INITIAL_TX_LIMIT = 200
const DELTA_TX_LIMIT = 200
const BULK_TX_BATCH_SIZE = 500
const INITIAL_STOCK_LIMIT = 150
const DELTA_STOCK_LIMIT = 200
const INITIAL_NOTIF_LIMIT = 50
const DELTA_NOTIF_LIMIT = 100
const INITIAL_RESERVATION_LIMIT = 100

export function readSyncCursors(storeId: UUID): SyncCursors {
  const saved = localDb.readStoreScopedJson<Partial<SyncCursors>>(
    "sync_cursors",
    storeId
  )
  return {
    lastSyncedAt: saved?.lastSyncedAt ?? null,
    lastMasterPullAt: saved?.lastMasterPullAt ?? null,
    lastProductsUpdatedAt: saved?.lastProductsUpdatedAt ?? null,
    lastTransactionCreatedAt: saved?.lastTransactionCreatedAt ?? null,
    lastStockHistoryCreatedAt: saved?.lastStockHistoryCreatedAt ?? null,
    lastNotificationCreatedAt: saved?.lastNotificationCreatedAt ?? null,
    oldestLoadedTxAt: saved?.oldestLoadedTxAt ?? null,
    allHistoryLoaded: Boolean(saved?.allHistoryLoaded),
    remoteTxTotal:
      typeof saved?.remoteTxTotal === "number" ? saved.remoteTxTotal : null,
  }
}

function minIso(a: string | null, b: string | null | undefined): string | null {
  if (!b) return a
  if (!a) return b
  return b < a ? b : a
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
  const cursors = readSyncCursors(storeId)
  const localCounts = await localDb.getStoreRowCounts(storeId)
  const nowMs = Date.now()
  const lastMasterMs = cursors.lastMasterPullAt
    ? Date.parse(cursors.lastMasterPullAt)
    : 0
  // Auto-heal: jika tabel lokal masih kosong (mis. setelah migrasi SQLite baru),
  // paksa tarik ulang master data & abaikan delta cursor yang basi!
  const shouldPullMaster =
    mode === "manual" ||
    Boolean(options.forceMaster) ||
    !localCounts.hasStore ||
    localCounts.categories === 0 ||
    !cursors.lastMasterPullAt ||
    nowMs - lastMasterMs >= DEFAULT_MASTER_THROTTLE_MS

  // Lindungi entitas lokal yang masih memiliki antrean sync pending/failed agar tidak tertimpa pull
  const pendingOutbox = await localDb.listPendingSync(200, true)
  const dirtyProductIds = new Set(
    pendingOutbox
      .filter((q) => q.entity_type === "product" && q.store_id === storeId)
      .map((q) => q.entity_id)
  )

  const categoryNameById = new Map<string, string>()

  // ── TAHAP 1: Profil Toko, Staf (store_members), & Kategori ──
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
      await localDb.replaceStoreMembers(
        storeId,
        memberRes.data as RawStoreMemberRow[]
      )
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
    localCounts.products > 0 &&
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
          if (dirtyProductIds.has(p.id)) continue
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
      const existing = await localDb.listProducts(storeId)
      const localDirtyMap = new Map(
        existing.filter((p) => dirtyProductIds.has(p.id)).map((p) => [p.id, p])
      )
      const prodRows = fetched
        .filter((p) => !dirtyProductIds.has(p.id))
        .map((p) => {
          const resolvedName = p.category_id
            ? categoryNameById.get(p.category_id)
            : undefined
          return resolvedName ? { ...p, category: resolvedName } : p
        })
      // Pertahankan produk lokal yang sedang menunggu sync
      for (const dirtyProd of localDirtyMap.values()) {
        prodRows.push(dirtyProd)
      }
      await localDb.replaceProducts(storeId, prodRows)
      result.pulledProducts = fetched.length
    }
  }

  if (discRes.error) {
    result.errors.push(`discounts: ${discRes.error.message}`)
  } else if (Array.isArray(discRes.data)) {
    await localDb.replaceDiscounts(storeId, discRes.data as Discount[])
    result.pulledDiscounts = discRes.data.length
  }

  if (vouchRes.error) {
    result.errors.push(`vouchers: ${vouchRes.error.message}`)
  } else if (Array.isArray(vouchRes.data)) {
    await localDb.replaceVouchers(storeId, vouchRes.data as Voucher[])
    result.pulledVouchers = vouchRes.data.length
  }

  // ── TAHAP 3: Pelanggan, Meja, & Reservasi ──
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
      await localDb.replaceCustomers(storeId, custRes.data as Customer[])
      result.pulledCustomers = custRes.data.length
    }

    if (tableRes.error) {
      result.errors.push(`tables: ${tableRes.error.message}`)
    } else if (Array.isArray(tableRes.data)) {
      await localDb.replaceTables(storeId, tableRes.data as DiningTable[])
      result.pulledTables = tableRes.data.length
    }

    if (resvRes.error) {
      result.errors.push(`reservations: ${resvRes.error.message}`)
    } else if (Array.isArray(resvRes.data)) {
      await localDb.replaceReservations(storeId, resvRes.data as Reservation[])
      result.pulledReservations = resvRes.data.length
    }

    cursors.lastMasterPullAt = new Date().toISOString()
  }

  // ── TAHAP 4: Transaksi + Items (INKREMENTAL + Auto-heal jika lokal kosong) & Mutasi Stok ──
  const useTxDelta =
    mode !== "manual" &&
    localCounts.transactions > 0 &&
    Boolean(cursors.lastTransactionCreatedAt)

  const txQuery = useTxDelta
    ? supabase
        .from("transactions")
        .select(TX_SLIM_SELECT)
        .eq("store_id", storeId)
        .gt("created_at", cursors.lastTransactionCreatedAt!)
        .order("created_at", { ascending: true })
        .limit(DELTA_TX_LIMIT)
    : supabase
        .from("transactions")
        .select(TX_SLIM_SELECT)
        .eq("store_id", storeId)
        .order("created_at", { ascending: false })
        .limit(INITIAL_TX_LIMIT)

  const useStockDelta =
    mode !== "manual" &&
    localCounts.stockHistory > 0 &&
    Boolean(cursors.lastStockHistoryCreatedAt)

  const stockQuery = useStockDelta
    ? supabase
        .from("stock_history")
        .select("*")
        .eq("store_id", storeId)
        .gt("created_at", cursors.lastStockHistoryCreatedAt!)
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
    let nextTxCursor = useTxDelta ? cursors.lastTransactionCreatedAt : null
    let nextOldestCursor = cursors.oldestLoadedTxAt
    const batch: { transaction: Transaction; items: TransactionItem[] }[] = []
    for (const raw of txRes.data) {
      const { transaction_items, ...tx } = raw as unknown as Transaction & {
        transaction_items?: TransactionItem[]
      }
      batch.push({
        transaction: tx as Transaction,
        items: Array.isArray(transaction_items) ? transaction_items : [],
      })
      nextTxCursor = maxIso(nextTxCursor, tx.created_at)
      nextOldestCursor = minIso(nextOldestCursor, tx.created_at)
    }
    const savedOk =
      batch.length === 0 || (await localDb.bulkUpsertPulledTransactions(storeId, batch))
    if (savedOk) {
      result.pulledTransactions = batch.length
      if (nextTxCursor) cursors.lastTransactionCreatedAt = nextTxCursor
      if (nextOldestCursor) cursors.oldestLoadedTxAt = nextOldestCursor
      if (!useTxDelta && batch.length < INITIAL_TX_LIMIT) {
        cursors.allHistoryLoaded = true
        cursors.remoteTxTotal = batch.length
      }
    }
  }

  if (stockRes.error) {
    result.errors.push(`stock_history: ${stockRes.error.message}`)
  } else if (Array.isArray(stockRes.data)) {
    const newEntries = stockRes.data as StockHistory[]
    let nextStockCursor = useStockDelta ? cursors.lastStockHistoryCreatedAt : null
    for (const s of newEntries) {
      nextStockCursor = maxIso(nextStockCursor, s.created_at)
    }

    if (newEntries.length > 0) {
      let savedStockOk = false
      if (useStockDelta) {
        const existing = await localDb.listStockHistory(storeId)
        const byId = new Map<string, StockHistory>(existing.map((e) => [e.id, e]))
        for (const s of newEntries) byId.set(s.id, s)
        const merged = Array.from(byId.values()).sort((a, b) =>
          (b.created_at ?? "").localeCompare(a.created_at ?? "")
        )
        savedStockOk = await localDb.replaceStockHistory(storeId, merged)
      } else {
        savedStockOk = await localDb.replaceStockHistory(storeId, newEntries)
      }
      if (savedStockOk) {
        cursors.lastStockHistoryCreatedAt = nextStockCursor
        result.pulledStockHistory = newEntries.length
      }
    }
  }

  // ── TAHAP 5: Notifikasi (INKREMENTAL) & Langganan Toko (+ Riwayat & Fitur) ──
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

  const [notifRes, subRes, subHistRes] = await Promise.all([
    notifQuery,
    shouldPullMaster
      ? supabase
          .from("subscriptions")
          .select("*, plan:subscription_plans(*, plan_features(*))")
          .eq("store_id", storeId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    shouldPullMaster
      ? supabase
          .from("subscription_history")
          .select("*, plan:subscription_plans(name)")
          .eq("store_id", storeId)
          .order("created_at", { ascending: false })
          .limit(30)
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

  if (subHistRes.error) {
    result.errors.push(`subscription_history: ${subHistRes.error.message}`)
  } else if (Array.isArray(subHistRes.data)) {
    localDb.writeStoreScopedJson("db_subscription_history", storeId, subHistRes.data)
  }

  cursors.lastSyncedAt = new Date().toISOString()
  writeCursors(storeId, cursors)
  return result
}

/**
 * Ambil jumlah total transaksi toko di Supabase tanpa mentransfer baris data (HEAD count).
 * Sangat hemat egress (hanya beberapa byte header).
 */
export async function fetchRemoteTransactionCount(
  storeId: UUID
): Promise<number | null> {
  const supabase = getSupabaseClient()
  if (!supabase || !isValidUuid(storeId)) return null
  if (typeof navigator !== "undefined" && !navigator.onLine) return null

  const { count, error } = await supabase
    .from("transactions")
    .select("id", { count: "exact", head: true })
    .eq("store_id", storeId)

  if (error || typeof count !== "number") return null
  const cursors = readSyncCursors(storeId)
  writeCursors(storeId, { ...cursors, remoteTxTotal: count })
  return count
}

/**
 * Muat satu batch transaksi lama secara on-demand (hemat egress, keyset cursor).
 */
export async function pullOlderTransactions(
  storeId: UUID,
  beforeCreatedAt: string,
  limit = BULK_TX_BATCH_SIZE
): Promise<{
  pulled: number
  hasMore: boolean
  oldestIso: string | null
  error?: string
}> {
  const supabase = getSupabaseClient()
  if (!supabase || !isValidUuid(storeId)) {
    return {
      pulled: 0,
      hasMore: false,
      oldestIso: null,
      error: "Supabase belum dikonfigurasi",
    }
  }

  const { data, error } = await supabase
    .from("transactions")
    .select(TX_SLIM_SELECT)
    .eq("store_id", storeId)
    .lt("created_at", beforeCreatedAt)
    .order("created_at", { ascending: false })
    .limit(limit)

  if (error) {
    return { pulled: 0, hasMore: false, oldestIso: null, error: error.message }
  }

  const rows = Array.isArray(data) ? data : []
  if (rows.length === 0) {
    const cursors = readSyncCursors(storeId)
    writeCursors(storeId, { ...cursors, allHistoryLoaded: true })
    return { pulled: 0, hasMore: false, oldestIso: null }
  }

  let oldestIso: string | null = beforeCreatedAt
  const batch: { transaction: Transaction; items: TransactionItem[] }[] = []
  for (const raw of rows) {
    const { transaction_items, ...tx } = raw as unknown as Transaction & {
      transaction_items?: TransactionItem[]
    }
    batch.push({
      transaction: tx as Transaction,
      items: Array.isArray(transaction_items) ? transaction_items : [],
    })
    oldestIso = minIso(oldestIso, tx.created_at)
  }

  const savedOk = await localDb.bulkUpsertPulledTransactions(storeId, batch)
  if (!savedOk) {
    return {
      pulled: 0,
      hasMore: true,
      oldestIso: beforeCreatedAt,
      error: "Gagal menyimpan batch ke SQLite lokal.",
    }
  }

  const hasMore = rows.length === limit
  const cursors = readSyncCursors(storeId)
  writeCursors(storeId, {
    ...cursors,
    oldestLoadedTxAt: minIso(cursors.oldestLoadedTxAt, oldestIso),
    allHistoryLoaded: !hasMore,
  })

  return { pulled: batch.length, hasMore, oldestIso }
}

export interface BulkPullProgress {
  pulledTotal: number
  batchesDone: number
  localTotal: number
  remoteTotal: number | null
  oldestIso: string | null
  done: boolean
  cancelled: boolean
}

/**
 * Bulk backfill riwayat transaksi bertahap (chunk 500/request) dengan checkpoint resume.
 * - Bisa dibatalkan/dijeda kapan saja via AbortSignal tanpa membuang data yang sudah tersimpan.
 * - Tidak pernah mengunduh ulang transaksi yang sudah ada di bawah checkpoint `oldestLoadedTxAt`.
 */
export async function pullTransactionsBulk(params: {
  storeId: UUID
  startBeforeIso: string
  /** Batas jumlah baris maksimum (omit untuk tarik semua) */
  maxRows?: number
  /** Tarik hanya sampai tanggal ISO ini (mis. 3 bulan terakhir) */
  untilIso?: string
  batchSize?: number
  signal?: AbortSignal
  onProgress?: (progress: BulkPullProgress) => void
}): Promise<{
  pulledTotal: number
  hasMore: boolean
  cancelled: boolean
  error?: string
}> {
  const {
    storeId,
    maxRows,
    untilIso,
    batchSize = BULK_TX_BATCH_SIZE,
    signal,
    onProgress,
  } = params

  const supabase = getSupabaseClient()
  if (!supabase || !isValidUuid(storeId)) {
    return {
      pulledTotal: 0,
      hasMore: false,
      cancelled: false,
      error: "Supabase belum dikonfigurasi",
    }
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return {
      pulledTotal: 0,
      hasMore: true,
      cancelled: false,
      error: "Koneksi sedang offline.",
    }
  }

  const cursors = readSyncCursors(storeId)
  let remoteTotal = cursors.remoteTxTotal
  if (remoteTotal === null) {
    remoteTotal = await fetchRemoteTransactionCount(storeId)
  }
  const startCounts = await localDb.getStoreRowCounts(storeId)
  let localTotal = startCounts.transactions

  // Gunakan checkpoint yang lebih lama antara cursor tersimpan & parameter start
  let cursorIso = minIso(cursors.oldestLoadedTxAt, params.startBeforeIso) ?? params.startBeforeIso
  let pulledTotal = 0
  let batchesDone = 0
  let hasMore = true
  let cancelled = false

  while (hasMore) {
    if (signal?.aborted) {
      cancelled = true
      break
    }
    if (untilIso && cursorIso <= untilIso) {
      break
    }
    const remainingLimit =
      typeof maxRows === "number" ? maxRows - pulledTotal : batchSize
    if (remainingLimit <= 0) break

    const chunkLimit = Math.min(batchSize, remainingLimit)
    const res = await pullOlderTransactions(storeId, cursorIso, chunkLimit)
    if (res.error) {
      return { pulledTotal, hasMore: true, cancelled: false, error: res.error }
    }

    pulledTotal += res.pulled
    localTotal += res.pulled
    batchesDone += 1
    hasMore = res.hasMore
    if (res.oldestIso) cursorIso = res.oldestIso

    onProgress?.({
      pulledTotal,
      batchesDone,
      localTotal,
      remoteTotal,
      oldestIso: cursorIso,
      done: !hasMore,
      cancelled: false,
    })

    if (!hasMore || res.pulled === 0) break

    // Jeda singkat agar tidak memicu rate limit & UI tetap responsif
    await new Promise((resolve) => window.setTimeout(resolve, 120))
  }

  onProgress?.({
    pulledTotal,
    batchesDone,
    localTotal,
    remoteTotal,
    oldestIso: cursorIso,
    done: !hasMore && !cancelled,
    cancelled,
  })

  return { pulledTotal, hasMore, cancelled }
}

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
      const pushRes = await pushPendingQueue(50, options.mode === "manual")
      const pullRes = await pullStoreMasterData(storeId, options)
      if (pushRes.pushed > 0 || pullRes.pulledTransactions > 0) {
        invalidateAnalyticsCache(storeId)
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("tauri-pos-sync-queue-changed"))
      }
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

let activeRealtimePushPromise: Promise<void> | null = null
let needsAnotherRealtimePush = false

/**
 * Push outbox langsung secara realtime begitu perangkat online & ada perubahan baru,
 * tanpa harus menunggu interval auto-sync atau menjalankan full pull master data.
 */
export async function flushOutboxRealtime(): Promise<void> {
  if (!isSupabaseConfigured()) return
  if (typeof navigator !== "undefined" && !navigator.onLine) return

  if (activeRealtimePushPromise || activeSyncPromise) {
    needsAnotherRealtimePush = true
    return
  }

  activeRealtimePushPromise = (async () => {
    try {
      const supabase = getSupabaseClient()
      const { data: sessionData } = (await supabase?.auth.getSession()) ?? {
        data: { session: null },
      }
      if (!sessionData.session) return

      do {
        needsAnotherRealtimePush = false
        const res = await pushPendingQueue(50, false)
        if (res.pushed > 0 || res.failed > 0) {
          if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("tauri-pos-sync-queue-changed"))
          }
        }
      } while (
        needsAnotherRealtimePush &&
        (typeof navigator === "undefined" || navigator.onLine)
      )
    } catch {
      // Tetap aman di outbox SQLite untuk dicoba lagi saat retry / online
    } finally {
      activeRealtimePushPromise = null
    }
  })()

  return activeRealtimePushPromise
}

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

  const handleEnqueued = () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return
    void flushOutboxRealtime()
  }

  window.addEventListener("online", handleOnline)
  window.addEventListener("tauri-pos-sync-enqueued", handleEnqueued)
  const timerId = window.setInterval(trigger, intervalMs)

  return () => {
    window.removeEventListener("online", handleOnline)
    window.removeEventListener("tauri-pos-sync-enqueued", handleEnqueued)
    window.clearInterval(timerId)
  }
}
