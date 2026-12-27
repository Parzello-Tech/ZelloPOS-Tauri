/**
 * Service CRUD Kategori terhubung ke Supabase (`public.categories` & `public.products`)
 * dan tersinkron ke SQLite lokal (`localDb`) termasuk saat offline (via sync_queue).
 */

import { generateUuid, isValidUuid } from "@/lib/local-db"
import { localDb } from "@/lib/local-db-store"
import { getSupabaseClient } from "@/lib/supabase-client"
import { UNCATEGORIZED_CATEGORY } from "@/lib/pos-catalog"
import { type Category, type UUID } from "@/types/database"

async function resolveCategoryId(
  storeId: UUID,
  categoryName: string
): Promise<string | null> {
  const localCats = await localDb.listCategories(storeId)
  const localMatch = localCats.find(
    (c) => c.name.toLowerCase() === categoryName.toLowerCase()
  )
  if (localMatch && isValidUuid(localMatch.id)) return localMatch.id

  const supabase = getSupabaseClient()
  if (!supabase || !isValidUuid(storeId)) return null

  const { data } = await supabase
    .from("categories")
    .select("id")
    .eq("store_id", storeId)
    .ilike("name", categoryName)
    .maybeSingle()

  return data?.id && isValidUuid(data.id) ? data.id : null
}

export async function createCategoryInSupabase(params: {
  storeId: string | null | undefined
  name: string
  assignedProductIds: string[]
}): Promise<{ categoryId: string; synced: boolean; error?: string }> {
  const { storeId, name, assignedProductIds } = params
  const id = generateUuid()
  const now = new Date().toISOString()

  if (!isValidUuid(storeId)) {
    return { categoryId: id, synced: false }
  }

  const row: Category = {
    id,
    store_id: storeId,
    name,
    created_at: now,
  }

  const existing = await localDb.listCategories(storeId)
  await localDb.replaceCategoryRows(storeId, [
    ...existing.filter((c) => c.id !== row.id),
    row,
  ])

  const supabase = getSupabaseClient()
  if (!supabase || (typeof navigator !== "undefined" && !navigator.onLine)) {
    await localDb.enqueueSync({
      storeId,
      entityType: "category",
      entityId: row.id,
      operation: "INSERT",
      payload: row as unknown as Record<string, unknown>,
    })
    return { categoryId: id, synced: false }
  }

  const { error: catError } = await supabase.from("categories").insert({
    id: row.id,
    store_id: row.store_id,
    name: row.name,
    created_at: row.created_at,
  })

  if (catError) {
    return { categoryId: id, synced: false, error: catError.message }
  }

  const validProductIds = assignedProductIds.filter(isValidUuid)
  if (validProductIds.length > 0) {
    const { error: prodError } = await supabase
      .from("products")
      .update({
        category_id: row.id,
        category: row.name,
        updated_at: now,
      })
      .eq("store_id", storeId)
      .in("id", validProductIds)

    if (prodError) {
      return { categoryId: id, synced: false, error: prodError.message }
    }
  }

  return { categoryId: row.id, synced: true }
}

