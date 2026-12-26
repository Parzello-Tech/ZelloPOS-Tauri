# Audit Dinamisasi Database (SQLite & Supabase), Mock/Dummy, & Temuan Janggal — Tauri POS

**Tanggal Audit:** 27 Desember 2026  
**Cakupan:** Seluruh halaman/fitur Frontend (`src/`), Backend Rust (`src-tauri/`), Skema SQLite (`src-tauri/sql/001_initial_schema.sql`), Sinkronisasi (`src/lib/sync-engine.ts`), dan RPC/Skema Supabase (`nolawradcdkemdyumoqs`).

---

## 1. Ringkasan Eksekutif

Aplikasi **Tauri POS** sudah memiliki fondasi **Supabase Auth**, **Pull Sync** (delta/inkremental), dan **Driver SQLite (`@tauri-apps/plugin-sql`)**, namun **belum sepenuhnya dinamis dan belum aman untuk produksi** karena ditemukan beberapa masalah kritis:

1. **SQLite Fisik Bermasalah Parah di Runtime Tauri**: Parser migrasi DDL melewatkan hampir semua `CREATE TABLE` utama karena bug filter komentar `--`, sementara sebagian besar operasi `localDb` masih memakai `localStorage` dan `listTransactionsWithItems()` tidak pernah membaca tabel `transaction_items` di SQLite.
2. **Sinkronisasi Dua Arah Belum Utuh**: CRUD **Produk** dan **Penyesuaian Stok** hanya tersimpan lokal (tidak pernah di-push ke Supabase sehingga akan tertimpa saat sync berikutnya), sedangkan `sync_queue` terbelah menjadi **dua antrean berbeda** (`ui_sync_queue` vs `tauri-pos-sql:sync_queue`), dan error RPC `sync_pos_transaction` ditelan diam-diam.
3. **Masih Banyak Halaman/Bagian Memakai Data Mock, Dummy, atau Simulasi**: Terutama pada **Kelola Langganan**, **Profil Saya**, **Pengaturan Akun**, **Broadcast Notifikasi**, **Menu Pengaturan (Outlet/Profil)**, **Analitik Riwayat (`soldPresets`)**, **Tanggal Mutasi Stok**, **Tanggal & Data Pusat Notifikasi**, **Retry Satuan di Sync**, dan **Estimasi Laba 42%**.
4. **Beberapa Fitur Inti Belum Selesai & Ada Bug Logika Janggal**: Tidak ada aksi Void/Refund, Shift Kasir belum punya UI, RBAC & PIN belum berjalan, PPN masih hardcoded `11%`, `PosStaffPerformanceView` selalu menampilkan omzet `Rp 0` karena salah join ID, dan grafik Dashboard terbalik secara kronologis.

---

## 2. Temuan Kritis Arsitektur Database (SQLite & Supabase)

### 2.1. [KRITIS] Parser Migrasi SQLite Melewatkan Hampir Semua `CREATE TABLE`
- **Lokasi:** `src/lib/local-sqlite-driver.ts` (baris 33–39) & `src-tauri/sql/001_initial_schema.sql`
- **Masalah:**
  ```ts
  const statements = schemaSql
    .split(";")
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !s.startsWith("--"))
  ```
  Pada `001_initial_schema.sql`, komentar blok `-- ----` berada di atas banyak statement SQL. Saat di-split dengan `;`, potongan statement **dimulai dengan `--`** sehingga **dibuang oleh `.filter(!s.startsWith("--"))`**.
- **Tabel & PRAGMA yang GAGAL dibuat di SQLite fisik:**
  - `PRAGMA journal_mode = WAL` (dilewati!)
  - `app_meta`, `profiles`, **`categories`**, **`customers`**, **`transactions`**, **`shifts`**, **`sync_queue`** — semuanya **TIDAK PERNAH DIBUAT!**
- **Dampak:** Query `sqliteListProducts()` (`LEFT JOIN categories`), `sqliteSaveTransaction()`, `sqliteListTransactions()`, `sqliteListCategories()`, dll. gagal dengan error `no such table` di Tauri Native, tetapi error-nya **ditelan diam-diam** oleh `.catch(() => null)` / `.catch(() => false)` di `local-db-store.ts`!

### 2.2. [KRITIS] `listTransactionsWithItems()` & `listTransactionItems()` Tidak Pernah Membaca SQLite
- **Lokasi:** `src/lib/local-db-store.ts` (baris 84–95, 315–329)
- **Masalah:**
  - `localDb.init()` menghapus `tauri-pos-sql:transaction_items` dari `localStorage` saat berjalan di Tauri Native.
  - `sqliteSaveTransaction()` menyimpan item ke tabel SQLite `transaction_items`.
  - Namun `listTransactionItems()` dan `listTransactionsWithItems()` **hanya membaca `readTable("transaction_items")` dari `localStorage`** — tidak ada fungsi `sqliteListTransactionItems` sama sekali!
- **Dampak:** Di build Tauri Desktop/Android, **seluruh item transaksi pada Riwayat, Struk Digital, dan Laporan Produk Terlaris akan kosong (`items: []`)**.

### 2.3. [KRITIS] Sebagian Besar Data Masih Disimpan di `localStorage`, Bukan SQLite
- **Lokasi:** `src/lib/local-db-store.ts` & `src/lib/sync-engine.ts`
- **Masalah:** Meskipun `001_initial_schema.sql` sudah mendefinisikan 19 tabel, `local-sqlite-driver.ts` hanya mengimplementasikan operasi parsial untuk `stores`, `categories`, `products`, `stock_history`, `transactions`, `customers`.
- **Yang masih hanya di `localStorage` (tidak masuk SQLite):**
  - `sync_queue` (outbox utama `tauri-pos-sql:sync_queue` tidak memakai tabel SQLite `sync_queue`)
  - `shifts` & `cash_movements`
  - `upsertProduct()`, `recordStockHistory()`, `replaceCategories(storeId, names)` hanya menulis ke `localStorage`, bukan SQLite!
  - Data hasil pull Supabase di `sync-engine.ts`: `db_store_members`, `db_discounts`, `db_vouchers`, `db_customers`, `db_tables`, `db_reservations`, `db_notifications`, `db_subscription`, `sync_cursors` semuanya dibuang ke `localStorage` via `writeStoreScopedJson()`, bukan ke tabel SQLite yang sudah disiapkan (`store_members`, `discounts`, `vouchers`, `customers`, `dining_tables`, `reservations`, `local_settings`).
  - `hold_bills`, `ui_sync_queue`, `ui_users`, `ui_role_permissions`, `hardware_settings`, `receipt_settings`, `store_settings`, `tauri-pos-reminders`, `tauri-pos-custom-printers`, `tauri-pos-outlets`.

