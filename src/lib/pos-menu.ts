export type PosMenuId =
  | "dashboard"
  | "kasir"
  | "transaksi"
  | "katalog"
  | "stok"
  | "mutasi"
  | "laporan"
  | "sync"
  | "perangkat"
  | "pengguna"
  | "pengaturan"
  | "profil"
  | "kinerja-staf"
  | "langganan"
  | "pengingat"
  | "broadcast"
  | "akun"
  | "menu"
  | "notifikasi"
  | "struk"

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
    title: "Kasir",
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
    title: "Riwayat & Analitik",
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
    title: "Printer",
    subtitle: "Pengaturan koneksi dan cetak printer struk.",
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
  menu: {
    id: "menu",
    title: "Pengaturan",
    subtitle: "Profil akun, toko aktif, operasional, dan perangkat.",
    milestone: "Milestone 1 — Konfigurasi Aplikasi",
    capabilities: [
      "Akses cepat pengaturan akun, aplikasi, dan sinkronisasi",
      "Pengelolaan informasi toko, karyawan, dan laba/HPP",
      "Koneksi printer, kustomisasi struk, dan notifikasi",
    ],
  },
  notifikasi: {
    id: "notifikasi",
    title: "Pusat Notifikasi",
    subtitle: "Pengumuman toko, peringatan stok menipis, dan pesan akun.",
    milestone: "Operasional & Notifikasi",
    capabilities: [
      "Peringatan otomatis stok menipis dan antrean sinkronisasi",
      "Riwayat broadcast toko dan void kasir",
      "Kotak masuk akun dan pembaruan sistem",
    ],
  },
  struk: {
    id: "struk",
    title: "Kustomisasi Struk",
    subtitle: "Atur tampilan logo, pesan, QR code, dan pratinjau struk.",
    milestone: "Operasional & Printer",
    capabilities: [
      "Kop struk, logo, kontak, dan pesan pembuka/penutup",
      "Area bebas (promo, Wi-Fi, jam buka) dan QR code struk",
      "Pratinjau thermal real-time dan uji cetak langsung",
    ],
  },
  profil: {
    id: "profil",
    title: "Profil Saya",
    subtitle: "Kelola detail akun dan keamanan Anda.",
    milestone: "Akun & Profil",
    capabilities: [
      "Ringkasan identitas akun dan foto profil",
      "Detail email dan tanggal pendaftaran akun",
      "Status metode masuk & koneksi OAuth",
    ],
  },
  "kinerja-staf": {
    id: "kinerja-staf",
    title: "Kinerja & Aktivitas Staf",
    subtitle: "Pantau kontribusi penjualan dan riwayat aktivitas staf toko.",
    milestone: "Manajemen Tim",
    capabilities: [
      "Ringkasan omzet, transaksi, dan void per staf",
      "Riwayat aktivitas kasir, stok, void/refund, dan login",
      "Filter berdasarkan staf, periode, dan kategori aktivitas",
    ],
  },
  langganan: {
    id: "langganan",
    title: "Kelola Langganan",
    subtitle: "Status paket aktif dan riwayat tagihan Google Play Billing.",
    milestone: "Akun & Paket",
    capabilities: [
      "Ringkasan status dan fitur paket aktif",
      "Riwayat transaksi langganan Google Play Billing",
      "Perubahan paket khusus melalui perangkat Mobile / Android",
    ],
  },
  pengingat: {
    id: "pengingat",
    title: "Notifikasi & Pengingat",
    subtitle: "Atur peringatan stok, sync, laporan harian, dan preferensi.",
    milestone: "Operasional & Notifikasi",
    capabilities: [
      "Peringatan stok rendah, stok habis, dan antrean sync",
      "Pengingat ringkasan penjualan harian & tutup kasir",
      "Preferensi suara, notifikasi sistem, dan uji notifikasi",
    ],
  },
  broadcast: {
    id: "broadcast",
    title: "Broadcast Notifikasi",
    subtitle: "Kirim pengumuman real-time ke seluruh perangkat staf toko.",
    milestone: "Operasional & Notifikasi",
    capabilities: [
      "Live preview tampilan notifikasi sebelum dikirim",
      "Pilihan tipe pemberitahuan (Pengumuman, Penting, Promo, Pemeliharaan)",
      "Pengiriman pesan instan ke seluruh perangkat staf",
    ],
  },
  akun: {
    id: "akun",
    title: "Pengaturan Akun",
    subtitle: "Kelola kata sandi, tautan Google/email, PIN, dan keamanan sesi.",
    milestone: "Akun & Keamanan",
    capabilities: [
      "Ganti kata sandi dengan indikator kekuatan password",
      "Tautkan/putus akun Google, ubah email, dan atur PIN kasir",
      "Pengaturan 2FA, kunci otomatis layar, dan manajemen sesi",
    ],
  },
}
