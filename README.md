# Tauri POS

Aplikasi **Point of Sale (POS)** lintas platform (Desktop & Mobile Android) berbasis **offline-first** yang dibangun dengan **Tauri v2 (Rust)**, **React 19**, **TypeScript**, **Vite**, **Tailwind CSS v4**, dan **shadcn/ui** (`@base-ui/react`).

> Dokumentasi produk & milestone awal tersedia di [`Dokumen/About.md`](Dokumen/About.md).

---

## 1. Tech Stack

| Layer | Teknologi |
| --- | --- |
| **Shell & Backend Native** | Tauri v2 (`2.x`), Rust (`edition = 2024`), `serde`, `serde_json`, `tauri-plugin-opener` |
| **Frontend** | React 19, TypeScript, Vite 8 |
| **Styling & UI** | Tailwind CSS v4, shadcn/ui (`@base-ui/react`), Lucide Icons, `next-themes`, `sonner` |
| **Font** | `@fontsource-variable/space-grotesk`, `@fontsource-variable/inter` |
| **Visualisasi & Data** | Recharts, TanStack Table, Zod, `qrcode.react`, `@dnd-kit/*` |
| **Target Platform** | Desktop (Windows/macOS/Linux) & Android (`src-tauri/gen/android`) |

**Identitas Aplikasi (`src-tauri/tauri.conf.json`):**
- `productName`: `tauri-pos`
- `identifier`: `com.parzello.pos`
- `version`: `0.1.0`

---

## 2. Struktur Proyek

```text
tauri-pos/
├── Dokumen/
│   └── About.md                      # Dokumentasi produk & milestone
├── public/                           # Aset publik
├── src/
│   ├── App.tsx                       # Root app, auth gate, navigasi & state global
│   ├── App.css                       # Tailwind v4 & CSS theme tokens (lime primary)
│   ├── main.tsx                      # Entry point React
│   ├── components/
│   │   ├── ui/                       # Primitif shadcn/ui
│   │   ├── pos-login-view.tsx        # Halaman Login
│   │   ├── pos-register-view.tsx     # Halaman Register
│   │   ├── pos-forgot-password-view.tsx  # Halaman Lupa Kata Sandi
│   │   ├── pos-setup-password-view.tsx   # Setup Password (Google pertama kali)
│   │   ├── pos-select-store-view.tsx # Halaman Pilih Toko & modal Gabung ke Toko
│   │   ├── pos-create-store-view.tsx # Wizard Daftar Toko Baru (2 langkah)
│   │   ├── pos-dashboard-view.tsx    # Dashboard ringkasan
│   │   ├── pos-cashier-view.tsx      # Kasir (POS)
│   │   ├── pos-history-view.tsx      # Riwayat transaksi, detail, struk, void/refund
│   │   ├── pos-catalog-view.tsx      # Katalog produk & kategori
│   │   ├── pos-stock-view.tsx        # Stok lokal (restock/opname)
│   │   ├── pos-stock-mutation-view.tsx # Mutasi / kartu stok
│   │   ├── pos-reports-view.tsx      # Laporan & ekspor
│   │   ├── pos-sync-view.tsx         # Monitor antrean sinkronisasi
│   │   ├── pos-hardware-view.tsx     # Pengaturan printer & perangkat
│   │   ├── pos-receipt-view.tsx      # Kustomisasi struk & preview
│   │   ├── pos-users-view.tsx        # Hak akses, pengguna & PIN
│   │   ├── pos-staff-performance-view.tsx # Kinerja & aktivitas staf
│   │   ├── pos-subscription-view.tsx # Kelola langganan
│   │   ├── pos-reminders-view.tsx    # Notifikasi & pengingat
│   │   ├── pos-broadcast-view.tsx    # Broadcast notifikasi ke staf
│   │   ├── pos-notifications-view.tsx # Pusat notifikasi
│   │   ├── pos-profile-view.tsx      # Profil saya
│   │   ├── pos-account-view.tsx      # Pengaturan akun & keamanan
│   │   ├── pos-settings-view.tsx     # Pengaturan toko
│   │   ├── pos-menu-view.tsx         # Hub menu pengaturan (mobile/desktop)
│   │   ├── app-sidebar.tsx           # Sidebar & outlet switcher
│   │   ├── site-header.tsx           # Header atas
│   │   ├── mobile-bottom-nav.tsx     # Navigasi bawah untuk mobile
│   │   ├── barcode-camera-sheet.tsx  # Scanner barcode via kamera
│   │   ├── barcode-svg.tsx           # Render barcode SVG
│   │   └── ...                       # Komponen pendukung (chart, table, panel)
│   ├── hooks/
│   │   ├── use-barcode-scanner.ts    # Hook deteksi input barcode scanner
│   │   └── use-mobile.ts             # Hook deteksi viewport mobile
│   └── lib/
│       ├── indonesia-wilayah.json    # Data statis 38 provinsi & 514 kota/kab (24.8 KB)
│       ├── pos-menu.ts               # Metadata & daftar ID menu POS
│       ├── pos-catalog.ts            # Tipe & mock data produk, kategori, mutasi
│       ├── pos-hardware.ts           # Tipe & default pengaturan printer/perangkat
│       ├── pos-receipt.ts            # Tipe & default template struk
│       ├── pos-settings.ts           # Tipe & default pengaturan toko
│       ├── pos-sync.ts               # Tipe & mock antrean sinkronisasi
│       ├── pos-users.ts              # Tipe, mock user & permission RBAC
│       └── utils.ts                  # Helper utilitas
└── src-tauri/
    ├── src/
    │   ├── lib.rs                    # Command Rust (printer system & ESC/POS LAN)
    │   └── main.rs                   # Entry point Tauri desktop
    ├── gen/android/                  # Project Android Tauri
    ├── Cargo.toml
    └── tauri.conf.json
```