export async function updateCategoryInSupabase(params: {
  storeId: string | null | undefined
  oldName: string
  newName: string
  assignedProductIds: string[]
  unassignedProductIds: string[]
}): Promise<{ categoryId: string | null; synced: boolean; error?: string }> {
  const {
    storeId,
    oldName,
    newName,
    assignedProductIds,
    unassignedProductIds,
  } = params
  const isDefault = oldName === UNCATEGORIZED_CATEGORY
  const now = new Date().toISOString()

  if (!isValidUuid(storeId)) {
    return { categoryId: null, synced: false }
  }

  const localCats = await localDb.listCategories(storeId)
  const localMatch = localCats.find(
    (c) => c.name.toLowerCase() === oldName.toLowerCase()
  )
  let categoryId: string | null = localMatch && isValidUuid(localMatch.id) ? localMatch.id : null

  const supabase = getSupabaseClient()
  if (!supabase || (typeof navigator !== "undefined" && !navigator.onLine)) {
    if (!isDefault && categoryId) {
      const updatedRow: Category = {
        id: categoryId,
        store_id: storeId,
        name: newName,
        created_at: localMatch?.created_at ?? now,
      }
      await localDb.replaceCategoryRows(
        storeId,
        localCats.map((c) => (c.id === categoryId ? updatedRow : c))
      )
      await localDb.enqueueSync({
        storeId,
        entityType: "category",
        entityId: categoryId,
        operation: "UPDATE",
        payload: updatedRow as unknown as Record<string, unknown>,
      })
    }
    return { categoryId, synced: false }
  }

  if (!isDefault) {
    categoryId = await resolveCategoryId(storeId, oldName)
    if (categoryId) {
      if (newName !== oldName) {
        const { error: renameErr } = await supabase
          .from("categories")
          .update({ name: newName })
          .eq("id", categoryId)
          .eq("store_id", storeId)
        if (renameErr) {
          return { categoryId, synced: false, error: renameErr.message }
        }
      }
      await localDb.replaceCategoryRows(
        storeId,
        localCats.map((c) => (c.id === categoryId ? { ...c, name: newName } : c))
      )
    } else {
      const created = await createCategoryInSupabase({
        storeId,
        name: newName,
        assignedProductIds,
      })
      categoryId = created.categoryId
      if (created.error) {
        return { categoryId, synced: false, error: created.error }
      }
    }
  }

  const validAssigned = assignedProductIds.filter(isValidUuid)
  if (validAssigned.length > 0) {
    const { error: assignErr } = await supabase
      .from("products")
      .update({
        category_id: isDefault ? null : categoryId,
        category: isDefault ? "Umum" : newName,
        updated_at: now,
      })
      .eq("store_id", storeId)
      .in("id", validAssigned)
    if (assignErr) {
      return { categoryId, synced: false, error: assignErr.message }
    }
  }

  const validUnassigned = unassignedProductIds.filter(isValidUuid)
  if (validUnassigned.length > 0 && !isDefault) {
    const { error: unassignErr } = await supabase
      .from("products")
      .update({
        category_id: null,
        category: "Umum",
        updated_at: now,
      })
      .eq("store_id", storeId)
      .in("id", validUnassigned)
    if (unassignErr) {
      return { categoryId, synced: false, error: unassignErr.message }
    }
  }

  return { categoryId, synced: true }
}

export async function deleteCategoryInSupabase(params: {
  storeId: string | null | undefined
  name: string
}): Promise<{ synced: boolean; error?: string }> {
  const { storeId, name } = params
  if (!isValidUuid(storeId) || name === UNCATEGORIZED_CATEGORY) {
    return { synced: false }
  }

  const existing = await localDb.listCategories(storeId)
  const localMatch = existing.find(
    (c) => c.name.toLowerCase() === name.toLowerCase()
  )
  const localCatId =
    localMatch && isValidUuid(localMatch.id) ? localMatch.id : null

  const supabase = getSupabaseClient()
  if (!supabase || (typeof navigator !== "undefined" && !navigator.onLine)) {
    if (localCatId) {
      await localDb.replaceCategoryRows(
        storeId,
        existing.filter((c) => c.id !== localCatId)
      )
      await localDb.enqueueSync({
        storeId,
        entityType: "category",
        entityId: localCatId,
        operation: "DELETE",
        payload: { id: localCatId, store_id: storeId, name },
      })
    }
    return { synced: false }
  }

  const categoryId = localCatId ?? (await resolveCategoryId(storeId, name))
  if (!categoryId) {
    return { synced: true }
  }

  const now = new Date().toISOString()
  const { error: clearProdErr } = await supabase
    .from("products")
    .update({
      category_id: null,
      category: "Umum",
      updated_at: now,
    })
    .eq("store_id", storeId)
    .eq("category_id", categoryId)

  if (clearProdErr) {
    return { synced: false, error: clearProdErr.message }
  }

  const { error: delErr } = await supabase
    .from("categories")
    .delete()
    .eq("id", categoryId)
    .eq("store_id", storeId)

  if (delErr) {
    return { synced: false, error: delErr.message }
  }

  await localDb.replaceCategoryRows(
    storeId,
    existing.filter((c) => c.id !== categoryId)
  )

  return { synced: true }
}
