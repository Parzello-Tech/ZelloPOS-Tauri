export type PosMenuId =
  | "dashboard"
  | "kasir"
  | "transaksi"
  | "katalog"
  | "stok"
  | "mutasi"
  | "shift"
  | "laporan"
  | "sync"
  | "perangkat"
  | "pengguna"
  | "pengaturan"

export interface PosMenuMeta {
  id: PosMenuId
  title: string
  subtitle: string
  milestone: string
  capabilities: string[]
}

export const POS_MENU_META: Record<PosMenuId, PosMenuMeta> = {
  dashboard: {
    id: "dashboard",
    title: "Dashboard",
    subtitle: "Ringkasan penjualan harian, performa transaksi, dan aktivitas toko.",
    milestone: "Milestone 6 — Laporan Operasional",
    capabilities: [
      "Ringkasan omzet, jumlah transaksi, dan rata-rata keranjang",
      "Grafik tren penjualan harian",
      "Tabel aktivitas transaksi terbaru",
    ],
  },
  kasir: {
    id: "kasir",
    title: "Kasir (POS)",
    subtitle: "Keranjang belanja, hitung transaksi, dan multi-metode pembayaran.",
    milestone: "Milestone 3 — Kasir, Keranjang & Multi-Pembayaran",
    capabilities: [
      "Tambah item dari katalog, pencarian cepat, atau scan barcode",
      "Ubah jumlah item, diskon per item/global, pajak, dan hitung kembalian",
      "Multi-metode pembayaran: Tunai, Transfer/QRIS, Kartu, dan Split Payment",
      "Simpan tagihan sementara (Hold Bill) langsung dari keranjang",
    ],
  },
  transaksi: {
    id: "transaksi",
    title: "Hold Bill & Retur",
    subtitle: "Kelola tagihan tertahan, pembatalan (void), dan pengembalian (refund).",
    milestone: "Milestone 4 — Hold Bill, Void & Retur",
    capabilities: [
      "Panggil kembali (resume) atau hapus tagihan Hold Bill",
      "Riwayat transaksi lokal dengan filter tanggal, struk, dan kasir",
      "Batalkan transaksi (Void) dengan PIN otorisasi dan pemulihan stok",
      "Proses pengembalian penuh atau sebagian (Refund) per item",
    ],
  },
  katalog: {
    id: "katalog",
    title: "Katalog Produk",
    subtitle: "Kelola produk, varian, harga, SKU, dan barcode untuk pencarian cepat.",
    milestone: "Milestone 2 — Katalog Produk & Manajemen Stok",
    capabilities: [
      "Tambah, ubah, dan arsipkan produk serta kategori",
      "Dukungan varian produk (ukuran, warna, rasa) dengan harga terpisah",
      "Pengelolaan SKU, barcode, harga jual, dan harga modal (HPP)",
      "Pencarian instan dan kompatibilitas input barcode scanner",
    ],
  },
  stok: {
    id: "stok",
    title: "Stok Lokal",
    subtitle: "Pantau stok real-time, restock, opname, dan peringatan stok menipis.",
    milestone: "Milestone 2 — Manajemen Stok Lokal",
    capabilities: [
      "Pemotongan stok otomatis saat transaksi kasir berhasil",
      "Pencatatan barang masuk (Restock) dan penyesuaian (Stock Opname)",
      "Riwayat mutasi kartu stok lengkap dengan catatan perubahan",
      "Peringatan otomatis untuk produk dengan stok menipis",
    ],
  },
  mutasi: {
    id: "mutasi",
    title: "Mutasi Stok",
    subtitle: "Pantau seluruh arus keluar-masuk stok, catat mutasi manual, dan ekspor kartu stok.",
    milestone: "Milestone 2 — Manajemen Stok Lokal",
    capabilities: [
      "Riwayat lengkap mutasi stok (Penjualan, Restock, Opname, Retur, Rusak/Hilang, Transfer)",
      "Catat mutasi stok manual per produk atau varian dengan catatan alasan",
      "Ringkasan total barang masuk, barang keluar, dan selisih bersih",
      "Ekspor riwayat mutasi stok ke CSV untuk audit",
    ],
  },
  shift: {
    id: "shift",
    title: "Shift Kasir",
    subtitle: "Catat buka/tutup kasir, modal awal, kas masuk/keluar, dan selisih kas.",
    milestone: "Milestone 6 — Manajemen Shift",
    capabilities: [
      "Buka shift dengan pencatatan modal awal kasir (opening cash)",
      "Catat transaksi kas masuk/keluar non-penjualan (petty cash)",
      "Tutup shift (closing) dengan perbandingan kas sistem vs fisik",
      "Cetak ringkasan laporan tutup shift",
    ],
  },
  laporan: {
    id: "laporan",
    title: "Laporan & Ekspor",
    subtitle: "Rekap penjualan harian, rincian metode bayar, dan ekspor data.",
    milestone: "Milestone 6 — Laporan & Ekspor Data",
    capabilities: [
      "Rekap harian penjualan, diskon, pajak, dan laba kotor",
      "Rincian pemasukan per metode pembayaran (Tunai, Transfer, Kartu)",
      "Daftar produk terlaris dan ringkasan mutasi stok",
      "Ekspor laporan ke format CSV, Excel, atau PDF",
    ],
  },
  sync: {
    id: "sync",
    title: "Antrean Sync",
    subtitle: "Simpan data lokal dan unggah otomatis ke cloud tanpa duplikasi.",
    milestone: "Milestone 7 — Antrean Sinkronisasi (Sync Queue)",
    capabilities: [
      "Penyimpanan lokal offline-first sebagai sumber data utama",
      "Antrean sinkronisasi dengan ID unik anti-duplikasi (idempotency key)",
      "Unggah otomatis saat internet aktif dengan retry bertahap",
      "Monitor status antrean tertunda dan tombol sinkronisasi manual",
    ],
  },
  perangkat: {
    id: "perangkat",
    title: "Perangkat Keras",
    subtitle: "Konfigurasi printer struk Bluetooth/USB/LAN, laci kas, dan scanner.",
    milestone: "Milestone 5 — Koneksi Perangkat Keras Lokal",
    capabilities: [
      "Koneksi printer thermal ESC/POS via Bluetooth, USB, atau LAN (TCP/IP)",
      "Atur header/footer struk dan uji cetak struk",
      "Konfigurasi buka laci kas (Cash Drawer) otomatis atau manual",
      "Pengaturan dan uji pembacaan Barcode Scanner",
    ],
  },
  pengguna: {
    id: "pengguna",
    title: "Hak Akses & Pengguna",
    subtitle: "Kelola akun kasir, peran (role), dan batasan akses fitur sensitif.",
    milestone: "Milestone 1 — Fondasi & RBAC",
    capabilities: [
      "Manajemen pengguna untuk peran Kasir, Supervisor, dan Admin",
      "Pengaturan PIN cepat untuk login kasir dan otorisasi supervisor",
      "Pembatasan akses void, refund, diskon besar, dan buka laci manual",
    ],
  },
  pengaturan: {
    id: "pengaturan",
    title: "Pengaturan Toko",
    subtitle: "Profil toko, tarif pajak default, pembulatan, dan preferensi POS.",
    milestone: "Milestone 1 — Konfigurasi Aplikasi",
    capabilities: [
      "Informasi nama toko, alamat, dan kontak untuk header struk",
      "Pengaturan tarif pajak (PPN) inklusif/eksklusif dan pembulatan",
      "Preferensi mode offline dan perilaku cetak struk otomatis",
    ],
  },
}