---

## 3. Alur Aplikasi

```mermaid
flowchart LR
    Login["Login (Email / Google)"] -->|"Belum punya akun"| Register["Register (Email / Google)"]
    Register -->|"Sudah punya akun"| Login
    Login -->|"Lupa password?"| Forgot["Lupa Kata Sandi"]
    Forgot --> Login

    Login -->|"Email/Password"| SelectStore["Pilih Toko / Outlet"]
    Register -->|"Email/Password"| SelectStore

    Login -->|"Google (pertama kali)"| SetupPwd["Setup Password"]
    Register -->|"Google (pertama kali)"| SetupPwd
    SetupPwd -->|"Simpan & Lanjutkan"| SelectStore

    SelectStore -->|"Punya Kode Undangan?"| JoinModal["Modal Gabung ke Toko"]
    JoinModal --> SelectStore
    SelectStore -->|"+ Daftarkan Toko Baru"| CreateStore["Daftar Toko (2 Langkah)"]
    CreateStore -->|"Konfirmasi & Mulai"| Dashboard

    SelectStore -->|"Pilih Outlet"| Dashboard["Dashboard POS"]
    Dashboard --> Sidebar["Sidebar / Bottom Nav"]
    Sidebar -->|"Kelola & Pilih Toko"| SelectStore
    Sidebar -->|"Keluar Akun"| Login
```

---

## 4. Daftar Halaman & Status Implementasi

> **Keterangan Status:**
> - **UI Siap (Simulasi/Lokal)**: Tampilan dan interaksi frontend sudah berjalan menggunakan state React / `localStorage` / data mock, belum terhubung ke backend/database cloud.
> - **Native Tauri**: Sudah terhubung ke command Rust di `src-tauri/src/lib.rs`.
> - **Belum Ada**: Belum dibuat.

### A. Autentikasi & Onboarding Toko

| Halaman | File | Status | Keterangan |
| --- | --- | --- | --- |
| **Login** | `src/components/pos-login-view.tsx` | UI Siap (Simulasi) | Email/password, toggle lihat password, *Ingat saya*, tombol Google, switch bahasa `ID`/`EN`, link ke Register & Lupa Kata Sandi. |
| **Register** | `src/components/pos-register-view.tsx` | UI Siap (Simulasi) | Nama lengkap, email, password, konfirmasi password, validasi klien, tombol Google, switch bahasa `ID`/`EN`. |
| **Lupa Kata Sandi** | `src/components/pos-forgot-password-view.tsx` | UI Siap (Simulasi) | Tombol kembali di appbar atas, input email, kirim tautan pemulihan, tampilan konfirmasi & kirim ulang, switch bahasa `ID`/`EN`. |
| **Setup Password (Google)** | `src/components/pos-setup-password-view.tsx` | UI Siap (Simulasi) | Wajib bagi user Google pertama kali (tanpa tombol lewati), indikator kekuatan password + checklist aturan, simpan ke `localStorage`. |
| **Pilih Toko / Outlet** | `src/components/pos-select-store-view.tsx` | UI Siap (Simulasi) | Daftar outlet (`OWNER` / `KARYAWAN`), logout, modal **Gabung ke Toko** (kode undangan 8 karakter), tombol ke **Daftar Toko Baru**. |
| **Daftar Toko / Outlet Baru** | `src/components/pos-create-store-view.tsx` | UI Siap (Offline-first) | Wizard 2 langkah (*Pilih Kategori Bisnis* → *Informasi Toko*) dengan data **statis** 38 provinsi & 514 kota/kabupaten dari `indonesia-wilayah.json` (sumber: `wilayah.id`). |
| **Reset Password (tujuan link email)** | — | Belum Ada | Halaman input password baru setelah klik tautan dari email. |
| **Verifikasi Email / OTP** | — | Belum Ada | Halaman verifikasi email/kode OTP setelah registrasi email. |
| **Verifikasi 2FA** | — | Belum Ada | Input kode 2FA saat login jika fitur diaktifkan. |
| **Layar Kunci / Input PIN Kasir** | — | Belum Ada | Lock screen cepat ganti shift tanpa logout penuh. |
| **OAuth Callback Screen** | — | Belum Ada | Layar transisi redirect Google OAuth (saat backend aktif). |

