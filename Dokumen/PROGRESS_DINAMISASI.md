# Progress Dinamisasi Aplikasi — Tauri POS

**Terakhir diperbarui:** 27 Desember 2026  
**Status Build Frontend:** `npm run build` (`tsc && vite build`) **LULUS (exit code 0)**  
**Status Supabase (`nolawradcdkemdyumoqs`):** Migrasi `fix_sync_pos_transaction_and_join_store`, `add_get_pos_report_summary_rpc`, & `harden_public_select_rls` **AKTIF**  
**Status Build Native:** Windows NSIS/MSI & Android Universal Release APK/AAB **LULUS (exit code 0)**

Dokumen ini mencatat seluruh progres transisi aplikasi **Tauri POS** ke arsitektur **offline-first** dinamis yang terhubung ke **SQLite fisik (`@tauri-apps/plugin-sql`)** dan **Supabase (`nolawradcdkemdyumoqs`)**. Lihat detail audit & checklist lengkap di [`Dokumen/Penyesuaian Dinamis.md`](Penyesuaian%20Dinamis.md).

---

## 1. Status Dinamisasi per Modul

| Modul / Halaman | File Utama | Status | Sumber Data Saat Ini |
| --- | --- | --- | --- |
| **Login** | `src/components/pos-login-view.tsx` | **Dinamis** | Supabase Auth (Email & Google OAuth + reset loading saat focus) |
| **Register** | `src/components/pos-register-view.tsx` | **Dinamis** | Supabase Auth (`signUpWithEmail` & Google OAuth) |
| **Lupa Kata Sandi** | `src/components/pos-forgot-password-view.tsx` | **Dinamis** | Supabase Auth (`resetPasswordForEmail`) |
| **Setup Password (Google)** | `src/components/pos-setup-password-view.tsx` | **Dinamis** | Supabase Auth (`updateUser`) |
| **Pilih Toko & Kode Undangan** | `src/components/pos-select-store-view.tsx` | **Dinamis** | `listMyStores` + RPC `join_store_by_code` (`deleted_at IS NULL`) + fallback UUID |
| **Daftar Toko Baru (2 Langkah)** | `src/components/pos-create-store-view.tsx` | **Dinamis** | `indonesia-wilayah.json` + `createStoreInSupabase` |
| **Dashboard (`Ringkasan Performa`)** | `src/components/pos-dashboard-view.tsx` | **Dinamis** | RPC `get_pos_report_summary` (cache 2 menit) + fallback SQLite `transactions` (ASC) + `products` (kecuali `isInfiniteStock`) |
| **Kasir / POS & Hold Bill** | `src/components/pos-cashier-view.tsx` | **Dinamis** | `localDb.saveTransactionAtomic` + pajak/pembulatan `storeSettings` + `cashier_id` + `cost_price` + auto-print Tauri |
| **Riwayat Transaksi & Analitik** | `src/components/pos-history-view.tsx` | **Dinamis** | SQLite `listTransactionsWithItems` + Void + Bulk Backfill (`pullTransactionsBulk`, slim select, checkpoint resume) + Tab Analitik via RPC `get_pos_report_summary` (fallback lokal) |
| **Laporan & Ekspor** | `src/components/pos-reports-view.tsx` | **Dinamis** | RPC `get_pos_report_summary` (`Rekap Bulanan/Harian`, HPP/laba aktual, pajak, metode bayar, produk terlaris) + fallback SQLite |
| **Katalog Produk & Kategori** | `pos-catalog-view.tsx`, `product-service.ts`, `category-service.ts` | **Dinamis** | SQLite + Supabase + outbox offline + upload gambar `product-images` |
| **Stok Lokal & Mutasi Stok** | `pos-stock-view.tsx`, `pos-stock-mutation-view.tsx`, `stock-service.ts` | **Dinamis** | SQLite + Supabase + outbox offline + timestamp ISO-8601 asli |
| **Antrean Sync** | `src/components/pos-sync-view.tsx` | **Dinamis** | Outbox SQLite tunggal (`sync_queue`) + Retry satuan nyata |
| **Pengguna & Tim Toko** | `pos-users-view.tsx`, `staff-service.ts` | **Dinamis** | SQLite `store_members`/`users` + Supabase (`userId` & `memberId` terpisah) |
| **Kinerja & Aktivitas Staf** | `src/components/pos-staff-performance-view.tsx` | **Dinamis** | SQLite `transactions` + `stock_history` (join `userId` akurat) |
| **Pengaturan / Info Toko** | `pos-settings-view.tsx`, `store-service.ts` | **Dinamis** | SQLite + Supabase (`stores.settings`, pajak, pembulatan, jam buka, logo `store-assets`, soft-delete) |
| **Pusat Notifikasi** | `src/components/pos-notifications-view.tsx` | **Dinamis** | SQLite/Supabase `notifications` + alert stok tipis & sync |
| **Broadcast Notifikasi** | `src/components/pos-broadcast-view.tsx` | **Dinamis** | Insert nyata ke `public.notifications` |
| **Profil Saya** | `src/components/pos-profile-view.tsx` | **Dinamis** | Supabase Auth + `public.profiles` + avatar `store-assets` |
| **Pengaturan Akun** | `src/components/pos-account-view.tsx` | **Dinamis** | Supabase Auth (`updateUser` sandi/email, `linkIdentity`/`unlinkIdentity`) + Edge Function `delete-account` |
| **Menu Pengaturan (Mobile)** | `src/components/pos-menu-view.tsx` | **Dinamis** | User login asli, logo toko asli, outlet asli (`onSwitchStore`) |
| **Kelola Langganan** | `src/components/pos-subscription-view.tsx` | **Dinamis** | `subscriptions` + `plan_features` + `subscription_history` |
| **Printer & Kustomisasi Struk** | `pos-hardware-view.tsx`, `pos-receipt-view.tsx` | **Dinamis (Per Toko)** | `localDb` per toko (`stores.settings.receipt` & `hardware_settings`) + Rust printer commands |
| **Pengingat** | `src/components/pos-reminders-view.tsx` | Default Lokal | `DEFAULT_REMINDERS` (belum dikaitkan ke scheduler/alert) |