### 2.4. [KRITIS] Dua Antrean Sinkronisasi Terpisah (`ui_sync_queue` vs `tauri-pos-sql:sync_queue`)
- **Lokasi:** `src/App.tsx` (baris 670, 742, 1020), `src/components/pos-sync-view.tsx`, `src/lib/local-db-store.ts`, `src/lib/sync-engine.ts`
- **Masalah:**
  - `PosSyncView` dan badge header (`pendingSyncCount`) membaca state `syncQueue` di `App.tsx` yang disimpan di `ui_sync_queue`.
  - Sementara `sync-engine.ts` (`pushPendingQueue`) membaca antrean sebenarnya dari `localDb.listPendingSync()` (`tauri-pos-sql:sync_queue`).
- **Dampak:**
  - Saat background auto-sync (`startAutoSyncWatcher`) berhasil mengunggah transaksi, tampilan `PosSyncView` tetap menampilkan status `"Tertunda"` sampai user klik manual.
  - Item `sync_queue` dari `upsertStore` / entitas lain tidak muncul di `PosSyncView`.

### 2.5. [KRITIS] Bug & Ketidakcocokan pada RPC `sync_pos_transaction` (Supabase vs Frontend)
- **Lokasi:** `src/lib/sync-engine.ts` (baris 69–83) & fungsi Postgres `public.sync_pos_transaction` di Supabase
- **Temuan langsung dari definisi SQL `public.sync_pos_transaction`:**
  1. **Error ditelan diam-diam:** `sync_pos_transaction` memiliki blok `EXCEPTION WHEN OTHERS THEN RETURN jsonb_build_object('success', false, 'error', SQLERRM);` sehingga HTTP response tetap `200 OK` dengan `error: null`. `sync-engine.ts` hanya mengecek `if (error)` dan **tidak pernah mengecek `data?.success === false`**, akibatnya transaksi yang **gagal masuk Supabase** tetap ditandai **`synced`** secara keliru!
  2. **Tidak idempoten:** Tidak ada `ON CONFLICT (id) DO NOTHING` pada `INSERT INTO public.transactions`. Jika retry terjadi setelah timeout jaringan, RPC gagal dengan error duplicate key.
  3. **Banyak field hilang saat sync ke Supabase:** `sync_pos_transaction` tidak menerima/menyimpan `local_id` (nomor struk), `notes`, `customer_id`, `created_at` (waktu asli transaksi offline diganti `NOW()` server), serta pada `transaction_items` tidak menyimpan `product_sku`, `cost_price`, `selected_variants`, `discount_applied`, `notes`.
  4. **Tidak mencatat `stock_history` & tidak memotong stok varian:** RPC hanya menjalankan `UPDATE public.products SET stock_quantity = stock_quantity - qty`, tidak memperbarui `variants` JSONB dan tidak menulis baris `'sale'` ke `public.stock_history`.
  5. **Keamanan:** `sync_pos_transaction` adalah `SECURITY DEFINER` tanpa memverifikasi `auth.uid()` atau keanggotaan toko (`is_store_member(p_store_id)`).

### 2.6. [KRITIS] CRUD Produk & Penyesuaian Stok Tidak Pernah Di-Sync ke Supabase
- **Lokasi:** `src/components/pos-catalog-view.tsx` (baris 473–548, 744), `src/components/pos-stock-view.tsx` (baris 133–166), `src/App.tsx` (baris 709–739)
- **Masalah:**
  - Menambah, mengubah, mengarsipkan, atau menghapus **Produk** hanya mengubah state React dan SQLite lokal (`localDb.replaceProducts`), **tidak pernah mengirim ke Supabase maupun masuk `sync_queue`**.
  - Mengubah **Stok** (`+`, `-`, Opname Manual) hanya mengubah state lokal & SQLite, **tidak pernah dikirim ke Supabase (`products.stock_quantity` & `stock_history`)**.
  - Kategori (`category-service.ts`) sudah langsung ke Supabase saat online, tetapi saat **offline** `updateCategoryInSupabase` dan `deleteCategoryInSupabase` langsung return tanpa menyimpan ke SQLite atau `sync_queue`.
- **Dampak:** Begitu auto-sync (tiap 3 menit) atau Pull-to-Refresh berjalan, `pullStoreMasterData()` akan **menimpa dan menghapus seluruh produk baru, perubahan harga, dan penyesuaian stok lokal** dengan data lama dari Supabase!

### 2.7. [TINGGI] Hilangnya Metadata & Side-Effect saat Load/Switch Toko
- **Lokasi:** `src/App.tsx` (baris 295–336, 722–739), `src/lib/supabase-auth.ts` (baris 226, 261, 333), `src/lib/local-sqlite-driver.ts` (baris 349)
- **Masalah:**
  1. `listMyStores()`, `joinStoreByInviteCode()`, dan `createStoreInSupabase()` memanggil `localDb.upsertStore(store)` (bukan `upsertPulledStore`), sehingga **setiap kali daftar toko dimuat, antrean `sync_queue` dikotori job `store UPDATE` palsu**.
  2. `App.tsx` `handleSelectStore()` memanggil `localDb.upsertPulledStore({...})` dengan field kosong/hardcoded (`owner_id: null`, `address: null`, `phone: null`, `business_type: "RETAIL"`, `province: null`, `city: null`, `invite_code: null`) — **menimpa data toko asli di SQLite** setiap kali user memilih toko sampai sync berikutnya selesai.
  3. `App.tsx` `useEffect` auto-persist `stockMovements` mengisi `reference_id: null, cashier_id: null` dan `sqliteReplaceStockHistory()` juga hardcode `cashier_id = null`, **menghapus data `cashier_id` dan `reference_id`** yang sebelumnya sudah ditarik dari Supabase!