### B. Halaman Utama & Operasional POS

| Menu / Halaman | File | Status | Keterangan |
| --- | --- | --- | --- |
| **Dashboard** (`dashboard`) | `pos-dashboard-view.tsx` | UI Siap (Mock) | Ringkasan penjualan, metrik harian, grafik tren (Recharts), transaksi terbaru, akses cepat. |
| **Kasir / POS** (`kasir`) | `pos-cashier-view.tsx` | UI Siap (Mock) | Katalog cepat, keranjang belanja, multi-pembayaran, barcode scanner, hold bill. |
| **Riwayat & Analitik** (`transaksi`) | `pos-history-view.tsx` | UI Siap (Mock) | Daftar transaksi, detail transaksi, preview/cetak struk, void/refund. |
| **Katalog Produk** (`katalog`) | `pos-catalog-view.tsx` | UI Siap (Mock) | CRUD produk, varian, kategori, SKU, barcode, filter & form produk. |
| **Stok Lokal** (`stok`) | `pos-stock-view.tsx` | UI Siap (Mock) | Monitoring stok, peringatan stok menipis, restock & opname. |
| **Mutasi Stok** (`mutasi`) | `pos-stock-mutation-view.tsx` | UI Siap (Mock) | Riwayat arus keluar-masuk stok & catatan mutasi manual. |
| **Laporan & Ekspor** (`laporan`) | `pos-reports-view.tsx` | UI Siap (Mock) | Rekap penjualan, laba/HPP, metode pembayaran, ekspor laporan. |
| **Antrean Sync** (`sync`) | `pos-sync-view.tsx` | UI Siap (Mock) | Monitor status antrean sinkronisasi & retry manual. |

### C. Perangkat, Tim, Akun & Pengaturan

| Menu / Halaman | File | Status | Keterangan |
| --- | --- | --- | --- |
| **Printer** (`perangkat`) | `pos-hardware-view.tsx` | UI + Sebagian Native | Sudah terhubung ke command Rust untuk daftar printer OS, cetak raw sistem, dan cetak ESC/POS LAN. |
| **Kustomisasi Struk** (`struk`) | `pos-receipt-view.tsx` | UI Siap (Lokal) | Pengaturan logo, header/footer, pesan bebas, QR code & live preview struk thermal. |
| **Hak Akses & Pengguna** (`pengguna`) | `pos-users-view.tsx` | UI Siap (Mock) | Daftar karyawan/staf, role (Kasir/Supervisor/Admin), PIN, izin akses (RBAC). |
| **Kinerja & Aktivitas Staf** (`kinerja-staf`) | `pos-staff-performance-view.tsx` | UI Siap (Mock) | Rekap performa penjualan & log aktivitas per staf. |
| **Pengaturan Toko** (`pengaturan`) | `pos-settings-view.tsx` | UI Siap (Lokal) | Nama toko, alamat, kontak, pajak, pembulatan, preferensi POS. |
| **Menu Hub** (`menu`) | `pos-menu-view.tsx` | UI Siap (Lokal) | Profil ringkas, ganti toko aktif, daftar pintasan pengaturan, tombol keluar. |
| **Pusat Notifikasi** (`notifikasi`) | `pos-notifications-view.tsx` | UI Siap (Mock) | Peringatan stok menipis, sync tertunda, dan pesan akun. |
| **Notifikasi & Pengingat** (`pengingat`) | `pos-reminders-view.tsx` | UI Siap (Mock) | Konfigurasi pengingat stok, tutup kasir, suara notifikasi. |
| **Broadcast Notifikasi** (`broadcast`) | `pos-broadcast-view.tsx` | UI Siap (Mock) | Form pengumuman ke perangkat staf dengan live preview. |
| **Profil Saya** (`profil`) | `pos-profile-view.tsx` | UI Siap (Mock) | Ringkasan identitas akun & status koneksi OAuth. |
| **Pengaturan Akun** (`akun`) | `pos-account-view.tsx` | UI Siap (Mock) | UI ganti password, tautan Google/email, PIN, 2FA, sesi. |
| **Kelola Langganan** (`langganan`) | `pos-subscription-view.tsx` | UI Siap (Mock) | Status paket aktif & riwayat tagihan Google Play Billing. |

