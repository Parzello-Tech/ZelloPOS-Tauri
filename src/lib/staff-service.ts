/**
 * Service Staf & Tim Toko terhubung ke SQLite lokal dan Supabase
 * (`public.store_members`, `public.users`, dan `public.stores.invite_code`).
 */

import { localDb } from "@/lib/local-db-store"
import { getSupabaseClient } from "@/lib/supabase-client"
import { type PosUser, type UserRole } from "@/lib/pos-users"
import { type Store, type UUID } from "@/types/database"

interface RawStoreMember {
  id: string
  user_id: string
  store_id: string
  role: string
  status?: string | null
  created_at?: string | null
  user?: {
    id: string
    full_name?: string | null
    email?: string | null
    role?: string | null
    created_at?: string | null
  } | null
}

function isValidUuid(value: string | null | undefined): value is UUID {
  if (!value) return false
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  )
}

function normalizeRole(raw: string | null | undefined): UserRole {
  const lower = (raw ?? "").toLowerCase()
  if (lower === "owner") return "Owner"
  if (lower === "pelanggan" || lower === "customer") return "Pelanggan"
  return "Karyawan"
}

export function mapRawMemberToUi(row: RawStoreMember): PosUser {
  const email = row.user?.email ?? ""
  const name =
    row.user?.full_name?.trim() ||
    (email ? email.split("@")[0] : "Staf")
  return {
    id: row.id,
    name,
    username: email || row.user_id,
    role: normalizeRole(row.role),
    pin: "",
    active: (row.status ?? "active").toLowerCase() !== "pending",
    lastLogin: row.created_at
      ? `Bergabung ${new Date(row.created_at).toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}`
      : "Anggota aktif",
  }
}

export async function loadStoreStaffFromLocal(
  storeId: string
): Promise<{ users: PosUser[]; inviteCode: string | null }> {
  const rawMembers =
    localDb.readStoreScopedJson<RawStoreMember[]>("db_store_members", storeId) ??
    []
  const stores = await localDb.listStores()
  const activeStore = stores.find((s) => s.id === storeId) ?? null

  return {
    users: rawMembers.map(mapRawMemberToUi),
    inviteCode: activeStore?.invite_code ?? null,
  }
}

export async function fetchStoreInviteCodeFromSupabase(
  storeId: string | null | undefined
): Promise<string | null> {
  if (!isValidUuid(storeId)) return null
  const supabase = getSupabaseClient()
  if (!supabase || (typeof navigator !== "undefined" && !navigator.onLine)) {
    const stores = await localDb.listStores()
    return stores.find((s) => s.id === storeId)?.invite_code ?? null
  }
  const { data, error } = await supabase
    .from("stores")
    .select("*")
    .eq("id", storeId)
    .maybeSingle()

  if (error || !data) {
    const stores = await localDb.listStores()
    return stores.find((s) => s.id === storeId)?.invite_code ?? null
  }

  await localDb.upsertPulledStore(data as Store)
  return (data as Store).invite_code ?? null
}

export async function regenerateInviteCodeInSupabase(
  storeId: string | null | undefined,
  nextCode: string
): Promise<{ synced: boolean; error?: string }> {
  if (!isValidUuid(storeId)) return { synced: false }

  const supabase = getSupabaseClient()
  if (!supabase || (typeof navigator !== "undefined" && !navigator.onLine)) {
    return { synced: false, error: "Sedang offline. Kode belum disimpan ke server." }
  }

  const { data, error } = await supabase
    .from("stores")
    .update({ invite_code: nextCode })
    .eq("id", storeId)
    .select("*")
    .maybeSingle()

  if (error) return { synced: false, error: error.message }
  if (data) await localDb.upsertPulledStore(data as Store)
  return { synced: true }
}

