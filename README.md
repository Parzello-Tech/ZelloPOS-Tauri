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
- Perintah buka **Cash Drawer** otomatis/manual.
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
- ⬜ **Hardware Lanjutan**: printer Bluetooth, USB raw ESC/POS, perintah buka Cash Drawer.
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

# Build aplikasi Tauri desktop
npm run tauri build
```

> Catatan: pada `vite.config.ts`, terdapat peringatan minor Vite v8 mengenai penggunaan `__dirname` (disarankan diganti `import.meta.dirname`). Tidak memengaruhi hasil build.