---

## 5. Backend Native Tauri (Rust)

File: `src-tauri/src/lib.rs`

### Command yang sudah tersedia
- `greet(name: &str)` — contoh command bawaan template.
- `list_system_printers()` — membaca daftar printer terpasang di OS (`Get-Printer` di Windows, `lpstat -a` di macOS/Linux).
- `print_escpos_lan(ip, port, auto_cut, text)` — mengirim byte ESC/POS langsung ke printer thermal LAN/TCP (port default `9100`) dengan dukungan auto-cut.
- `print_raw_system(printer_name, text)` — mengirim cetak ke printer sistem (`Out-Printer` di Windows, `lp -o raw` di macOS/Linux).

### Yang belum ada di layer Rust
- Database lokal **SQLite** (`rusqlite` / `tauri-plugin-sql`).
- Komunikasi **Bluetooth ESC/POS** & **USB direct raw**.
- Background worker **Sync Queue** (deteksi jaringan + retry + exponential backoff).
- Penyimpanan kredensial/token aman (OS keyring / secure storage).
- Native **Google OAuth** deep-link callback handler.

---

## 6. Penyimpanan Data Saat Ini

Seluruh persistensi sementara menggunakan **`localStorage`** di frontend:

| Key `localStorage` | Kegunaan |
| --- | --- |
| `tauri-pos-authenticated` | Status login sementara (`"true"`) |
| `tauri-pos-auth-email` | Email akun aktif |
| `tauri-pos-login-lang` | Bahasa halaman Auth (`"ID"` / `"EN"`) |
| `tauri-pos-remember-email` | Email tersimpan dari opsi *Ingat saya* |
| `tauri-pos-needs-password-setup` | Flag redirect wajib ke halaman Setup Password |
| `tauri-pos-password-setup-done:<email>` | Menandai user Google sudah mengatur password |
| `tauri-pos-selected-store-id` | ID outlet yang sedang aktif |
| `tauri-pos-active-outlet` | Nama outlet yang sedang aktif |
| `tauri-pos-outlets` | Daftar outlet user (termasuk outlet baru / undangan) |
| `tauri-pos-store-settings` | Konfigurasi toko |
| `tauri-pos-hardware-settings` | Konfigurasi printer & perangkat |
| `tauri-pos-receipt-settings` | Konfigurasi template struk |

Data wilayah Indonesia disimpan secara statis di [`src/lib/indonesia-wilayah.json`](src/lib/indonesia-wilayah.json) (38 provinsi, 514 kota/kabupaten, bersumber dari `https://wilayah.id/`).

---

## 7. Ringkasan: Sudah Ada vs. Belum Ada

### Sudah Ada
- ✅ Seluruh antarmuka utama POS (20 menu/modul + navigasi desktop sidebar & mobile bottom nav).
- ✅ Alur Auth lengkap: Login, Register, Lupa Kata Sandi, Setup Password (Google pertama kali), Pilih Toko, Modal Gabung Kode Undangan, Wizard Daftar Toko Baru.
- ✅ Integrasi tombol **Kelola & Pilih Toko** tunggal di dropdown outlet sidebar yang langsung menuju halaman Pilih Toko.
- ✅ Data statis wilayah Indonesia (provinsi & kota/kabupaten) untuk penggunaan offline-first tanpa error CORS.
- ✅ Command Rust untuk daftar printer OS, cetak raw sistem, dan cetak ESC/POS LAN/TCP.
- ✅ Barcode scanner via keyboard wedge & sheet kamera (`barcode-camera-sheet.tsx`).
- ✅ Mode gelap/terang (`next-themes`).
- ✅ Kerangka project Android Tauri (`src-tauri/gen/android`).

### Belum Ada (Backlog / Prioritas Selanjutnya)
- ⬜ **Database Lokal (SQLite)** di Rust/Tauri untuk menggantikan state mock & `localStorage`.
- ⬜ **Backend Auth & Cloud** (misal Supabase Auth: email/password nyata, Google OAuth nyata, reset password email, verifikasi email/OTP, 2FA).
- ⬜ **Halaman Auth pelengkap**: Reset Password (tujuan link email), Verifikasi Email/OTP, Verifikasi 2FA, Layar Kunci / Input PIN Kasir, Callback OAuth.
- ⬜ **Sinkronisasi Nyata (`sync_queue`)**: `idempotency_key`, deteksi online/offline, retry dengan *exponential backoff*, resolusi konflik.
- ⬜ **Manajemen Shift Kasir**: buka shift (modal awal), petty cash (kas masuk/keluar non-transaksi), tutup shift & laporan selisih kas.
- ⬜ **Hardware Lanjutan**: USB raw ESC/POS direct.
- ⬜ **Integrasi Outlet ↔ Data Toko**: memisahkan katalog, stok, transaksi, dan pengaturan berdasarkan `selectedStoreId`.
- ⬜ **Ekspor File Nyata** (CSV/Excel/PDF via Tauri fs/dialog) dan **Billing/Langganan** nyata (Google Play Billing di Android).
- ⬜ **Pengujian & Stabilisasi**: unit test, integration test, optimasi bundle size (code splitting), dan rilis installer desktop/APK.

