import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from "jsr:@supabase/supabase-js@2"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  })
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  if (req.method !== "POST") {
    return jsonResponse(
      { success: false, error: "Method not allowed" },
      405
    )
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")
    const supabaseAnonKey =
      Deno.env.get("SUPABASE_ANON_KEY") ??
      Deno.env.get("SUPABASE_PUBLISHABLE_KEY")
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return jsonResponse(
        {
          success: false,
          error: "Konfigurasi environment Edge Function belum lengkap.",
        },
        500
      )
    }

    const authHeader = req.headers.get("Authorization")
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return jsonResponse(
        { success: false, error: "Token autentikasi tidak ditemukan." },
        401
      )
    }

    // Validasi konfirmasi eksplisit dari client
    let body: { confirm?: boolean; confirm_email?: string } = {}
    try {
      body = (await req.json()) as { confirm?: boolean; confirm_email?: string }
    } catch {
      body = {}
    }

    if (body.confirm !== true) {
      return jsonResponse(
        {
          success: false,
          error: "Konfirmasi penghapusan akun diperlukan.",
        },
        400
      )
    }

    // Verifikasi JWT pengguna pemanggil
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    })

    const { data: userData, error: userErr } = await userClient.auth.getUser()
    if (userErr || !userData.user) {
      return jsonResponse(
        { success: false, error: "Sesi tidak valid atau telah berakhir." },
        401
      )
    }

    const user = userData.user
    const userId = user.id

    // Jika client mengirimkan confirm_email, pastikan cocok dengan email akun
    if (
      body.confirm_email &&
      user.email &&
      body.confirm_email.trim().toLowerCase() !== user.email.trim().toLowerCase()
    ) {
      return jsonResponse(
        {
          success: false,
          error: "Email konfirmasi tidak sesuai dengan akun yang sedang login.",
        },
        400
      )
    }

    // Admin client (service role) untuk operasi hapus akun lintas tabel & auth.users
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })

    // 1. Tangani toko yang dimiliki user (owner_id memiliki FK NO ACTION ke auth.users & public.users)
    const { data: ownedStores, error: ownedErr } = await adminClient
      .from("stores")
      .select("id, deleted_at")
      .eq("owner_id", userId)

    if (ownedErr) {
      return jsonResponse(
        { success: false, error: `Gagal memeriksa toko: ${ownedErr.message}` },
        500
      )
    }

    let transferredStores = 0
    let archivedStores = 0
    const nowIso = new Date().toISOString()

    for (const store of ownedStores ?? []) {
      const { data: coOwners } = await adminClient
        .from("store_members")
        .select("user_id")
        .eq("store_id", store.id)
        .eq("role", "Owner")
        .eq("status", "active")
        .neq("user_id", userId)
        .limit(1)

      const nextOwnerId = coOwners?.[0]?.user_id ?? null

      if (nextOwnerId && !store.deleted_at) {
        const { error: transferErr } = await adminClient
          .from("stores")
          .update({ owner_id: nextOwnerId })
          .eq("id", store.id)

        if (transferErr) {
          return jsonResponse(
            {
              success: false,
              error: `Gagal memindahkan kepemilikan toko: ${transferErr.message}`,
            },
            500
          )
        }
        transferredStores += 1
      } else {
        const { error: archiveErr } = await adminClient
          .from("stores")
          .update({
            owner_id: null,
            deleted_at: store.deleted_at ?? nowIso,
          })
          .eq("id", store.id)

        if (archiveErr) {
          return jsonResponse(
            {
              success: false,
              error: `Gagal mengarsipkan toko: ${archiveErr.message}`,
            },
            500
          )
        }
        if (!store.deleted_at) archivedStores += 1
      }
    }

    // 2. Putus referensi FK NO ACTION pada transactions & SET NULL pada stock_history
    //    agar riwayat penjualan/stok toko tetap utuh tanpa menghambat hapus akun
    const { error: txErr } = await adminClient
      .from("transactions")
      .update({ cashier_id: null })
      .eq("cashier_id", userId)

    if (txErr) {
      return jsonResponse(
        {
          success: false,
          error: `Gagal memperbarui referensi transaksi: ${txErr.message}`,
        },
        500
      )
    }

    await adminClient
      .from("stock_history")
      .update({ cashier_id: null })
      .eq("cashier_id", userId)

    // 3. Hapus keanggotaan toko & FCM tokens user
    await adminClient.from("store_members").delete().eq("user_id", userId)
    await adminClient.from("user_fcm_tokens").delete().eq("user_id", userId)

    // 4. Hapus baris public.users (tidak otomatis CASCADE dari auth.users)
    const { error: publicUserErr } = await adminClient
      .from("users")
      .delete()
      .eq("id", userId)

    if (publicUserErr) {
      return jsonResponse(
        {
          success: false,
          error: `Gagal menghapus data user: ${publicUserErr.message}`,
        },
        500
      )
    }

    // 5. Bersihkan file avatar milik user di Storage bucket `store-assets` (best effort)
    try {
      const folder = `avatars/${userId}`
      const { data: avatarFiles } = await adminClient.storage
        .from("store-assets")
        .list(folder, { limit: 100 })
      if (avatarFiles && avatarFiles.length > 0) {
        const paths = avatarFiles.map((f) => `${folder}/${f.name}`)
        await adminClient.storage.from("store-assets").remove(paths)
      }
    } catch {
      // Jangan batalkan penghapusan akun hanya karena pembersihan avatar gagal
    }

    // 6. Hapus akun utama di auth.users (otomatis CASCADE ke profiles, identities, sessions, notifications)
    const { error: deleteAuthErr } = await adminClient.auth.admin.deleteUser(
      userId
    )
    if (deleteAuthErr) {
      return jsonResponse(
        {
          success: false,
          error: `Gagal menghapus akun autentikasi: ${deleteAuthErr.message}`,
        },
        500
      )
    }

    return jsonResponse({
      success: true,
      transferred_stores: transferredStores,
      archived_stores: archivedStores,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return jsonResponse({ success: false, error: msg }, 500)
  }
})
