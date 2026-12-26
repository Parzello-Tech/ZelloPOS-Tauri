# Progress Dinamisasi Aplikasi — Tauri POS

**Terakhir diperbarui:** 27 Desember 2026  
**Status Build Frontend:** `npm run build` (`tsc && vite build`) **LULUS (exit code 0)**

Dokumen ini mencatat seluruh progres transisi aplikasi **Tauri POS** dari UI berbasis data dummy/statis menjadi arsitektur **offline-first** dinamis yang selaras dengan skema **Supabase (`nolawradcdkemdyumoqs`)** dan siap terhubung ke **SQLite fisik (`tauri-plugin-sql`)**.

---

## 1. Ringkasan Capaian Utama

1. **Alur Auth & Onboarding Toko Lengkap** (UI + state persisten lokal, switcher bahasa `ID` / `EN` bersama).
2. **Penyelarasan Model Data dengan Supabase (`nolawradcdkemdyumoqs`)** — 24 tabel, enum/constraint, standar `products.variants` (`jsonb`), dan mapper dua arah.
3. **Arsitektur Database Lokal SQLite (Offline-First)** — skema DDL `001_initial_schema.sql`, kontrak repositori `LocalPosRepository`, driver fisik `@tauri-apps/plugin-sql` (`sqlite:tauri_pos.db`), serta fallback persisten untuk browser dev.
4. **Penghapusan Seluruh Data Dummy** — semua seed produk, kategori, transaksi, mutasi stok, laporan, aktivitas staf, hold bill, outlet, sync queue, dan notifikasi dikosongkan ke kondisi bersih.
5. **Pendinamisan Seluruh Modul POS** — Dashboard, Kasir, Hold Bill, Riwayat, Laporan, Katalog, Stok, Mutasi Stok, Pengguna/RBAC, Kinerja Staf, Sync Queue, Pengaturan Toko, dan Notifikasi.
6. **Optimasi Build** — warning `__dirname` Vite 8 dihilangkan dan *code splitting* (`React.lazy` + `Suspense`) diterapkan sehingga bundle utama turun dari **1.428,72 kB → 620,00 kB**.

---

## 2. Status Dinamisasi per Modul

| Modul / Halaman | File Utama | Status | Sumber Data Saat Ini |
| --- | --- | --- | --- |
| **Login** | `src/components/pos-login-view.tsx` | Simulasi (Siap Supabase Auth) | `localStorage` |
| **Register** | `src/components/pos-register-view.tsx` | Simulasi (Siap Supabase Auth) | `localStorage` |
| **Lupa Kata Sandi** | `src/components/pos-forgot-password-view.tsx` | Simulasi (Siap Supabase Auth) | Form & state lokal |
| **Setup Password (Google)** | `src/components/pos-setup-password-view.tsx` | Simulasi (Siap Supabase Auth) | `localStorage` (wajib tanpa skip) |
| **Pilih Toko & Kode Undangan** | `src/components/pos-select-store-view.tsx` | Dinamis Lokal (Siap RPC) | `localDb.upsertStore` + `localStorage` |
| **Daftar Toko Baru (2 Langkah)** | `src/components/pos-create-store-view.tsx` | Dinamis Offline-First | `indonesia-wilayah.json` (38 prov, 514 kota/kab) + `localDb` |
| **Dashboard (`Ringkasan Performa`)** | `src/components/pos-dashboard-view.tsx` | **Dinamis** | `localDb.listTransactions(storeId)` + `products` |
| **Kasir / POS & Hold Bill** | `src/components/pos-cashier-view.tsx` | **Dinamis** | `localDb.saveTransactionAtomic` + `hold_bills` per toko |
| **Riwayat Transaksi** | `src/components/pos-history-view.tsx` | **Dinamis** | `localDb.listTransactionsWithItems(storeId)` |
| **Laporan & Ekspor** | `src/components/pos-reports-view.tsx` | **Dinamis** | `localDb.listTransactionsWithItems(storeId)` |
| **Katalog Produk & Kategori** | `src/components/pos-catalog-view.tsx` | **Dinamis** | `localDb` per toko (`products`, `categories`) |
| **Stok Lokal & Mutasi Stok** | `pos-stock-view.tsx`, `pos-stock-mutation-view.tsx` | **Dinamis** | `localDb` per toko (`stock_history`) |
| **Antrean Sync** | `src/components/pos-sync-view.tsx` | **Dinamis** | `localDb` per toko (`sync_queue`) |
| **Pengguna & Hak Akses** | `src/components/pos-users-view.tsx` | **Dinamis** | `localDb` per toko (`Owner` / `Karyawan` / `Pelanggan`) |
| **Kinerja & Aktivitas Staf** | `src/components/pos-staff-performance-view.tsx` | **Dinamis** | `localDb.listTransactions` + `localDb.listStockHistory` |
| **Pengaturan Toko** | `src/components/pos-settings-view.tsx` | **Dinamis** | `localDb` per toko (`store_settings`) |
| **Pusat Notifikasi** | `src/components/pos-notifications-view.tsx` | **Dinamis** | Kondisi stok rendah & antrean sync (tanpa dummy) |
| **Printer & Kustomisasi Struk** | `pos-hardware-view.tsx`, `pos-receipt-view.tsx` | **Dinamis (Per Toko)** | `localDb` per toko (`hardware_settings`, `receipt_settings`) + Rust native printer commands |
| **Pengingat** | `src/components/pos-reminders-view.tsx` | Default Lokal | `DEFAULT_REMINDERS` (konfigurasi awal) |
| **Kelola Langganan** | `src/components/pos-subscription-view.tsx` | Statis (Menunggu Cloud) | Menunggu tabel `subscription_plans` & `subscriptions` |