---

## 3. Matriks Status Dinamisasi Semua Halaman & Fitur

| No | Halaman / Modul | File Utama | SQLite Lokal | Supabase Cloud | Mock / Dummy / Simulasi? | Status |
|---|---|---|---|---|---|---|
| 1 | **Login** | `pos-login-view.tsx` | - | Ya (Email & Google OAuth) | Tidak (minor: `isGoogleLoading` bisa macet di Tauri) | Perlu Penyesuaian Kecil |
| 2 | **Register** | `pos-register-view.tsx` | - | Ya (`signUpWithEmail` & Google) | Tidak | Berjalan (minor UI lang) |
| 3 | **Lupa Kata Sandi** | `pos-forgot-password-view.tsx` | - | Ya (`resetPasswordForEmail`) | Tidak | Berjalan (minor UI lang) |
| 4 | **Setup Password (Google)** | `pos-setup-password-view.tsx` | - | Ya (`updateUser`) | Tidak | Berjalan (minor UI lang) |
| 5 | **Pilih Toko & Kode Undangan** | `pos-select-store-view.tsx` | Parsial (lewat `localDb`) | Ya (`listMyStores`, RPC `join_store_by_code`) | Fallback offline pakai ID non-UUID `store-...`; bocor cache antar-user | Perlu Perbaikan |
| 6 | **Daftar Toko Baru** | `pos-create-store-view.tsx` | Parsial | Ya (`createStoreInSupabase`) | Delay simulasi `setTimeout(300)` | Perlu Penyesuaian Kecil |
| 7 | **Dashboard** | `pos-dashboard-view.tsx` | Ya (transaksi & produk) | Via Sync Pull (maks 200 tx terakhir) | Tidak, tapi grafik urut terbalik & `lowStock` abaikan `isInfiniteStock` | Perlu Perbaikan |
| 8 | **Kasir (POS) & Hold Bill** | `pos-cashier-view.tsx` | Transaksi: Ya (bug DDL); Hold Bill: hanya `localStorage` | Push via `sync_queue` (banyak field hilang/null) | **Ya**: PPN hardcode `11%`, Auto Print & Cash Drawer hanya simulasi toast | Perlu Perbaikan Besar |
| 9 | **Riwayat Transaksi & Analitik** | `pos-history-view.tsx` | Header: Ya; Items: **Patah di Tauri Native** | Via Sync Pull (`pullOlderTransactions` tidak dipakai) | **Ya**: `topProducts` pakai `soldPresets = [65,44,17,13,9]`; `ANALYTICS_DATA` kosong statis; `cashier: "Kasir"`; `Kembalian: Rp 0`; **Void/Refund tidak ada** | Perlu Perbaikan Besar |
| 10 | **Katalog Produk** | `pos-catalog-view.tsx` | Lokal (bug DDL `categories`) | **Tidak!** Produk CRUD tidak pernah push ke Supabase | Default form `"Minuman"` & `nasi-goreng.svg`; upload foto Base64 (bukan Storage) | Perlu Perbaikan Besar |
| 11 | **Kategori Produk** | `pos-catalog-view.tsx` + `category-service.ts` | Parsial (bug DDL `categories`) | Ya saat online; **gagal/hilang saat offline** | Tidak | Perlu Perbaikan |
| 12 | **Kelola Stok Lokal** | `pos-stock-view.tsx` | Lokal saja | **Tidak!** Perubahan stok tidak pernah push ke Supabase | Tidak mendukung varian; timestamp bukan ISO (`14.30`) | Perlu Perbaikan Besar |
| 13 | **Mutasi / Riwayat Stok** | `pos-stock-mutation-view.tsx` | Lokal saja | Pull saja (push tidak ada) | **Ya (Parah)**: Tanggal & filter periode **hardcode `2026-12-20` s/d `2026-12-14` berdasarkan index array!** | Rusak / Masih Dummy |
| 14 | **Laporan Laba & HPP** | `pos-reports-view.tsx` | Items **patah di Tauri Native** | Via Sync Pull | **Ya**: `Est. Laba Kotor` hardcode `42%` omzet; `Pajak` selalu `Rp 0`; kategori produk hardcode `"-"` | Perlu Perbaikan Besar |
| 15 | **Antrean Sync** | `pos-sync-view.tsx` | **Tidak** (hanya `localStorage` `ui_sync_queue`) | Parsial (`syncAllPending` panggil `runFullSync`) | **Ya**: `lastSyncedAt` hardcode `"21:14"`; tombol `Retry` satuan **100% simulasi `setTimeout`**; toggle `autoSync` & `Uji Offline` hanya state lokal | Perlu Perbaikan Besar |
| 16 | **Printer & Perangkat** | `pos-hardware-view.tsx` | **Tidak** (`localStorage` saja) | Lokal perangkat (wajar), tapi `customPrinters` global | Default printer dummy (`EPSON TM-T82`, `192.168.1.200`); **tidak ada UI Cash Drawer & Scanner**; Bluetooth belum ada | Belum Selesai |
| 17 | **Kustomisasi Struk** | `pos-receipt-view.tsx` | Ya (di `stores.settings.receipt`) | Ya (`receipt-service.ts`) | Default telp/alamat dummy; badge `PRO` watermark tidak cek langganan | Cukup Baik (minor) |
| 18 | **Pengguna & Staf Toko** | `pos-users-view.tsx` | **Tidak** (`localStorage` `db_store_members`) | Ya (`staff-service.ts`, online-only) | **Tidak ada UI RBAC / PIN**; badge `"Owner"` & `"Anda"` tidak cek user login asli | Perlu Perbaikan |
| 19 | **Kinerja & Aktivitas Staf** | `pos-staff-performance-view.tsx` | Ya (transaksi & stok) | Via Sync Pull | **Bug Kritis**: Join `tx.cashier_id` vs `store_members.id` -> **semua staf selalu `Rp 0` & `0 transaksi`**; kategori `Login/Kas` selalu kosong | Rusak (Bug Join ID) |
| 20 | **Pengaturan / Info Toko** | `pos-settings-view.tsx` | Ya (`stores`) + `localStorage` | Ya (`store-service.ts`), kecuali jam operasional hilang | **Hapus Toko** hanya toast placeholder; logo simpan Base64; **tidak ada UI PPN/Rounding/Overstock** | Belum Selesai |
| 21 | **Pusat Notifikasi** | `pos-notifications-view.tsx` | **Tidak** | **Tidak!** Padahal `sync-engine.ts` sudah tarik `notifications` | **Ya**: Tanggal hardcode `"MINGGU, 20 DESEMBER 2026"`; Mailbox & Void selalu kosong; status baca tidak dipersist | Belum Terhubung DB |
| 22 | **Notifikasi & Pengingat** | `pos-reminders-view.tsx` | **Tidak** (`localStorage` global) | **Tidak** | **100% tidak berpengaruh** ke fitur mana pun; uji notif hanya toast | Belum Fungsional |
| 23 | **Broadcast Notifikasi** | `pos-broadcast-view.tsx` | **Tidak** | **Tidak** | **100% Simulasi** — klik kirim hanya menampilkan toast dan mengosongkan form | Mock / Simulasi |
| 24 | **Kelola Langganan** | `pos-subscription-view.tsx` | **Tidak** | **Tidak!** Padahal `sync-engine.ts` sudah tarik `subscriptions` | **100% Dummy Statis** (`Bisnis Skalabel`, 4 riwayat palsu `GPA.17918...`, fitur statis) | Mock / Statis |
| 25 | **Profil Saya** | `pos-profile-view.tsx` | **Tidak** | **Tidak** | **100% Dummy** (`Kasir Utama`, `owner@tauripos.local`, `25 April 2026`, Google selalu terhubung, avatar tidak disimpan) | Mock / Statis |
| 26 | **Pengaturan Akun** | `pos-account-view.tsx` | **Tidak** | **Tidak** | **100% Simulasi** (Ganti password, Ubah email, Putus/Tautkan Google, Hapus akun hanya mengubah `useState`/toast) | Mock / Simulasi |
| 27 | **Menu Pengaturan (Mobile)** | `pos-menu-view.tsx` | **Tidak** | **Tidak** | **Ya**: Profil hardcode `Kasir Utama` / `owner@tauripos.local`; outlet dummy `"Cabang Selatan"`; ganti outlet tidak mengganti `selectedStoreId`; logo SVG hardcode | Mock / Belum Dinamis |
| 28 | **Sidebar Navigasi** | `app-sidebar.tsx` | Parsial | Ya (user & daftar toko) | Banner langganan hardcode `"Bisnis Skalabel — Aktif"` | Perlu Penyesuaian Kecil |

