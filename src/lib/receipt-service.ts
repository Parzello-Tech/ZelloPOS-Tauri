/**
 * Service Pengaturan Struk (`receiptSettings`) terhubung ke SQLite lokal
 * dan Supabase (`public.stores.settings.receipt`).
 */

import { localDb } from "@/lib/local-db-store"
import { getSupabaseClient } from "@/lib/supabase-client"
import { mapDbReceiptToUi, mapUiReceiptToDb } from "@/lib/supabase-mappers"
import {
  DEFAULT_RECEIPT_SETTINGS,
  type PosReceiptSettings,
} from "@/lib/pos-receipt"
import { type Store, type StoreSettingsJson, type UUID } from "@/types/database"

function isValidUuid(value: string | null | undefined): value is UUID {
  if (!value) return false
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  )
}

export async function loadReceiptSettingsFromLocalStore(
  storeId: string
): Promise<{ settings: PosReceiptSettings; storeLogoUrl: string | null }> {
  const localScoped = localDb.readStoreScopedJson<PosReceiptSettings>(
    "receipt_settings",
    storeId
  )
  const stores = await localDb.listStores()
  const activeStore = stores.find((s) => s.id === storeId) ?? null

  const storeDefaults: PosReceiptSettings = {
    ...DEFAULT_RECEIPT_SETTINGS,
    storeName: activeStore?.name || DEFAULT_RECEIPT_SETTINGS.storeName,
    storeAddress: activeStore?.address || DEFAULT_RECEIPT_SETTINGS.storeAddress,
    storePhone: activeStore?.phone || DEFAULT_RECEIPT_SETTINGS.storePhone,
  }

  const dbReceipt = activeStore?.settings?.receipt
  if (dbReceipt && Object.keys(dbReceipt).length > 0) {
    return {
      settings: mapDbReceiptToUi(dbReceipt, storeDefaults),
      storeLogoUrl: activeStore?.logo_url ?? null,
    }
  }

  if (localScoped) {
    return {
      settings: { ...storeDefaults, ...localScoped },
      storeLogoUrl: activeStore?.logo_url ?? null,
    }
  }

  return {
    settings: storeDefaults,
    storeLogoUrl: activeStore?.logo_url ?? null,
  }
}

export async function saveReceiptSettingsToSupabase(
  storeId: string | null | undefined,
  next: PosReceiptSettings
): Promise<{ synced: boolean; error?: string }> {
  if (storeId) {
    localDb.writeStoreScopedJson("receipt_settings", storeId, next)
  }

  if (!isValidUuid(storeId)) {
    return { synced: false }
  }

  const dbReceipt = mapUiReceiptToDb(next)

  // Update SQLite stores.settings.receipt terlebih dahulu
  const stores = await localDb.listStores()
  const localStore = stores.find((s) => s.id === storeId)
  const mergedLocalSettings: StoreSettingsJson = {
    ...(localStore?.settings ?? {}),
    receipt: dbReceipt,
  }
  if (localStore) {
    await localDb.upsertPulledStore({
      ...localStore,
      settings: mergedLocalSettings,
    })
  }

  const supabase = getSupabaseClient()
  if (!supabase || (typeof navigator !== "undefined" && !navigator.onLine)) {
    return { synced: false }
  }

  // Ambil settings terbaru di Supabase agar key selain `receipt` tidak tertimpa
  const { data: remoteStore, error: readErr } = await supabase
    .from("stores")
    .select("settings")
    .eq("id", storeId)
    .maybeSingle()

  if (readErr) {
    return { synced: false, error: readErr.message }
  }

  const mergedRemoteSettings: StoreSettingsJson = {
    ...((remoteStore?.settings as StoreSettingsJson | null) ?? {}),
    receipt: dbReceipt,
  }

  const { data: updatedStore, error: updateErr } = await supabase
    .from("stores")
    .update({ settings: mergedRemoteSettings })
    .eq("id", storeId)
    .select("*")
    .maybeSingle()

  if (updateErr) {
    return { synced: false, error: updateErr.message }
  }

  if (updatedStore) {
    await localDb.upsertPulledStore(updatedStore as Store)
  }

  return { synced: true }
}
