/**
 * Service Penyesuaian Stok & Riwayat Mutasi offline-first:
 * - Memperbarui stok produk + mencatat stock_history di SQLite lokal
 * - Push ke Supabase saat online, atau enqueue ke sync_queue saat offline
 */

import { generateUuid, isValidUuid } from "@/lib/local-db"
import { localDb } from "@/lib/local-db-store"
import { type PosProduct, type PosStockMovement } from "@/lib/pos-catalog"
import { getSupabaseClient } from "@/lib/supabase-client"
import { mapUiStockTypeToDb } from "@/lib/supabase-mappers"
import { type StockHistory } from "@/types/database"

export async function adjustProductStockWithSync(params: {
  storeId: string
  product: PosProduct
  nextStock: number
  note: string
  cashierId?: string | null
  movementType?: PosStockMovement["type"]
}): Promise<{ movement: PosStockMovement; synced: boolean; error?: string }> {
  const { storeId, product, note, cashierId } = params
  const safeNext = Math.max(0, Math.round(params.nextStock))
  const delta = safeNext - product.stock
  const now = new Date().toISOString()
  const type: PosStockMovement["type"] =
    params.movementType ?? (delta > 0 ? "Restock" : "Opname")
  const id = generateUuid()

  const movement: PosStockMovement = {
    id,
    timestamp: now,
    productId: product.id,
    productName: product.name,
    sku: product.sku,
    type,
    delta,
    beforeStock: product.stock,
    afterStock: safeNext,
    note,
  }

  const dbEntry: StockHistory = {
    id,
    store_id: storeId,
    product_id: isValidUuid(product.id) ? product.id : null,
    product_name: product.name,
    change_type: mapUiStockTypeToDb(type),
    quantity_change: delta,
    old_stock: product.stock,
    new_stock: safeNext,
    reference_id: null,
    cashier_id: isValidUuid(cashierId) ? cashierId : null,
    created_at: now,
  }

  const productPatch = {
    id: product.id,
    store_id: storeId,
    stock_quantity: safeNext,
    updated_at: now,
  }

  const supabase = getSupabaseClient()
  const online = typeof navigator === "undefined" || navigator.onLine

  if (supabase && online && isValidUuid(storeId) && isValidUuid(product.id)) {
    const [prodRes, histRes] = await Promise.all([
      supabase
        .from("products")
        .update({ stock_quantity: safeNext, updated_at: now })
        .eq("id", product.id)
        .eq("store_id", storeId),
      supabase.from("stock_history").insert(dbEntry),
    ])

    const localEntry = { ...dbEntry, local_note: note } as StockHistory
    await localDb.recordStockHistoryLocalOnly(localEntry)

    if (!prodRes.error && !histRes.error) {
      return { movement, synced: true }
    }

    if (prodRes.error) {
      await localDb.enqueueSync({
        storeId,
        entityType: "product",
        entityId: product.id,
        operation: "UPDATE",
        payload: productPatch,
      })
    }
    if (histRes.error) {
      await localDb.enqueueSync({
        storeId,
        entityType: "stock_history",
        entityId: dbEntry.id,
        operation: "INSERT",
        payload: dbEntry as unknown as Record<string, unknown>,
      })
    }
    return {
      movement,
      synced: false,
      error: prodRes.error?.message || histRes.error?.message,
    }
  }

  const localEntry = { ...dbEntry, local_note: note } as StockHistory
  await localDb.recordStockHistoryLocalOnly(localEntry)
  if (isValidUuid(storeId) && isValidUuid(product.id)) {
    await localDb.enqueueSync({
      storeId,
      entityType: "product",
      entityId: product.id,
      operation: "UPDATE",
      payload: productPatch,
    })
    await localDb.enqueueSync({
      storeId,
      entityType: "stock_history",
      entityId: dbEntry.id,
      operation: "INSERT",
      payload: dbEntry as unknown as Record<string, unknown>,
    })
  }
  return { movement, synced: false }
}