---

## 4. Rincian UI / Fitur yang Masih Menggunakan Data Mock, Dummy, atau Simulasi

### 4.1. Halaman & Komponen Aktif yang Masih Dummy / Simulasi
1. **`src/components/pos-subscription-view.tsx`**
   - Baris 15–56, 199–215: Hardcode paket `"Bisnis Skalabel"`, masa berlaku `"Selamanya (Free)"`, array `PLAN_FEATURES`, dan 4 riwayat tagihan palsu (`GPA.179185324215`, `GPA.179184802455`, `GPA.179184005978`, `GPA.179183801977` tertanggal `"13 Oktober 2026"`).
   - Padahal `sync-engine.ts` sudah menarik data dari `public.subscriptions` + `subscription_plans` ke key `db_subscription`, dan Supabase memiliki tabel `plan_features` serta `subscription_history`.
2. **`src/components/app-sidebar.tsx`**
   - Baris 517–521: Banner promo langganan hardcode `"Bisnis Skalabel"` + badge `"Aktif"`, tidak membaca langganan aktual toko.
3. **`src/components/pos-profile-view.tsx`**
   - Baris 37–41 & `src/App.tsx` baris 1173 (`<PosProfileView onBack={goBack} />`): Tanpa props dari Supabase Auth/Profile, selalu menampilkan `"Kasir Utama"`, `"owner@tauripos.local"`, `"OWNER"`, `"25 April 2026"`, dan status `"Terhubung dengan Google"`.
   - Perubahan avatar hanya tersimpan di state memori sementara; tombol Putus Koneksi Google hanya menampilkan toast placeholder.
4. **`src/components/pos-account-view.tsx`**
   - Baris 73–115, 322–485: Hardcode `email = "owner@tauripos.local"` dan `googleLinked = true`.
   - `handleSavePassword`, `handleSaveEmail`, tautkan/putus Google, dan Hapus Akun **seluruhnya simulasi lokal** (tidak memanggil `supabase.auth.updateUser`, `linkIdentity`, `unlinkIdentity`, maupun backend hapus akun).
5. **`src/components/pos-menu-view.tsx`**
   - Baris 45–80: Logo toko hardcode SVG huruf "S" ungu (`StoreLogoMark`), bukan logo toko aktif.
   - Baris 100–106: Daftar outlet hardcode dummy `{ id: "branch-1", name: "Cabang Selatan", subtitle: "Cabang • Offline-First" }`.
   - Baris 222–245: Kartu profil hardcode `"KU"`, `"Kasir Utama"`, `"Owner"`, `"owner@tauripos.local"`.
6. **`src/components/pos-broadcast-view.tsx`**
   - Baris 89–103: `handleSend()` hanya menampilkan `toast.success(...)` tanpa insert ke `public.notifications` dan tanpa memicu Edge Function `push-notification`.
