# Tauri POS — Dokumentasi Produk & Milestone Pengembangan

## 1. Tentang Aplikasi (About)

**Tauri POS** adalah aplikasi Point of Sale (POS) desktop berbasis **offline-first** yang dibangun menggunakan **Tauri v2** (backend Rust) dan **React 19 + TypeScript + Tailwind CSS + shadcn/ui** (frontend). Aplikasi ini dirancang agar operasional kasir tetap berjalan lancar tanpa ketergantungan koneksi internet, mendukung perangkat keras kasir lokal, serta melakukan sinkronisasi data ke cloud secara otomatis dan aman saat koneksi tersedia.

### Tech Stack Saat Ini
- **Desktop Shell & Backend:** Tauri v2, Rust (`serde`, `serde_json`)
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui, Lucide Icons
- **Data & Validasi:** TanStack Table, Recharts, Zod

---

## 2. Daftar Fitur Inti (Core Features)

### 2.1. Keranjang & Hitung Transaksi
- Tambah item ke keranjang (klik katalog, pencarian cepat, atau scan barcode).
- Ubah jumlah item (`+`/`-` atau input manual) dan hapus item.
- Diskon per item maupun diskon total transaksi (persentase `%` atau nominal tetap `Rp`).
- Perhitungan pajak (PPN / pajak layanan, inklusif atau eksklusif, dapat dikonfigurasi).
- Kalkulasi otomatis subtotal, total diskon, pajak, grand total, nominal bayar, dan uang kembalian.

### 2.2. Multi-Metode Pembayaran
- Pembayaran **Tunai** (dengan tombol nominal cepat & hitung kembalian otomatis).
- Pembayaran **Transfer Bank / QRIS** (pencatatan nomor referensi/bukti bayar).
- Pembayaran **Kartu (Debit/Kredit)** (pencatatan 4 digit terakhir / approval code EDC).
- **Split Payment (Pembayaran Terpisah)**: Kombinasi beberapa metode pembayaran dalam satu transaksi (misal: sebagian tunai + sebagian transfer/kartu) hingga total tagihan lunas.

### 2.3. Hold Bill & Retur
- **Hold Bill (Simpan Tagihan Sementara):** Simpan transaksi yang belum dibayar (misal: pelanggan masih menambah belanjaan atau antre) dengan nama/catatan meja/pelanggan, lalu panggil kembali (resume) ke keranjang.
- **Void (Batalkan Transaksi):** Pembatalan transaksi yang sudah selesai/berjalan dengan pencatatan alasan void, otorisasi peran (Supervisor/Admin), serta pengembalian stok otomatis.
- **Refund (Pengembalian Barang/Dana):** Proses retur penuh atau sebagian (partial refund) per item dari riwayat transaksi, beserta penyesuaian stok (restock jika barang layak jual) dan pencatatan arus kas keluar.

### 2.4. Katalog & Pencarian Cepat
- Manajemen produk: tambah, ubah, arsipkan/hapus produk.
- Dukungan **varian produk** (ukuran, warna, rasa, dll.) dengan harga dan stok masing-masing.
- Pengelolaan harga jual, harga modal (HPP), kategori, **SKU**, dan **barcode**.
- Pencarian instan berdasarkan nama, SKU, atau kategori, serta dukungan input **barcode scanner** (keyboard wedge / HID maupun serial).

### 2.5. Manajemen Stok Lokal
- **Pemotongan stok otomatis** secara real-time di database lokal saat transaksi berhasil.
- Pencatatan **Restock (Barang Masuk)** dan **Stock Opname (Penyesuaian Stok)** lengkap dengan catatan/alasan dan riwayat mutasi stok (kartu stok).
- **Peringatan stok menipis (Low Stock Alert)** berdasarkan batas minimum stok per produk/varian.

### 2.6. Koneksi Perangkat Keras Lokal
- **Cetak Struk (Thermal Printer):** Dukungan protokol ESC/POS melalui koneksi **Bluetooth, USB, dan LAN (TCP/IP)** dari layer Rust/Tauri, termasuk pengaturan header/footer toko dan cetak ulang struk.
- **Cash Drawer (Laci Kas):** Perintah otomatis buka laci kas melalui printer/port saat pembayaran tunai selesai atau via tombol manual (dengan hak akses).
- **Barcode Scanner:** Integrasi pembacaan barcode cepat di layar kasir dan halaman katalog/opname.

### 2.7. Antrean Sinkronisasi (Sync Queue)
- Penyimpanan seluruh transaksi, mutasi stok, dan shift di **database lokal** (misal SQLite via Rust/Tauri) sebagai *source of truth* saat offline.
- **Antrean sinkronisasi (Outbox / Sync Queue):** Setiap perubahan data dicatat ke antrean dengan `idempotency_key` / UUID unik.
- **Unggah otomatis saat online:** Deteksi status jaringan, retry dengan *exponential backoff*, dan jaminan **anti-duplikasi** di server cloud.
- Status indikator sinkronisasi (Online/Offline, jumlah antrean tertunda, riwayat gagal sync & retry manual).

