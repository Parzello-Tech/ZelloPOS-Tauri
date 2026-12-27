/**
 * Service Pengaturan / Informasi Toko terhubung ke SQLite lokal
 * dan Supabase (`public.stores`).
 */

import { localDb } from "@/lib/local-db-store"
import { getSupabaseClient } from "@/lib/supabase-client"
import {
  mapDbStoreToSettings,
  mapSettingsToStorePatch,
} from "@/lib/supabase-mappers"
import {
  DEFAULT_STORE_SETTINGS,
  type PosStoreSettings,
} from "@/lib/pos-settings"
import { type Store, type StoreSettingsJson, type UUID } from "@/types/database"

function isValidUuid(value: string | null | undefined): value is UUID {
  if (!value) return false
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  )
}

export async function loadStoreSettingsFromLocal(
  storeId: string
): Promise<PosStoreSettings> {
  const localScoped = localDb.readStoreScopedJson<PosStoreSettings>(
    "store_settings",
    storeId
  )
  const baseDefaults: PosStoreSettings = {
    ...DEFAULT_STORE_SETTINGS,
    ...(localScoped ?? {}),
  }

  const stores = await localDb.listStores()
  const activeStore = stores.find((s) => s.id === storeId) ?? null
  if (!activeStore) return baseDefaults

  return mapDbStoreToSettings(activeStore, baseDefaults)
}

export async function saveStoreSettingsToSupabase(
  storeId: string | null | undefined,
  next: PosStoreSettings
): Promise<{ synced: boolean; error?: string }> {
  if (storeId) {
    localDb.writeStoreScopedJson("store_settings", storeId, next)
  }

  if (!isValidUuid(storeId)) {
    return { synced: false }
  }

  const patch = mapSettingsToStorePatch(next)

  // Update SQLite lokal terlebih dahulu sambil menjaga settings.receipt dll.
  const stores = await localDb.listStores()
  const localStore = stores.find((s) => s.id === storeId)
  const mergedLocalSettings: StoreSettingsJson = {
    ...(localStore?.settings ?? {}),
    financial: {
      ...(localStore?.settings?.financial ?? {}),
      ...(patch.settings?.financial ?? {}),
    },
    operational: {
      ...(localStore?.settings?.operational ?? {}),
      ...(patch.settings?.operational ?? {}),
    },
    payment: {
      ...(localStore?.settings?.payment ?? {}),
      ...(patch.settings?.payment ?? {}),
    },
  }

  if (localStore) {
    await localDb.upsertPulledStore({
      ...localStore,
      ...patch,
      settings: mergedLocalSettings,
    })
  }

  const supabase = getSupabaseClient()
  if (!supabase || (typeof navigator !== "undefined" && !navigator.onLine)) {
    return { synced: false }
  }

  // Ambil settings terbaru dari Supabase agar settings.receipt & key lain tidak hilang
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
    financial: {
      ...(((remoteStore?.settings as StoreSettingsJson | null)?.financial) ?? {}),
      ...(patch.settings?.financial ?? {}),
    },
    operational: {
      ...(((remoteStore?.settings as StoreSettingsJson | null)?.operational) ?? {}),
      ...(patch.settings?.operational ?? {}),
    },
    payment: {
      ...(((remoteStore?.settings as StoreSettingsJson | null)?.payment) ?? {}),
      ...(patch.settings?.payment ?? {}),
    },
  }

  const { data: updatedStore, error: updateErr } = await supabase
    .from("stores")
    .update({
      name: patch.name,
      address: patch.address,
      phone: patch.phone,
      logo_url: patch.logo_url,
      business_type: patch.business_type,
      province: patch.province,
      city: patch.city,
      settings: mergedRemoteSettings,
    })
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

export async function softDeleteStoreInSupabase(
  storeId: string | null | undefined
): Promise<{ synced: boolean; error?: string }> {
  if (!isValidUuid(storeId)) {
    return { synced: false, error: "ID toko tidak valid." }
  }
  const now = new Date().toISOString()
  const supabase = getSupabaseClient()
  if (!supabase || (typeof navigator !== "undefined" && !navigator.onLine)) {
    return {
      synced: false,
      error: "Menghapus toko memerlukan koneksi internet.",
    }
  }

  const { error } = await supabase
    .from("stores")
    .update({ deleted_at: now })
    .eq("id", storeId)

  if (error) {
    return { synced: false, error: error.message }
  }

  await localDb.deleteStoreLocal(storeId)
  return { synced: true }
}