---

## 3. Data Dummy yang Telah Dihapus

Seluruh array seed dummy berikut telah dikosongkan (`[]` / `0`):
- `INITIAL_POS_PRODUCTS` & `INITIAL_STOCK_MOVEMENTS` (`src/lib/pos-catalog.ts`)
- `INITIAL_SYNC_QUEUE` (`src/lib/pos-sync.ts`)
- `INITIAL_POS_USERS` (`src/lib/pos-users.ts`)
- `INITIAL_OUTLETS` (`src/components/pos-select-store-view.tsx`)
- Sample `HOLD-001` (`src/components/pos-cashier-view.tsx`)
- `SAMPLE_TRANSACTIONS` & `ANALYTICS_DATA` dummy (`src/components/pos-history-view.tsx`)
- `DAILY_RECAP_DATA`, `PAYMENT_METHOD_SUMMARY`, `TOP_PRODUCTS_TODAY` (`src/components/pos-reports-view.tsx`)
- `SAMPLE_ACTIVITIES`, `baseStats`, & log palsu (`src/components/pos-staff-performance-view.tsx`)
- `PERIOD_METRICS` dummy (`src/components/pos-dashboard-view.tsx`)
- `recentTransactions` (`src/components/pos-recent-transactions.tsx`)
- `INITIAL_NOTIFICATIONS` (`src/components/pos-notifications-view.tsx`)

---

## 4. Artefak Arsitektur & Dokumentasi Terkait

- [`src/types/database.ts`](../src/types/database.ts) — Model data TypeScript lengkap (24 tabel Supabase + RPC + standar `ProductVariantJson` & `SelectedVariantJson`).
- [`src/lib/supabase-mappers.ts`](../src/lib/supabase-mappers.ts) — Mapper dua arah UI ↔ Supabase (`products`, `stock_history`, `users`, `stores`, `business_type`).
- [`src-tauri/sql/001_initial_schema.sql`](../src-tauri/sql/001_initial_schema.sql) — Skema SQLite 3 (WAL mode, FK ON, index, `shifts`, `cash_movements`, `sync_queue`).
- [`src/lib/local-db.ts`](../src/lib/local-db.ts) — Kontrak `LocalPosRepository`, helper `isTauriRuntime`, *exponential backoff*, dan `createSyncQueueEntry`.
- [`src/lib/local-sqlite-driver.ts`](../src/lib/local-sqlite-driver.ts) — Driver SQLite fisik via `@tauri-apps/plugin-sql` (`sqlite:tauri_pos.db`).
- [`src/lib/local-db-store.ts`](../src/lib/local-db-store.ts) — Store repositori yang otomatis memakai SQLite di Tauri dan fallback persisten di browser.
- [`src/lib/indonesia-wilayah.json`](../src/lib/indonesia-wilayah.json) — Data statis offline-first (38 provinsi, 514 kota/kabupaten, 24.8 KB).
- [`src/hooks/use-app-lang.ts`](../src/hooks/use-app-lang.ts) & [`src/components/language-switcher.tsx`](../src/components/language-switcher.tsx) — Switcher bahasa `ID` / `EN` bersama.
- [`Dokumen/SUPABASE_SCHEMA.md`](SUPABASE_SCHEMA.md) — Dokumentasi skema, trigger, RPC, ERD, & gap analysis Supabase.
- [`Dokumen/LOCAL_SQLITE_ARCHITECTURE.md`](LOCAL_SQLITE_ARCHITECTURE.md) — Dokumentasi arsitektur offline-first & outbox sync.

---

## 5. Pekerjaan Berikutnya (Integrasi Cloud & Fitur Lanjutan)

1. **Sambungkan `@supabase/supabase-js`** ke project `nolawradcdkemdyumoqs`:
   - Auth nyata (Email/Password, Google OAuth, Lupa Password, Setup Password).
   - RPC `join_store_by_code` untuk modal **Gabung ke Toko**.
   - Sinkronisasi `sync_queue` → RPC `sync_pos_transaction` & master data.
2. **Aktifkan background Sync Worker** (deteksi online/offline + *exponential backoff* + retry otomatis).
3. **Bangun Modul yang Belum Ada UI-nya**:
   - Manajemen Shift Kasir (tabel `shifts` & `cash_movements` sudah siap di SQLite).
   - Layar Kunci / Input PIN Kasir.
   - Manajemen Meja (`tables`), Reservasi (`reservations`), Pelanggan (`customers`), Diskon/Voucher (`discounts`, `vouchers`), dan KDS.
4. **Pengujian Build Native Tauri**: jalankan `npm run tauri build` / `cargo check` untuk memastikan kompilasi `tauri-plugin-sql` di Desktop dan Android berjalan bersih.
5. ~~**Isolasi Pengaturan Perangkat**~~: **Selesai** — `hardwareSettings` & `receiptSettings` sudah dipisah per toko (`activeStoreKey`) di `localDb`.