---

## 8. Cara Menjalankan

```bash
# Install dependensi
npm install

# Jalankan frontend saja (browser / Vite)
npm run dev

# Build & cek TypeScript
npm run build

# Jalankan aplikasi Tauri desktop
npm run tauri dev

# Build aplikasi Tauri desktop (EXE & MSI)
npx tauri build

# Build aplikasi Tauri Android (APK universal release)
npx tauri android build --apk
```

> Catatan: pada `vite.config.ts`, terdapat peringatan minor Vite v8 mengenai penggunaan `__dirname` (disarankan diganti `import.meta.dirname`). Tidak memengaruhi hasil build.

---

## 9. Catatan Pembaruan (27 Desember 2026)

### A. Sidebar / Drawer
- Menambahkan kontrol **Tampilan (Terang / Gelap)** berbasis `next-themes` tepat di bawah item **Menu** (`src/components/app-sidebar.tsx`).
- Memindahkan banner **Paket Langganan** ke bagian bawah tepat setelah kontrol switch tema.

### B. Scan Barcode & Kamera Langsung
- Mendesain ulang **`src/components/barcode-camera-sheet.tsx`**:
  - Area kamera atas dengan tombol **senter/flash**, judul **Scan SKU / Barcode**, tombol **ganti kamera**, dan tombol tutup (`X`).
  - Switch kamera adaptif: tombol sekali ketuk di **Android**, **Dropdown Pilih Kamera** di **Desktop**.
  - Panel bawah **Sesi Scan Ini** menampilkan item hasil scan secara langsung (thumbnail, harga/varian, kontrol `- / qty / +`, subtotal), **Total Sesi**, dan tombol **Selesai**.
  - Viewfinder sudut L hijau lime `#9DE100` dengan animasi laser scan (`animate-barcode-scan-line` di `src/App.css`).
- Menambahkan **`src/components/camera-capture-sheet.tsx`** untuk foto langsung pakai kamera (`getUserMedia` + `ensureAndroidPermission("camera")`), lengkap dengan switch kamera (Android) / dropdown (Desktop), preview, **Foto Ulang**, dan **Pakai Foto**.

### C. Kasir / POS (`src/components/pos-cashier-view.tsx`)
- **Floating Total Belanja (Mobile)**: dirender via `createPortal(..., document.body)` agar tidak tenggelam di belakang `MobileBottomNav` saat `PullToRefresh` melakukan `transform`, serta menampilkan jumlah item (`Total Belanja (N Item)`).
- **FAB Mobile**: tombol **Scan Barcode** dan **Tambah Produk Kustom** dipindahkan menjadi FAB di kanan bawah (otomatis naik saat card Total Belanja muncul), sementara di Desktop tetap di baris pencarian.
- **Kartu Produk Kustom**: disembunyikan di Mobile, dan di Desktop otomatis disembunyikan saat kolom pencarian terisi.
- **Filter & Ukuran Grid Produk**:
  - Dropdown **Urutkan Produk** (dengan ikon): *Default*, *Nama (A–Z)*, *Harga Terendah*, *Harga Tertinggi*, *Stok Tertinggi*, *Stok Terendah*.
  - Dropdown **Ukuran Grid** (dengan ikon, default **Besar**, tersimpan di `localStorage` `tauri-pos-cashier-grid-size`): *Besar* (`2/3` kolom), *Sedang* (`3/4` kolom), *Kecil* (`4/5` kolom) beserta skala teks, padding, radius, dan badge.
  - Style chip kategori aktif diselaraskan dengan tombol sorting (border `#A3E60D` & latar `#F2FBE0`).
  - Badge jumlah stok (`{stock} pcs`) dipindahkan ke pojok kiri atas thumbnail produk.