### 2.8. Shift, Hak Akses & Laporan
- **Manajemen Shift Kasir:** Pencatatan buka shift (modal awal kasir / *opening cash*), mutasi kas masuk/keluar selama shift, dan tutup shift (*closing*) dengan perhitungan selisih kas aktual vs sistem.
- **Hak Akses Berbasis Peran (RBAC):** Pembatasan akses fitur untuk peran seperti **Kasir**, **Supervisor/Manager**, dan **Admin/Owner** (misal: PIN/otorisasi untuk void, refund, diskon besar, buka laci manual, ubah harga, dan lihat laporan laba).
- **Rekap Harian & Ekspor Data:** Ringkasan penjualan harian, per metode pembayaran, produk terlaris, serta ekspor laporan ke format **CSV / Excel / PDF**.

---

## 3. Milestone Pengembangan

### Milestone 1: Fondasi Aplikasi & Penyimpanan Lokal
- [ ] Perancangan skema database lokal (SQLite di Rust/Tauri) untuk produk, varian, stok, transaksi, pembayaran, shift, pengguna, dan `sync_queue`.
- [ ] Setup state management & komunikasi IPC Tauri (`invoke` commands) antara React dan Rust.
- [ ] Sistem autentikasi lokal (login pengguna + verifikasi PIN cepat untuk kasir & otorisasi supervisor).
- [ ] Implementasi RBAC (Role-Based Access Control) dasar untuk Kasir, Supervisor, dan Admin.

### Milestone 2: Katalog Produk & Manajemen Stok Lokal
- [ ] CRUD Kategori, Produk, dan Varian (harga jual, HPP, SKU, barcode, batas stok minimum).
- [ ] Pencarian cepat katalog (nama, SKU, barcode) & integrasi input barcode scanner.
- [ ] Pencatatan mutasi stok: restock (barang masuk), stock opname, dan riwayat kartu stok.
- [ ] Indikator dan daftar peringatan stok menipis (Low Stock Alert).

### Milestone 3: Modul Kasir, Keranjang & Multi-Pembayaran
- [ ] UI layar kasir (POS workspace): daftar katalog/pencarian di kiri, keranjang transaksi di kanan.
- [ ] Logika keranjang: tambah/kurang qty, hapus item, diskon per item & diskon global, perhitungan pajak, dan pembulatan.
- [ ] Modul pembayaran: Tunai (hitung kembalian), Transfer/QRIS, Kartu (EDC), dan **Split Payment**.
- [ ] Pemotongan stok otomatis secara atomik saat transaksi selesai disimpan.

### Milestone 4: Hold Bill, Void & Retur (Refund)
- [ ] Fitur Hold Bill: simpan tagihan sementara, daftar tagihan tertahan, dan panggil kembali ke keranjang.
- [ ] Riwayat transaksi lokal dengan filter tanggal, nomor struk, kasir, dan metode bayar.
- [ ] Fitur Void transaksi (dengan alasan & PIN otorisasi) serta pemulihan stok otomatis.
- [ ] Fitur Refund (penuh & sebagian) beserta penyesuaian stok dan pencatatan pengembalian dana.

### Milestone 5: Koneksi Perangkat Keras Lokal
- [ ] Modul Rust untuk komunikasi ESC/POS printer via **USB, LAN (TCP/IP), dan Bluetooth**.
- [ ] Template cetak struk (logo/nama toko, daftar item, diskon, pajak, split payment, footer) + fitur cetak ulang struk.
- [ ] Integrasi perintah buka **Cash Drawer** otomatis saat transaksi tunai & tombol manual berizin.
- [ ] Pengujian kompatibilitas **Barcode Scanner** di layar kasir, katalog, dan opname.

### Milestone 6: Manajemen Shift & Laporan Operasional
- [ ] Alur buka shift (input modal awal) dan tutup shift (rekap kas sistem vs hitung fisik kasir, cetak laporan shift).
- [ ] Pencatatan kas masuk/keluar non-transaksi (petty cash) selama shift berjalan.
- [ ] Dashboard rekap harian: omzet, jumlah transaksi, rincian metode pembayaran, dan grafik penjualan (Recharts).
- [ ] Ekspor data transaksi, laporan harian, dan mutasi stok ke CSV / Excel / PDF.

### Milestone 7: Antrean Sinkronisasi (Sync Queue) & Stabilisasi
- [ ] Implementasi tabel & worker `sync_queue` dengan UUID / `idempotency_key` untuk mencegah duplikasi data di cloud.
- [ ] Detektor status koneksi internet dan mekanisme background sync otomatis + *exponential backoff*.
- [ ] UI monitor sinkronisasi (status Online/Offline, daftar antrean tertunda, detail error, dan tombol retry manual).
- [ ] Pengujian skenario offline-to-online penuh, stress test transaksi lokal, dan build installer desktop Tauri.