7. **`src/components/pos-history-view.tsx`**
   - Baris 124–147 & 437: `ANALYTICS_DATA` memiliki `points: []` statis sehingga grafik **Tren Penjualan** di tab *Tren & Terlaris* selalu kosong.
   - Baris 424–435: `topProducts` menggunakan angka terjual palsu `const soldPresets = [65, 44, 17, 13, 9]` yang ditempel ke 5 produk pertama katalog, bukan hasil agregasi penjualan!
   - Baris 254, 456–457, 800–815: `cashier` hardcode `"Kasir"`, `Bayar` hardcode `selectedTx.amount`, dan `Kembalian` hardcode `Rp 0` (tidak membaca `cash_paid` & `change_amount`).
8. **`src/components/pos-stock-mutation-view.tsx`**
   - Baris 46–60 & 110–112: Fungsi `movementDateMeta(index)` menempelkan tanggal dummy berdasarkan urutan index (`2026-12-20`, `2026-12-19`, `2026-12-17`, `2026-12-14`) dan filter periode membandingkan dengan string tanggal dummy tersebut!
9. **`src/components/pos-notifications-view.tsx`**
   - Baris 121 & 136: `dateGroup` hardcode `"MINGGU, 20 DESEMBER 2026"`.
   - Tidak membaca `db_notifications` dari Supabase; hanya memunculkan alert stok tipis/sync lokal; status baca (`readIds`) & hapus (`cleared`) hilang saat keluar halaman.
10. **`src/components/pos-sync-view.tsx`**
    - Baris 80: `lastSyncedAt` hardcode default `"21:14"`.
    - Baris 118–144: `syncSingleItem()` **100% simulasi `window.setTimeout(..., 350)`** — langsung mengubah status menjadi `"Tersinkron"` tanpa mengirim data apa pun ke Supabase!
    - Baris 295–315: Tombol `"Uji Offline"` hanya mengubah state lokal, tidak memengaruhi `sync-engine.ts`.
11. **`src/components/pos-reports-view.tsx`**
    - Baris 189: `estimatedProfit = Math.round(netSales * 0.42)` — hardcode margin estimasi 42% (bukan dari `cost_price` aktual).
    - Baris 168–181: `tax` selalu `0` (tidak pernah dihitung).
    - Baris 209: `category: "-"` pada tabel Produk Terlaris tidak mengambil kategori produk.
12. **`src/components/pos-cashier-view.tsx`**
    - Baris 267, 1125, 1784: Tarif PPN hardcode `0.11` (`11%`), tidak mengambil `storeSettings.taxRate` / `taxMode`.
    - Baris 539–549: Checkbox `autoPrint` & `autoDrawer` hanya menambahkan teks `"Struk dicetak"` / `"Laci kas dibuka"` pada toast — tidak benar-benar memanggil printer atau membuka laci kas!
13. **Nilai Default Dummy di File Konfigurasi:**
    - `src/lib/pos-hardware.ts`: `"EPSON TM-T82 (USB001)"`, `"192.168.1.200"`, `"RPP02N (00:11:22:33:44:55)"`.
    - `src/lib/pos-receipt.ts`: `"Jl. Sudirman No. 12, Jakarta"`, `"085161787501"`, `"www.tauripos.app"`.
    - `src/components/pos-catalog-view.tsx` baris 91 & 98: `EMPTY_FORM` default `category: "Minuman"` (belum tentu ada di toko) & `image: "/products/nasi-goreng.svg"`.

### 4.2. File Template / Dead Code yang Masih Menyimpan Data Dummy (0 Referensi)
File-file berikut sudah tidak diimpor di mana pun (`0 refs`), namun masih ada di repositori dan memuat data mock lama (sebaiknya dibersihkan agar tidak membingungkan):
- `src/components/pos-quick-panels.tsx` (hardcode omzet `Rp 2.150.000`, `Kopi Susu Gula Aren`, `Hold Bill (3)`, `3 Antrean Sync`)
- `src/components/pos-recent-transactions.tsx` (array kosong, tidak dipakai)
- `src/components/section-cards.tsx` (hardcode `Rp 4.850.000`, `68 Struk`, `3 Tagihan`, `5 Produk`)
- `src/components/chart-area-interactive.tsx` (30 hari data dummy `2026-11-14` s/d `2026-12-13`)
- `src/components/data-table.tsx` & `src/app/dashboard/data.json` (data template shadcn)
- `src/components/nav-documents.tsx`, `src/components/nav-main.tsx`, `src/components/nav-secondary.tsx`, `src/components/nav-user.tsx`
- `public/products/*.svg` (10 gambar SVG preset dummy)

---

## 5. Daftar Fitur yang Belum Selesai / Perlu Penyesuaian

### 5.1. Fitur Inti POS (`About.md`) yang Belum Ada / Belum Selesai
1. **Void & Refund Transaksi (`PosHistoryView`)**: Tidak ada tombol Void maupun Refund (penuh/sebagian), tidak ada pemulihan stok otomatis, dan tidak ada verifikasi PIN supervisor.
2. **Manajemen Shift Kasir & Petty Cash**: Tabel `shifts` dan `cash_movements` sudah ada di SQLite, namun belum ada UI buka shift, mutasi kas masuk/keluar, tutup shift (selisih kas), dan belum ada tabelnya di Supabase.
3. **RBAC & PIN Kasir / Layar Kunci**: `PERMISSION_LIST` dan `DEFAULT_ROLE_PERMISSIONS` (`pos-users.ts`) sudah ada, tetapi:
   - Belum ada UI pengaturan matriks hak akses di `PosUsersView`.
   - Belum ada mekanisme penegakan role (`Owner` vs `Karyawan`) di menu maupun aksi sensitif.
   - Belum ada UI atur PIN kasir maupun Lock Screen.