- **Empty State Pencarian**: tampilan *Produk tidak ditemukan* dilengkapi tombol **Reset Pencarian** dan **Produk Kustom** (pre-fill kata kunci).
- **Keranjang Transaksi (Desktop & Mobile)**:
  - Menambahkan **Diskon Transaksi (Global)** dan **Diskon per item** di drawer **Detail Keranjang (Mobile)** beserta thumbnail produk.
  - Merapikan panel **Keranjang Transaksi (Desktop)** (header `Kosongkan`, kartu item modern, perbaikan `<SelectValue>` diskon ke `Rp`/`%`, footer `Hold` & `Bayar` `h-12`).
  - Memindahkan tombol **Hold** di Mobile ke sebelah kiri tombol **Bayar**, mengganti posisi atas menjadi **Kosongkan**, serta menambah akses cepat **Hold Bill** ber-badge di baris pencarian Mobile.
  - Mendesain ulang drawer **Hold Bill** dan menyesuaikan lebar modal **Tambah Produk Kustom** di Desktop.
  - Menyimpan preferensi checklist **Pajak** per toko di `localStorage` (`tauri-pos-cashier-tax-enabled:${storeId}`).
- **Modal Pembayaran Transaksi & Sukses**:
  - Menghapus metode **Split** dan checklist *Cetak Struk / Buka Laci*.
  - Desain baru: tab **Tunai / QRIS / Transfer**, input & tombol nominal cepat modern, tombol **Selesaikan Transaksi** lebih besar (`h-14 bg-[#A3E60D]`).
  - **QRIS**: menampilkan gambar QR Code dari Pengaturan Toko (`settings.payment.qris_image_url`).
  - **QRIS & Transfer**: fitur **Foto Bukti Transfer** (opsional) via kamera langsung atau galeri, otomatis dikompres ke JPEG **`1024px @ 0.62`** (`compressImageToDataUrl`).
  - **Dialog Transaksi Berhasil!**: menampilkan nomor struk (**8 karakter pertama UUID transaksi**), ringkasan bayar/kembalian, serta tombol **Cetak Struk**, **Lihat Transaksi** (langsung ke halaman Detail Transaksi terkait), dan **Transaksi Baru**.

### D. Pengaturan QRIS & Detail Transaksi
- **`src/components/pos-settings-view.tsx`**: menambahkan kartu **Kode QRIS Pembayaran** (upload, preview, ganti, hapus) yang dipetakan ke `stores.settings.payment.qris_image_url`.
- **`src/components/pos-history-view.tsx`**: menampilkan & mengelola **Bukti Transfer** (ambil foto / galeri / hapus) untuk transaksi **Transfer** & **QRIS**; auto-buka detail dari tombol *Lihat Transaksi* tanpa mengganggu tombol **Back** (`handledInitialTxIdRef`).

### E. Model Data, SQLite, Supabase & Sinkronisasi Realtime
- **Migrasi Supabase (`nolawradcdkemdyumoqs`)**:
  - `add_transfer_proof_url_to_transactions`: menambah kolom `public.transactions.transfer_proof_url text`.
  - `add_tax_columns_to_transactions`: menambah kolom `tax_amount numeric DEFAULT 0`, `tax_rate numeric DEFAULT 0`, dan `tax_mode text DEFAULT 'exclusive'`.
  - `create_get_public_receipt_rpc`: membuat fungsi `SECURITY DEFINER` `public.get_public_receipt(p_transaction_id uuid)` untuk akses baca struk publik yang aman (`anon` & `authenticated`).
- **SQLite Lokal** (`src-tauri/sql/001_initial_schema.sql` & `src/lib/local-sqlite-driver.ts`): menambahkan kolom `tax_amount`, `tax_rate`, `tax_mode`, dan `transfer_proof_url` beserta migrasi otomatis `ensureColumnExists` untuk database lama; `voucher_info` kini murni khusus voucher.
- **Storage Bukti Transfer** (`src/lib/supabase-storage.ts`):
  - Upload ke bucket `store-assets` (`transfer-proofs/{store_id}/proof-{txId}.{ext}`) dengan `upsert: true` untuk mencegah file duplikat.
  - Menyimpan balik URL publik cloud ke SQLite lokal setelah upload sukses.
  - Hapus otomatis file lama dari bucket saat bukti transfer dihapus/diganti (`deleteImageAssetByUrl`), sekaligus mengosongkan kolom `transfer_proof_url` menjadi `NULL`.
- **Sinkronisasi Realtime** (`src/lib/local-db-store.ts` & `src/lib/sync-engine.ts`):
  - Event `tauri-pos-sync-enqueued` langsung memicu `flushOutboxRealtime()` ketika perangkat **online**, sehingga perubahan langsung terkirim ke Supabase tanpa menunggu interval 3 menit (tetap aman di outbox SQLite saat offline).

### F. Halaman Publik Struk Digital (Vercel)
- Link QR Code struk online diarahkan ke **`https://parzello-pos.vercel.app/receipt/{uuid}`** (fallback dari `VITE_RECEIPT_BASE_URL`).
- Menambahkan **`src/components/pos-public-receipt-view.tsx`** (mobile-first & siap cetak/PDF), rute `/receipt/:id` di **`src/main.tsx`** (lazy-loaded tanpa login), dan **`vercel.json`** untuk SPA rewrite di Vercel.

