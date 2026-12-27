/**
 * Service Supabase Auth & Multi-Store (nolawradcdkemdyumoqs)
 *
 * Seluruh operasi autentikasi, daftar toko, gabung kode undangan (RPC),
 * dan pendaftaran toko baru terhubung langsung ke @supabase/supabase-js.
 */

import { type User } from "@supabase/supabase-js"
import { openUrl } from "@tauri-apps/plugin-opener"
import { isTauriRuntime } from "@/lib/local-db"
import { getSupabaseClient } from "@/lib/supabase-client"
import { localDb } from "@/lib/local-db-store"
import { mapBusinessCategoryToDb } from "@/lib/supabase-mappers"
import { type CreatedStorePayload } from "@/components/pos-create-store-view"
import { type PosOutletItem } from "@/components/pos-select-store-view"
import { type Store } from "@/types/database"

function requireSupabase() {
  const client = getSupabaseClient()
  if (!client) {
    throw new Error(
      "Supabase belum dikonfigurasi. Periksa VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY."
    )
  }
  return client
}

export async function signInWithEmail(email: string, password: string) {
  const supabase = requireSupabase()
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  })
  if (error) throw new Error(error.message)
  return data
}

export async function signUpWithEmail(
  fullName: string,
  email: string,
  password: string
) {
  const supabase = requireSupabase()
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: {
        full_name: fullName.trim(),
      },
    },
  })
  if (error) throw new Error(error.message)
  return data
}

export const OAUTH_DEEP_LINK_REDIRECT = "com.parzello.pos://auth/callback"
export const WEB_APP_REDIRECT_URL =
  (import.meta.env.VITE_APP_URL as string | undefined)
    ?.trim()
    .replace(/\/+$/, "") || "https://zellopos.vercel.app"

export function getOAuthRedirectUrl(): string {
  return isTauriRuntime() ? OAUTH_DEEP_LINK_REDIRECT : `${WEB_APP_REDIRECT_URL}/`
}

export async function signInWithGoogle() {
  const supabase = requireSupabase()
  const redirectTo = getOAuthRedirectUrl()

  if (isTauriRuntime()) {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        skipBrowserRedirect: true,
      },
    })
    if (error) throw new Error(error.message)
    if (data.url) {
      await openUrl(data.url)
    }
    return data
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
    },
  })
  if (error) throw new Error(error.message)
  return data
}

export async function handleOAuthDeepLinkUrl(rawUrl: string): Promise<boolean> {
  const supabase = getSupabaseClient()
  if (!supabase || !rawUrl.startsWith("com.parzello.pos://")) return false

  try {
    const url = new URL(rawUrl)
    const code = url.searchParams.get("code")
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code)
      return !error
    }

    const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""))
    const accessToken = hashParams.get("access_token")
    const refreshToken = hashParams.get("refresh_token")
    if (accessToken && refreshToken) {
      const { error } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      })
      return !error
    }
  } catch {
    return false
  }
  return false
}

export async function sendPasswordReset(email: string) {
  const supabase = requireSupabase()
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: getOAuthRedirectUrl(),
  })
  if (error) throw new Error(error.message)
}

export async function setupUserPassword(password: string) {
  const supabase = requireSupabase()
  const { data, error } = await supabase.auth.updateUser({
    password,
    data: { password_set: true },
  })
  if (error) throw new Error(error.message)
  return data
}

export async function signOutSupabase() {
  const supabase = getSupabaseClient()
  if (!supabase) return
  await supabase.auth.signOut().catch(() => undefined)
}

export async function deleteCurrentAccount(confirmEmail?: string): Promise<{
  transferredStores: number
  archivedStores: number
}> {
  const supabase = requireSupabase()
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new Error("Koneksi internet diperlukan untuk menghapus akun.")
  }

  const { data, error } = await supabase.functions.invoke("delete-account", {
    body: {
      confirm: true,
      ...(confirmEmail ? { confirm_email: confirmEmail.trim() } : {}),
    },
  })

  if (error) {
    let message = error.message || "Gagal menghapus akun."
    try {
      const ctx = (error as { context?: Response }).context
      if (ctx && typeof ctx.json === "function") {
        const parsed = (await ctx.json()) as { error?: string }
        if (parsed?.error) message = parsed.error
      }
    } catch {
      // Gunakan pesan error default
    }
    throw new Error(message)
  }

  const res = data as {
    success?: boolean
    error?: string
    transferred_stores?: number
    archived_stores?: number
  } | null

  if (!res || res.success === false) {
    throw new Error(res?.error || "Gagal menghapus akun.")
  }

  return {
    transferredStores: Number(res.transferred_stores ?? 0),
    archivedStores: Number(res.archived_stores ?? 0),
  }
}

export function isGoogleUser(user: User | null | undefined): boolean {
  if (!user) return false
  if (user.app_metadata?.provider === "google") return true
  const providers = user.app_metadata?.providers
  if (Array.isArray(providers) && providers.includes("google")) return true
  return false
}

/**
 * Hanya true jika user masuk lewat Google DAN belum memiliki
 * identity/provider "email" (password) maupun flag password_set.
 */