4. **Pengaturan Pajak, Pembulatan, & Overstock**: Field `taxEnabled`, `taxRate`, `taxMode` (inclusive/exclusive), `roundingMode`, `allowOverstock`, `autoPrintReceipt`, `autoOpenDrawer` sudah ada di tipe `PosStoreSettings`, namun **tidak ada form UI-nya di `PosSettingsView`** dan tidak dibaca oleh `PosCashierView`.
5. **Hardware Kasir Lanjutan (`PosHardwareView` & `src-tauri/src/lib.rs`)**:
   - **Cash Drawer**: Belum ada command Rust ESC/POS (`ESC p` / `[0x1B, 0x70, ...]`) dan belum ada UI pengaturan/tombol buka laci manual.
   - **Barcode Scanner Settings**: Belum ada UI pilihan mode scanner / suffix di `PosHardwareView`.
   - **Printer USB Windows**: `print_raw_system` memakai PowerShell `Out-Printer` (teks biasa via spooler Windows, bukan raw ESC/POS bytes sehingga `autoCut` & format thermal tidak bekerja).
   - **Printer Bluetooth**: Belum ada implementasi native (Android/Desktop), hanya menampilkan toast info.
   - **Auto-print setelah checkout kasir**: Belum memanggil command Rust printer dari `PosCashierView`.
6. **Hapus Toko & Hapus Akun**: Kedua fitur masih menampilkan toast `"belum terhubung ke backend/autentikasi"` (pada `PosSettingsView` & `PosAccountView`).
7. **Upload Gambar ke Supabase Storage**: Upload logo toko (`PosSettingsView`), foto produk (`PosCatalogView`), dan avatar profil (`PosProfileView`) saat ini mengubah gambar menjadi Base64 data URL (hingga 2 MB) dan memasukkannya langsung ke kolom teks DB — seharusnya diunggah ke **Supabase Storage Bucket** agar tidak membengkakkan database dan egress.
8. **Paginasi Transaksi Lama (On-Demand)**: `pullOlderTransactions()` sudah ditulis di `src/lib/sync-engine.ts`, tetapi tidak pernah dipanggil di `PosHistoryView` — sehingga toko dengan > 200 transaksi hanya melihat 200 transaksi terakhir.
9. **Fungsionalitas `PosRemindersView`**: Toggle stok rendah, ambang batas stok, jam laporan harian, suara notifikasi, dan notifikasi sistem sama sekali tidak dibaca oleh modul lain atau background timer.

### 5.2. Fitur yang Tabelnya Sudah Ada di Supabase & SQLite tetapi Belum Punya Halaman UI
- **Manajemen Pelanggan / CRM** (`public.customers`) — ditarik di `sync-engine.ts`, belum ada UI & belum bisa pilih pelanggan saat checkout.
- **Diskon & Voucher Promo** (`public.discounts`, `public.vouchers`) — ditarik di `sync-engine.ts`, belum ada UI manajemen & belum terintegrasi ke keranjang kasir.
- **Manajemen Meja (`public.tables`) & Reservasi (`public.reservations`)** — ditarik di `sync-engine.ts`, belum ada UI untuk bisnis F&B/Cafe.
- **Kitchen Display System / KDS** (`products.preparation_area`, `transaction_items.status`) — belum ada halaman KDS.

---

## 6. Temuan Janggal (Anomalies & Bugs Spesifik)

1. **`PosStaffPerformanceView` Selalu Menampilkan Omzet `Rp 0` untuk Semua Staf (ID Mismatch):**
   - `staff-service.ts` baris 48 mengisi `PosUser.id = row.id` (ID baris `store_members`), sedangkan `transactions.cashier_id` berisi `public.users.id`.
   - `PosStaffPerformanceView` baris 104 membandingkan `tx.cashier_id === u.id` — **tidak akan pernah cocok!** Seharusnya `PosUser` menyimpan `userId` (`row.user_id`) untuk pencocokan transaksi/stok, dan `memberId` (`row.id`) untuk update/delete keanggotaan.
2. **Grafik `PosDashboardView` Terbalik Secara Kronologis:**
   - `localDb.listTransactions()` mengembalikan data urut `created_at DESC` (terbaru dulu). `PosDashboardView` baris 189–198 langsung memasukkan ke `Map` tanpa mengurutkan ulang secara menaik (ASC), sehingga grafik area berjalan dari **tanggal terbaru di kiri ke tanggal terlama di kanan**.
3. **Produk `isInfiniteStock` Tetap Dihitung Sebagai "Stok Rendah":**
   - `App.tsx` (baris 884), `PosDashboardView` (baris 168), `PosStockView` (baris 75), `PosCatalogView` (baris 300), dan `PosNotificationsView` (baris 114) menghitung `stock <= minStock` tanpa mengecek `!product.isInfiniteStock`. Produk stok tak terbatas (biasanya `stock = 0`) akan memicu peringatan stok rendah/habis palsu.
4. **Data Transaksi Baru dari Kasir Tidak Lengkap / Merusak Laporan & Sync:**
   - `PosCashierView` baris 567: `cashier_id: null` (tidak mengambil `auth.user.id` yang sedang login).
   - Baris 594: `cost_price: 0` hardcode (tidak mengambil `product.costPrice`), sehingga laporan HPP/Laba transaksi baru selalu meleset.
   - Baris 226 & 590: Produk kustom memakai `productId = "custom-173..."` (bukan UUID); `saleMovements` memakai `id = "MOV-..."` (bukan UUID) dan `timestamp = "14.30"` (bukan ISO-8601 `toISOString()`).
   - `PosStockView` baris 145–150 juga memakai `id = "MOV-..."` dan `timestamp = "14.30"` sehingga format waktu mutasi lokal vs hasil pull Supabase (ISO UTC) bercampur tidak konsisten.
