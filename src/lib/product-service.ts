/**
 * Service CRUD Produk offline-first:
 * - Simpan ke SQLite lokal seketika
 * - Push ke Supabase saat online (upsert / soft-delete)
 * - Jika offline atau gagal, otomatis masuk antrean sync_queue agar tidak hilang saat auto-sync
 */

import { isValidUuid } from "@/lib/local-db"
import { localDb } from "@/lib/local-db-store"
import { type PosProduct } from "@/lib/pos-catalog"
import { getSupabaseClient } from "@/lib/supabase-client"
import { mapUiProductToDb } from "@/lib/supabase-mappers"
import { type Product } from "@/types/database"

function cleanProductPayload(row: Partial<Product>): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: row.id,
    store_id: row.store_id,
    category_id: isValidUuid(row.category_id) ? row.category_id : null,
    category: row.category ?? "Umum",
    discount_id: isValidUuid(row.discount_id) ? row.discount_id : null,
    name: row.name,
    description: row.description ?? null,
    price: Number(row.price ?? 0),
    cost_price: Number(row.cost_price ?? 0),
    image_url: row.image_url ?? null,
    stock_quantity: Number(row.stock_quantity ?? 0),
    min_stock_level: Number(row.min_stock_level ?? 0),
    is_infinite_stock: Boolean(row.is_infinite_stock),
    sku: row.sku ?? null,
    barcode: row.barcode ?? null,
    variants: Array.isArray(row.variants) ? row.variants : [],
    preparation_area: row.preparation_area === "Bar" ? "Bar" : "Kitchen",
    updated_at: new Date().toISOString(),
    deleted_at: row.deleted_at ?? null,
  }
  if (row.created_at) {
    payload.created_at = row.created_at
  }
  return payload
}

async function resolveCategoryIdForProduct(
  storeId: string,
  product: PosProduct
): Promise<string | null> {
  if (isValidUuid(product.categoryId)) return product.categoryId
  if (!product.category || product.category === "uncategorized") return null
  const cats = await localDb.listCategories(storeId)
  const matched = cats.find(
    (c) => c.name.toLowerCase() === product.category.toLowerCase()
  )
  return matched && isValidUuid(matched.id) ? matched.id : null
}

export async function saveProductWithSync(params: {
  storeId: string
  product: PosProduct
  isNew: boolean
}): Promise<{ synced: boolean; error?: string }> {
  const { storeId, product, isNew } = params
  const now = new Date().toISOString()
  const resolvedCategoryId = await resolveCategoryIdForProduct(storeId, product)
  const dbRow = mapUiProductToDb(
    { ...product, categoryId: resolvedCategoryId ?? undefined },
    storeId
  )
  const fullRow: Product = {
    id: product.id,
    store_id: storeId,
    category_id: resolvedCategoryId,
    category: dbRow.category ?? "Umum",
    discount_id: dbRow.discount_id ?? null,
    name: dbRow.name ?? product.name,
    description: dbRow.description ?? null,
    price: Number(dbRow.price ?? 0),
    modal_price: null,
    cost_price: Number(dbRow.cost_price ?? 0),
    image_url: dbRow.image_url ?? null,
    stock_quantity: Number(dbRow.stock_quantity ?? 0),
    min_stock_level: Number(dbRow.min_stock_level ?? 0),
    is_infinite_stock: Boolean(dbRow.is_infinite_stock),
    sku: dbRow.sku ?? null,
    barcode: dbRow.barcode ?? null,
    variants: dbRow.variants ?? [],
    discount_applied: null,
    preparation_area: dbRow.preparation_area ?? "Kitchen",
    created_at: isNew ? now : null,
    updated_at: now,
    deleted_at: dbRow.deleted_at ?? null,
  }

  const supabase = getSupabaseClient()
  const online = typeof navigator === "undefined" || navigator.onLine
  const payload = cleanProductPayload(fullRow)

  if (supabase && online && isValidUuid(storeId) && isValidUuid(product.id)) {
    const { error } = await supabase
      .from("products")
      .upsert(payload, { onConflict: "id" })

    if (!error) {
      await localDb.upsertPulledProduct(fullRow)
      return { synced: true }
    }

    // Jika gagal jaringan/RLS, simpan lokal + antrekan agar tidak hilang
    await localDb.upsertPulledProduct(fullRow)
    await localDb.enqueueSync({
      storeId,
      entityType: "product",
      entityId: fullRow.id,
      operation: isNew ? "INSERT" : "UPDATE",
      payload,
    })
    return { synced: false, error: error.message }
  }

  // Mode offline: simpan ke SQLite lokal + enqueue outbox
  await localDb.upsertPulledProduct(fullRow)
  if (isValidUuid(storeId) && isValidUuid(product.id)) {
    await localDb.enqueueSync({
      storeId,
      entityType: "product",
      entityId: fullRow.id,
      operation: isNew ? "INSERT" : "UPDATE",
      payload,
    })
  }
  return { synced: false }
}

export async function archiveProductWithSync(params: {
  storeId: string
  product: PosProduct
  archived: boolean
}): Promise<{ synced: boolean; error?: string }> {
  return saveProductWithSync({
    storeId: params.storeId,
    product: { ...params.product, archived: params.archived },
    isNew: false,
  })
}

export async function deleteProductWithSync(params: {
  storeId: string
  productId: string
}): Promise<{ synced: boolean; error?: string }> {
  const { storeId, productId } = params
  const now = new Date().toISOString()

  await localDb.deleteProductLocal(productId)

  if (!isValidUuid(storeId) || !isValidUuid(productId)) {
    return { synced: false }
  }

  const supabase = getSupabaseClient()
  const online = typeof navigator === "undefined" || navigator.onLine

  // Gunakan soft delete (`deleted_at`) agar riwayat transaksi lama & delta sync antar-device tetap aman!
  const patch = { id: productId, store_id: storeId, deleted_at: now, updated_at: now }

  if (supabase && online) {
    const { error } = await supabase
      .from("products")
      .update({ deleted_at: now, updated_at: now })
      .eq("id", productId)
      .eq("store_id", storeId)

    if (!error) return { synced: true }

    await localDb.enqueueSync({
      storeId,
      entityType: "product",
      entityId: productId,
      operation: "DELETE",
      payload: patch,
    })
    return { synced: false, error: error.message }
  }

  await localDb.enqueueSync({
    storeId,
    entityType: "product",
    entityId: productId,
    operation: "DELETE",
    payload: patch,
  })
  return { synced: false }
}