---

## 2. File Baru & Pembersihan Dead Code

**File Baru:**
- `src/lib/product-service.ts` — CRUD & arsip/soft-delete produk offline-first + sync Supabase.
- `src/lib/stock-service.ts` — Penyesuaian stok & `stock_history` offline-first + sync Supabase.
- `src/lib/supabase-storage.ts` — Helper upload gambar ke bucket `product-images` & `store-assets` (fallback Data URL saat offline).
- `src/lib/analytics-service.ts` — Wrapper RPC `get_pos_report_summary` dengan cache memori 2 menit, invalidasi otomatis saat sync/void, & fallback SQLite saat offline.
- `supabase/functions/delete-account/index.ts` — Edge Function hapus akun permanen (status `ACTIVE`, `verify_jwt: true`).

**File Dead Code / Template Dummy yang Dihapus:**
- `src/components/pos-quick-panels.tsx`
- `src/components/pos-recent-transactions.tsx`
- `src/components/section-cards.tsx`
- `src/components/chart-area-interactive.tsx`
- `src/components/data-table.tsx`
- `src/app/dashboard/data.json`
- `src/components/nav-documents.tsx`, `nav-main.tsx`, `nav-secondary.tsx`, `nav-user.tsx`

---

## 3. Sisa Pekerjaan (Tahap Lanjutan)

1. **Manajemen Shift Kasir & Petty Cash** (UI buka/tutup shift & tabel Supabase).
2. **RBAC & Layar Kunci PIN Kasir** + fitur **Partial Refund**.
3. **Hardware Native Rust**: raw ESC/POS untuk USB Windows (pengganti `Out-Printer`), command buka Cash Drawer (`ESC p`), Bluetooth SPP, & UI pengaturan Scanner/Drawer di `PosHardwareView`.
4. **Kaitkan `PosRemindersView`** ke logika ambang stok & pengingat harian.
5. **Halaman UI Lanjutan** untuk tabel yang sudah ditarik sync: `customers`, `discounts`, `vouchers`, `tables`, `reservations`, dan KDS.
6. **Hardening RLS Supabase** (tutup policy `SELECT` terbuka `{public}`) & **uji build native Tauri**.