5. **Status `"PENDING"` di Detail Transaksi Ditampilkan Sebagai `"Void"`:**
   - `PosHistoryView` baris 974–980:
     ```ts
     const statusLabel =
       selectedTx.status === "BERHASIL" ? "Berhasil"
         : selectedTx.status === "REFUND" ? "Refund"
         : "Void"
     ```
     Status `"PENDING"` jatuh ke cabang `else` dan ditampilkan sebagai **`"Void"`** lengkap dengan ikon & warna merah!
   - Di `PosHistoryView` baris 94, `PaymentMethodIcon` mengecek `"Kartu"` (tidak ada di enum DB) namun mengembalikan `null` untuk `"Transfer"` (yang ada di enum DB).
   - URL QR Struk di `PosHistoryView` (baris 443) & `PosReceiptView` (baris 1013) hardcode ke domain eksternal `https://parzello-pos.vercel.app/receipt/...`.
6. **Kebocoran Daftar Toko Antar-Akun di `PosSelectStoreView`:**
   - `PosSelectStoreView` memuat cache `localStorage("tauri-pos-outlets")` tanpa dikaitkan dengan `user.id`, dan saat `handleLogout()` di `App.tsx`, key `tauri-pos-outlets` serta `tauri-pos-active-outlet` **tidak dibersihkan**.
   - Jika Akun B login dan belum punya toko (`remote.length === 0`), kondisi `if (remote.length > 0)` tidak menimpa state, sehingga **Akun B melihat daftar toko milik Akun A**!
7. **Fallback Offline Pembuatan Toko Menghasilkan Non-UUID:**
   - `PosSelectStoreView` baris 218: jika gagal membuat toko di Supabase (offline), dibuat `id: "store-${Date.now()}"` yang masuk ke `sync_queue`. Saat online, Postgres akan menolak upsert karena `stores.id` bertipe `uuid`.
8. **Tombol Login Google Bisa Terkunci Permanen di Tauri Desktop:**
   - `PosLoginView` (baris 209) & `PosRegisterView` (baris 216): saat klik "Lanjutkan dengan Google", `setIsGoogleLoading(true)` dipanggil lalu `openUrl()` membuka browser eksternal. Jika user menutup browser tanpa login, state `isGoogleLoading` tidak pernah kembali ke `false` sehingga form terkunci sampai aplikasi direstart.
9. **Inkonsistensi Navigasi & Bahasa:**
   - Di `PosMenuView`, menu `"Pengaturan Aplikasi"` dan `"Informasi Toko"` keduanya mengarah ke target yang sama (`"pengaturan"`).
   - Tombol `"Ganti"` outlet di `PosMenuView` hanya mengganti teks `localStorage("tauri-pos-active-outlet")`, **tidak memanggil `handleSelectStore()`** untuk mengganti `selectedStoreId` dan me-reload data toko!
   - Halaman Auth (`PosLoginView`, `PosRegisterView`, `PosForgotPasswordView`, `PosSetupPasswordView`) menduplikasi state bahasa sendiri alih-alih memakai hook bersama `useAppLang()` + `<LanguageSwitcher />` seperti di `PosSelectStoreView` & `PosCreateStoreView`.
   - Beberapa tampilan (`PosStockView`, `PosHistoryView`) masih memakai `<img>` biasa alih-alih `<CachedImage>` (sehingga gambar produk dari Supabase Storage tidak memanfaatkan cache offline).
10. **Operasional Toko (`operatingDays`, `openTime`, `closeTime`) Tidak Tersimpan ke Supabase:**
    - `PosSettingsView` menyediakan UI jadwal operasional, tetapi `mapSettingsToStorePatch()` di `supabase-mappers.ts` tidak memetakannya ke `stores.settings`, sehingga hilang saat login di perangkat lain.
11. **`PosUsersView` Selalu Melabeli Owner Pertama Sebagai `"Anda"`:**
    - Baris 133: `primaryOwnerId = users.find((u) => u.role === "Owner")?.id` — bukan mencocokkan email/`user_id` akun yang sedang login, dan header kanan selalu menampilkan `"Pemilik Toko"` meskipun user yang login adalah `Karyawan`.
12. **Bug `PosReportsView` Duplicate React Key & Filter Periode Stok:**
    - Baris 672: `<TableRow key={p.sku}>` akan bentrok jika ada dua produk tanpa SKU (`sku: "-"`).
    - Tab `Mutasi Stok` menampilkan seluruh `stockMovements` tanpa mengikuti filter `period` (`Hari Ini` / `7 Hari` / `30 Hari`).
13. **Celah Kecil pada RPC `join_store_by_code` & RLS Supabase:**
    - `join_store_by_code` belum menambahkan `AND deleted_at IS NULL` saat mencari toko berdasarkan `invite_code`.
    - Seperti tercatat di `SUPABASE_SCHEMA.md`, beberapa tabel (`stores`, `products`, `categories`, `profiles`) masih memiliki policy `SELECT` terbuka ke `{public}`.
14. **Dokumentasi `Dokumen/PROGRESS_DINAMISASI.md` Sudah Tidak Akurat:**
    - Masih menuliskan Login/Register/Forgot/Setup sebagai "Simulasi" (padahal sudah terhubung Supabase Auth), dan menuliskan Riwayat/Laporan/Mutasi Stok/Notifikasi/Kinerja Staf sebagai "Dinamis" padahal masih banyak bagian mock/bug di atas.

---

## 7. Prioritas Rencana Perbaikan (Action Plan)