### G. Hasil Build Terbaru (v0.1.0)
- **Android APK (Universal Release)**: `src-tauri/gen/android/app/build/outputs/apk/universal/release/app-universal-release.apk` (`31.25 MB`)
- **Windows NSIS Installer**: `src-tauri/target/release/bundle/nsis/ZelloPOS_0.1.0_x64-setup.exe` (`2.94 MB`)
- **Windows MSI Installer**: `src-tauri/target/release/bundle/msi/ZelloPOS_0.1.0_x64_en-US.msi` (`3.86 MB`)
- **Windows Portable EXE**: `src-tauri/target/release/tauri-pos.exe` (`7.38 MB`)

---

## 10. Pembatasan Akses Berbasis Level User (RBAC)

Aplikasi membatasi halaman dan fitur yang dapat diakses user berdasarkan **level / role** (`Owner`, `Karyawan`, `Pelanggan`) per toko.

### Sumber Aturan & Helper (`src/lib/pos-users.ts`)
- `MENU_REQUIRED_PERMISSION`: peta izin minimum untuk setiap `PosMenuId`.
- `normalizeUserRole(role)`: menormalisasi role toko (`OWNER` → `Owner`, `KARYAWAN` → `Karyawan`, `PELANGGAN` → `Pelanggan`).
- `hasPermission(role, permissions, key)` & `canAccessMenu(role, permissions, menuId)`: pengecekan terpusat untuk semua guard dan navigasi.
- `mergeRolePermissions(saved)`: menggabungkan pengaturan tersimpan dengan `DEFAULT_ROLE_PERMISSIONS` agar penambahan key baru tidak menghilangkan nilai default.
- **`Owner` selalu memiliki akses penuh** (terkunci `true`) agar tidak pernah terkunci dari pengaturan toko.

### Matriks Izin & Halaman Default

| Permission Key | Fitur / Izin | Halaman yang Dibatasi | `Owner` | `Karyawan` (default) | `Pelanggan` (default) |
| --- | --- | --- | :---: | :---: | :---: |
| `pos_checkout` | Layar Kasir & Pembayaran | `kasir`, `transaksi` | ✅ | ✅ | ❌ |
| `hold_bill` | Hold Bill | *(aksi di Kasir)* | ✅ | ✅ | ❌ |
| `large_discount` | Diskon Besar (> 10%) | *(aksi di Kasir)* | ✅ | ❌ | ❌ |
| `void_transaction` | Batalkan Transaksi (Void) | *(aksi di Riwayat)* | ✅ | ❌ | ❌ |
| `refund_transaction` | Pengembalian (Refund) | *(aksi di Riwayat)* | ✅ | ❌ | ❌ |
| `manage_catalog_stock` | Kelola Katalog & Stok | `katalog`, `stok`, `mutasi` | ✅ | ✅ | ❌ |
| `view_profit_reports` | Laporan Laba & Ekspor | `laporan`, `kinerja-staf` | ✅ | ❌ | ❌ |
| `manage_system` | Perangkat, Sync & Pengaturan | `perangkat`, `struk`, `sync`, `pengaturan`, `pengguna`, `pengingat`, `broadcast`, `langganan` | ✅ | ❌ | ❌ |

> Halaman dasar (`dashboard`, `menu`, `profil`, `akun`, `notifikasi`) selalu dapat diakses oleh semua level user yang tergabung di toko.

### Penerapan di UI & Navigasi
- **Navigasi tersembunyi otomatis**: menu, grup kosong, tombol CTA *Kasir (POS)*, banner *Langganan*, tab *Mobile Bottom Nav*, item *Menu Hub*, dan tile *Akses Cepat* di Dashboard yang tidak diizinkan otomatis disembunyikan.
- **Guard halaman (`src/App.tsx` & `src/components/pos-access-denied.tsx`)**: `navigateTo()` menolak perpindahan ke halaman terlarang dengan `toast.error`, dan tampilan fallback **Akses Dibatasi** muncul jika state mengarah ke halaman tanpa izin (termasuk saat ganti toko atau perubahan izin).
- **Konfigurasi oleh Owner (`src/components/pos-users-view.tsx`)**: bagian **Pembatasan Akses per Level** memungkinkan Owner mengaktifkan/menonaktifkan setiap izin untuk `Karyawan` serta mengembalikannya ke default (**Reset Default**). Perubahan disimpan per toko melalui `localDb.writeStoreScopedJson("ui_role_permissions", storeId, rolePermissions)`.