export async function addStaffMemberInSupabase(params: {
  storeId: string | null | undefined
  email: string
  role: UserRole
}): Promise<{ user?: PosUser; error?: string }> {
  const { storeId, role } = params
  const email = params.email.trim().toLowerCase()
  if (!isValidUuid(storeId)) {
    return { error: "Toko aktif tidak valid." }
  }

  const supabase = getSupabaseClient()
  if (!supabase || (typeof navigator !== "undefined" && !navigator.onLine)) {
    return { error: "Fitur tambah staf memerlukan koneksi internet." }
  }

  const { data: userRow, error: userErr } = await supabase
    .from("users")
    .select("id, full_name, email, role, created_at")
    .ilike("email", email)
    .maybeSingle()

  if (userErr) return { error: userErr.message }
  if (!userRow) {
    return {
      error: `Email "${email}" belum terdaftar. Bagikan Kode Undangan Toko agar staf mendaftar terlebih dahulu.`,
    }
  }

  const { data: existing } = await supabase
    .from("store_members")
    .select("id")
    .eq("store_id", storeId)
    .eq("user_id", userRow.id)
    .maybeSingle()

  if (existing) {
    return { error: `Pengguna "${email}" sudah tergabung di toko ini.` }
  }

  const { data: inserted, error: insertErr } = await supabase
    .from("store_members")
    .insert({
      store_id: storeId,
      user_id: userRow.id,
      role,
      status: "active",
    })
    .select("*, user:users(id, full_name, email, role, created_at)")
    .maybeSingle()

  if (insertErr) return { error: insertErr.message }
  if (!inserted) return { error: "Gagal menambahkan staf." }

  const rawInserted = inserted as RawStoreMember
  const prev =
    localDb.readStoreScopedJson<RawStoreMember[]>("db_store_members", storeId) ??
    []
  localDb.writeStoreScopedJson("db_store_members", storeId, [
    ...prev.filter((m) => m.id !== rawInserted.id),
    rawInserted,
  ])

  return { user: mapRawMemberToUi(rawInserted) }
}

export async function updateStaffMemberInSupabase(params: {
  storeId: string | null | undefined
  memberId: string
  role: UserRole
  active: boolean
}): Promise<{ synced: boolean; error?: string }> {
  const { storeId, memberId, role, active } = params
  if (!isValidUuid(storeId) || !isValidUuid(memberId)) {
    return { synced: false }
  }

  const supabase = getSupabaseClient()
  if (!supabase || (typeof navigator !== "undefined" && !navigator.onLine)) {
    return { synced: false, error: "Sedang offline. Perubahan belum dikirim ke server." }
  }

  const nextStatus = active ? "active" : "pending"
  const { error } = await supabase
    .from("store_members")
    .update({ role, status: nextStatus })
    .eq("id", memberId)
    .eq("store_id", storeId)

  if (error) return { synced: false, error: error.message }

  const prev =
    localDb.readStoreScopedJson<RawStoreMember[]>("db_store_members", storeId) ??
    []
  localDb.writeStoreScopedJson(
    "db_store_members",
    storeId,
    prev.map((m) => (m.id === memberId ? { ...m, role, status: nextStatus } : m))
  )

  return { synced: true }
}

export async function deleteStaffMemberInSupabase(params: {
  storeId: string | null | undefined
  memberId: string
}): Promise<{ synced: boolean; error?: string }> {
  const { storeId, memberId } = params
  if (!isValidUuid(storeId) || !isValidUuid(memberId)) {
    return { synced: false }
  }

  const supabase = getSupabaseClient()
  if (!supabase || (typeof navigator !== "undefined" && !navigator.onLine)) {
    return { synced: false, error: "Sedang offline. Penghapusan dibatalkan." }
  }

  const { error } = await supabase
    .from("store_members")
    .delete()
    .eq("id", memberId)
    .eq("store_id", storeId)

  if (error) return { synced: false, error: error.message }

  const prev =
    localDb.readStoreScopedJson<RawStoreMember[]>("db_store_members", storeId) ??
    []
  localDb.writeStoreScopedJson(
    "db_store_members",
    storeId,
    prev.filter((m) => m.id !== memberId)
  )

  return { synced: true }
}