### Prioritas P0 — Perbaikan Kritis Database & Sinkronisasi (Wajib Duluan)
1. **Perbaiki parser migrasi di `src/lib/local-sqlite-driver.ts`**: buang baris komentar `-- ...` sebelum split `;` (atau jalankan migrasi lewat `tauri-plugin-sql` `Migration` API di Rust `lib.rs`), pastikan semua 19 tabel + `PRAGMA journal_mode = WAL` benar-benar terbuat.
2. **Tambahkan `sqliteListTransactionItems` & `sqliteListTransactionsWithItems`** di `local-sqlite-driver.ts` lalu gunakan di `local-db-store.ts`.
3. **Pindahkan `sync_queue`, `store_members`, `notifications`, `subscriptions`, `customers`, `discounts`, `vouchers`, `dining_tables`, `reservations`, `local_settings` ke tabel SQLite asli** (bukan `localStorage`).
4. **Satukan `sync_queue` (hapus dual queue `ui_sync_queue`)**: jadikan tabel SQLite `sync_queue` sebagai satu-satunya sumber data untuk `PosSyncView`, badge header, dan `sync-engine.ts`. Perbaiki tombol `Retry` satuan agar memanggil `pushSingleOutboxItem` sungguhan.
5. **Perbaiki RPC `sync_pos_transaction` & `sync-engine.ts`**:
   - Cek `data?.success === false` di `sync-engine.ts`.
   - Jadikan RPC idempoten (`ON CONFLICT (id) DO NOTHING`), verifikasi `is_store_member(p_store_id)`, simpan `local_id`, `notes`, `created_at`, `cost_price`, `product_sku`, `selected_variants`, `discount_applied`, serta catat `stock_history` & stok varian.
6. **Hubungkan CRUD Produk & Penyesuaian Stok ke Supabase + Outbox `sync_queue`**:
   - Gunakan `crypto.randomUUID()` untuk semua ID baru (produk, varian, mutasi stok, toko offline).
   - Buat `product-service.ts` & `stock-service.ts` (online push + offline enqueue ke `sync_queue`) agar perubahan lokal tidak tertimpa saat sync.
7. **Perbaiki side-effect toko & logout**:
   - Ganti `upsertStore` -> `upsertPulledStore` pada `listMyStores`, `joinStoreByInviteCode`, `createStoreInSupabase`.
   - Jangan timpa metadata toko dengan `null` di `handleSelectStore`.
   - Bersihkan `tauri-pos-outlets` & `tauri-pos-active-outlet` saat `handleLogout()`.

### Prioritas P1 — Hilangkan Semua Data Dummy & Bug Fungsional Utama
8. **Perbaiki `PosCashierView`**: isi `cashier_id` dari user login aktif, isi `cost_price` dari katalog produk, gunakan `storeSettings.taxRate` / `taxMode` / `roundingMode`, gunakan ISO timestamp untuk `stock_history`, dan hubungkan `autoPrint` ke command cetak printer nyata.
9. **Perbaiki `PosHistoryView`**:
   - Ganti `topProducts` (`soldPresets`) & `ANALYTICS_DATA` dengan kalkulasi nyata dari `dbTransactions` + `items`.
   - Perbaiki tampilan `cash_paid`, `change_amount`, nama kasir, status `"PENDING"`, ikon `"Transfer"`, serta tambahkan tombol **"Muat Lebih Lama"** (`pullOlderTransactions`).
   - Tambahkan fitur **Void & Refund** (update status ke SQLite + Supabase + kembalikan stok).
10. **Perbaiki `PosStockMutationView`**: hapus `movementDateMeta(index)` dummy, parsing tanggal asli dari `movement.timestamp` ISO, dan perbaiki filter periode (`today`, `yesterday`, `7d`, `30d`, `range`).
11. **Perbaiki `PosStaffPerformanceView` & `staff-service.ts`**: simpan `userId` (`row.user_id`) terpisah dari `memberId` (`row.id`) agar pencocokan `cashier_id` akurat dan kinerja staf tidak lagi `Rp 0`.
12. **Perbaiki `PosReportsView`**: hitung laba kotor aktual dari `subtotal - (cost_price * quantity)`, hitung pajak aktual, tampilkan kategori produk, dan gunakan key unik.
13. **Perbaiki `PosDashboardView`**: urutkan `chartData` secara kronologis (ASC) dan kecualikan `isInfiniteStock` dari `lowStockCount`.
14. **Dinamiskan halaman yang masih 100% Mock/Statis**:
    - **`PosProfileView`** & **`PosMenuView`**: tarik nama, email, avatar, tanggal daftar, role aktual, dan daftar outlet asli dari Supabase Auth + `localDb` (hapus `"Kasir Utama"` & `"Cabang Selatan"`).
    - **`PosAccountView`**: sambungkan ganti password (`updateUser`), ubah email (`updateUser`), tautkan/putus Google (`linkIdentity`/`unlinkIdentity`).
    - **`PosSubscriptionView`** & **`AppSidebar` banner**: baca `db_subscription` + `plan_features` + `subscription_history` dari Supabase/SQLite.
    - **`PosNotificationsView`** & **`PosBroadcastView`**: baca & tandai baca dari `public.notifications` (hapus tanggal hardcode `"20 DESEMBER 2026"`), serta kirim broadcast nyata ke `public.notifications` / Edge Function `push-notification`.

### Prioritas P2 — Kelengkapan Fitur & Pembersihan
15. **Upload gambar ke Supabase Storage** (logo toko, gambar produk, avatar profil) daripada menyimpan Base64 mentah di database.
16. **Lengkapi `PosSettingsView`**: tambahkan UI pengaturan pajak (`taxEnabled`, `taxRate`, `taxMode`), pembulatan, overstock, simpan jadwal operasional ke `stores.settings`, dan sambungkan soft-delete toko (`stores.deleted_at`).
17. **Lengkapi Hardware & Rust (`src-tauri/src/lib.rs`)**: raw ESC/POS untuk USB Windows (bukan `Out-Printer`), command buka Cash Drawer (`ESC p`), serta UI Cash Drawer & Scanner di `PosHardwareView`.
18. **Implementasikan RBAC & Shift Kasir**: penegakan role (`Owner` vs `Karyawan`), PIN cepat, dan halaman Manajemen Shift Kasir.
19. **Hubungkan `PosRemindersView`** ke logika notifikasi & ambang batas stok aktual, serta perketat RLS Supabase & filter `deleted_at IS NULL` pada `join_store_by_code`.
20. **Bersihkan 10 file template/dead code** (`pos-quick-panels.tsx`, `section-cards.tsx`, `chart-area-interactive.tsx`, `data-table.tsx`, `data.json`, dll.) dan perbarui `PROGRESS_DINAMISASI.md`.