### Catatan
- Pengaturan `ui_role_permissions` saat ini tersimpan **lokal per toko** (`localDb` / `localStorage`). Pembatasan aksi granular di dalam transaksi (diskon > 10%, void, refund, hold bill) dapat langsung memakai helper `hasPermission(currentUserRole, rolePermissions, key)` dan disinkronkan ke backend/Supabase RLS bila dibutuhkan.

---

## 11. Pembatasan Fitur Berdasarkan Langganan (Entitlements)

Selain RBAC per level user, aplikasi membatasi fitur dan kapasitas toko berdasarkan status paket **Gratis (Free)** vs **Berlangganan (Pro / Trial)** dari tabel `subscriptions` (`db_subscription` di `localDb`).

### Prinsip Dua Lapis
- **Subscription Gate (`hasEntitlement`)**: menentukan apakah **toko** memiliki akses ke fitur/kapasitas tersebut.
- **RBAC Gate (`hasPermission`)**: menentukan apakah **level user** (`Owner` / `Karyawan` / `Pelanggan`) di dalam toko boleh membukanya.
- **Offline-first & Grace Period**: jika langganan berstatus `expired`, toko tetap mendapatkan **masa tenggang 7 hari** setelah `end_date` agar operasional kasir tidak terhenti mendadak. Data lama tidak pernah dihapus.

### Matriks Fitur Gratis vs Pro (`src/lib/pos-subscription.ts`)

| Kategori | Entitlement Key | Fitur / Halaman | Gratis (Free) | Berlangganan (Pro / Trial) |
| --- | --- | --- | --- | --- |
| **Outlet** | `multi_outlet` | Jumlah Outlet (`max_outlets`) | Maks. **1 outlet** | Sesuai paket |
| **Transaksi** | `unlimited_transactions` | Batas Transaksi / Bulan (`max_transactions`) | Maks. **300 transaksi/bulan** | **Unlimited** |
| **Riwayat** | `full_history` | Riwayat Transaksi (`transaksi`) | **30 hari terakhir** | Seluruh riwayat |
| **Katalog** | `unlimited_products` | Jumlah Produk Aktif (`katalog`) | Maks. **100 produk aktif** | **Unlimited** |
| **Stok** | `stock_mutation_export` | Ekspor CSV Mutasi Stok (`mutasi`) | Lihat saja | Lihat + Ekspor CSV |
| **Dashboard** | `full_dashboard_range` | Rentang Periode Dashboard (`dashboard`) | Hari Ini & Minggu Ini | Semua rentang (Bulan Ini & Semua) |
| **Analitik** | `profit_reports` | Laba & HPP Toko (`laporan`) | Terkunci (*soft paywall*) | Penuh |
| **Tim & RBAC** | `multi_staff` | Tambah Staf & Custom RBAC (`pengguna`) | Maks. **1 akun** (Owner) | Multi-staf + Custom RBAC |
| **Tim** | `staff_performance` | Kinerja & Aktivitas Staf (`kinerja-staf`) | Terkunci (*soft paywall*) | Penuh |
| **Notifikasi** | `broadcast` | Broadcast Notifikasi (`broadcast`) | Terkunci (*soft paywall*) | Penuh |
| **Struk** | `custom_receipt` | Kustomisasi Struk (`struk`) | Standar + QR struk online + watermark `ZelloPOS` | Tanpa watermark, logo & area bebas |
| **Cloud** | `cloud_sync` | Auto-sync Realtime (`sync`) | Lokal / terbatas | Penuh ke Supabase |
| **Pengingat** | `custom_reminders` | Pengingat Otomatis (`pengingat`) | Dasar | Kustom lanjutan |

### File Terkait
- `src/lib/pos-subscription.ts` — konstanta batas Free (`DEFAULT_FREE_LIMITS`), `MENU_REQUIRED_ENTITLEMENT`, `getStoreSubscriptionSummary()`, `hasEntitlement()`, `canAccessMenuBySubscription()`.
- `src/components/pos-pro-gate.tsx` — komponen *soft paywall* (`PosProGate`) dan badge `ProBadge`.
- `src/App.tsx` — meneruskan status `isMenuProLocked` ke sidebar, menu hub, dan dashboard, serta menampilkan `PosProGate` saat user Free membuka halaman Pro (`laporan`, `kinerja-staf`, `broadcast`).
- `src/components/pos-users-view.tsx` — menampilkan banner upgrade Pro & batas staf pada Free plan.
- `src/components/pos-receipt-view.tsx` — menandai watermark wajib `ZelloPOS` untuk Free plan.
- `src/components/pos-dashboard-view.tsx` — menampilkan badge `PRO` pada akses cepat `Laba & HPP` dan rentang `Bulan Ini` / `Semua` untuk Free plan.