export function userNeedsPasswordSetup(user: User | null | undefined): boolean {
  if (!user) return false
  if (!isGoogleUser(user)) return false

  // Cek app_metadata.providers dari Supabase
  const providers = user.app_metadata?.providers
  if (Array.isArray(providers) && providers.includes("email")) return false

  // Cek identities[] dari Supabase (sudah terhubung Email & Google)
  if (
    Array.isArray(user.identities) &&
    user.identities.some((id) => id.provider === "email")
  ) {
    return false
  }

  // Cek flag user_metadata.password_set
  if (user.user_metadata?.password_set === true) return false

  return true
}

function generateInviteCode(length = 8): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
  let result = ""
  for (let i = 0; i < length; i++) {
    result += chars[Math.floor(Math.random() * chars.length)]
  }
  return result
}

export async function listMyStores(): Promise<PosOutletItem[]> {
  const supabase = getSupabaseClient()
  if (!supabase) return []

  const { data: userData } = await supabase.auth.getUser()
  const user = userData.user
  if (!user) return []

  const map = new Map<string, PosOutletItem>()

  // 1. Toko dari store_members
  const memberRes = await supabase
    .from("store_members")
    .select("role, store:stores(id, name, logo_url, deleted_at)")
    .eq("user_id", user.id)
    .eq("status", "active")

  if (!memberRes.error && Array.isArray(memberRes.data)) {
    for (const row of memberRes.data) {
      const store = Array.isArray(row.store) ? row.store[0] : row.store
      if (!store || store.deleted_at) continue
      const roleUpper =
        String(row.role).toLowerCase() === "owner" ? "OWNER" : "KARYAWAN"
      map.set(store.id, {
        id: store.id,
        name: store.name,
        role: roleUpper,
        typeLabel: "Outlet",
        logoUrl: store.logo_url ?? null,
        hasBrandLogo: Boolean(store.logo_url),
      })
    }
  }

  // 2. Toko yang dimiliki langsung (owner_id = user.id)
  const ownedRes = await supabase
    .from("stores")
    .select("*")
    .eq("owner_id", user.id)
    .is("deleted_at", null)

  if (!ownedRes.error && Array.isArray(ownedRes.data)) {
    for (const store of ownedRes.data as Store[]) {
      await localDb.upsertPulledStore(store)
      map.set(store.id, {
        id: store.id,
        name: store.name,
        role: "OWNER",
        typeLabel: "Outlet",
        logoUrl: store.logo_url ?? null,
        hasBrandLogo: Boolean(store.logo_url),
      })
    }
  }

  return Array.from(map.values())
}

export async function joinStoreByInviteCode(
  code: string
): Promise<PosOutletItem> {
  const supabase = requireSupabase()
  const normalized = code.trim().toUpperCase()
  const { data: storeId, error } = await supabase.rpc("join_store_by_code", {
    p_code: normalized,
  })
  if (error) throw new Error(error.message)
  if (!storeId) {
    throw new Error("Kode undangan tidak ditemukan atau sudah tidak berlaku.")
  }

  const storeRes = await supabase
    .from("stores")
    .select("*")
    .eq("id", storeId)
    .maybeSingle()

  const storeRow = storeRes.data as Store | null
  if (storeRow) {
    await localDb.upsertPulledStore(storeRow)
  }

  return {
    id: String(storeId),
    name: storeRow?.name ?? `Outlet ${normalized}`,
    role: "KARYAWAN",
    typeLabel: "Outlet",
    logoUrl: storeRow?.logo_url ?? null,
    hasBrandLogo: Boolean(storeRow?.logo_url),
  }
}

export async function createStoreInSupabase(
  payload: CreatedStorePayload
): Promise<PosOutletItem> {
  const supabase = requireSupabase()
  const { data: userData } = await supabase.auth.getUser()
  const user = userData.user
  if (!user) throw new Error("Sesi login tidak ditemukan.")

  const newStoreId =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : undefined
  const inviteCode = generateInviteCode(8)

  const insertPayload = {
    ...(newStoreId ? { id: newStoreId } : {}),
    owner_id: user.id,
    name: payload.name,
    address: payload.address,
    business_type: mapBusinessCategoryToDb(payload.category),
    country: "Indonesia",
    province: payload.provinceName,
    city: payload.regencyName,
    invite_code: inviteCode,
  }

  const { data: createdStore, error } = await supabase
    .from("stores")
    .insert(insertPayload)
    .select("*")
    .single()

  if (error || !createdStore) {
    throw new Error(error?.message ?? "Gagal mendaftarkan toko di Supabase.")
  }

  const storeRow = createdStore as Store

  // Tambahkan user sebagai Owner aktif di store_members
  await supabase.from("store_members").upsert(
    {
      store_id: storeRow.id,
      user_id: user.id,
      role: "Owner",
      status: "active",
    },
    { onConflict: "store_id,user_id" }
  )

  // Simpan store aktif di public.users
  await supabase
    .from("users")
    .update({ store_id: storeRow.id })
    .eq("id", user.id)

  // Simpan juga ke SQLite / localDb lokal (tanpa enqueue update palsu karena sudah berhasil insert di Supabase)
  await localDb.upsertPulledStore(storeRow)

  return {
    id: storeRow.id,
    name: storeRow.name,
    role: "OWNER",
    typeLabel: "Outlet",
    logoUrl: storeRow.logo_url ?? null,
    hasBrandLogo: Boolean(storeRow.logo_url),
  }
}
