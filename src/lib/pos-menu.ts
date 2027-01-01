import type { AppLang } from "@/hooks/use-app-lang"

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
      "Pembatasan akses void, refund, dan diskon besar",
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

const POS_MENU_META_EN: Record<PosMenuId, PosMenuMeta> = {
  dashboard: {
    id: "dashboard",
    title: "Dashboard",
    subtitle: "Daily sales summary, transaction performance, and store activity.",
    milestone: "Milestone 6 — Operational Reports",
    capabilities: [
      "Revenue, transaction count, and average basket summary",
      "Daily sales trend chart",
      "Recent transaction activity table",
    ],
  },
  kasir: {
    id: "kasir",
    title: "Cashier",
    subtitle: "Shopping cart, transaction calculation, and multi-payment methods.",
    milestone: "Milestone 3 — Cashier, Cart & Multi-Payment",
    capabilities: [
      "Add items from catalog, quick search, or barcode scan",
      "Adjust quantity, item/global discount, tax, and change calculation",
      "Multi-payment methods: Cash, Transfer/QRIS, Card, and Split Payment",
      "Save temporary bills (Hold Bill) directly from the cart",
    ],
  },
  transaksi: {
    id: "transaksi",
    title: "History & Analytics",
    subtitle: "Manage held bills, voids, and refunds.",
    milestone: "Milestone 4 — Hold Bill, Void & Refund",
    capabilities: [
      "Resume or delete Hold Bills",
      "Local transaction history with date, receipt, and cashier filters",
      "Void transactions with authorization PIN and stock restoration",
      "Process full or partial refunds per item",
    ],
  },
  katalog: {
    id: "katalog",
    title: "Product Catalog",
    subtitle: "Manage products, variants, prices, SKUs, and barcodes for fast search.",
    milestone: "Milestone 2 — Product Catalog & Stock Management",
    capabilities: [
      "Add, edit, and archive products and categories",
      "Product variant support (size, color, flavor) with separate pricing",
      "SKU, barcode, selling price, and cost price (COGS) management",
      "Instant search and barcode scanner input compatibility",
    ],
  },
  stok: {
    id: "stok",
    title: "Local Stock",
    subtitle: "Monitor real-time stock, restock, stocktake, and low-stock alerts.",
    milestone: "Milestone 2 — Local Stock Management",
    capabilities: [
      "Automatic stock deduction when a checkout succeeds",
      "Record incoming stock (Restock) and adjustments (Stocktake)",
      "Complete stock card mutation history with notes",
      "Automatic alerts for low-stock products",
    ],
  },
  mutasi: {
    id: "mutasi",
    title: "Stock Mutations",
    subtitle: "Track all incoming/outgoing stock flows, log manual mutations, and export stock cards.",
    milestone: "Milestone 2 — Local Stock Management",
    capabilities: [
      "Full stock mutation log (Sale, Restock, Stocktake, Return, Damaged/Lost, Transfer)",
      "Record manual stock mutations per product or variant with reason notes",
      "Summary of total in, total out, and net difference",
      "Export stock mutation history to CSV for auditing",
    ],
  },
  laporan: {
    id: "laporan",
    title: "Reports & Export",
    subtitle: "Daily sales recap, payment method breakdown, and data export.",
    milestone: "Milestone 6 — Reports & Data Export",
    capabilities: [
      "Daily sales, discount, tax, and gross profit recap",
      "Revenue breakdown by payment method (Cash, Transfer, Card)",
      "Best-selling products and stock mutation summary",
      "Export reports to CSV, Excel, or PDF format",
    ],
  },
  sync: {
    id: "sync",
    title: "Sync Queue",
    subtitle: "Store data locally and upload automatically to the cloud without duplicates.",
    milestone: "Milestone 7 — Synchronization Queue",
    capabilities: [
      "Offline-first local storage as the primary source of truth",
      "Sync queue with unique idempotency keys",
      "Automatic upload when online with gradual retries",
      "Monitor pending queue status and manual sync trigger",
    ],
  },
  perangkat: {
    id: "perangkat",
    title: "Printer",
    subtitle: "Receipt printer connection and printing settings.",
    milestone: "Milestone 5 — Local Hardware Connection",
    capabilities: [
      "Connect thermal ESC/POS printers via Bluetooth, USB, or LAN (TCP/IP)",
      "Configure receipt header/footer and test print",
      "Barcode scanner configuration and read testing",
    ],
  },
  pengguna: {
    id: "pengguna",
    title: "Roles & Users",
    subtitle: "Manage cashier accounts, roles, and access limits for sensitive features.",
    milestone: "Milestone 1 — Foundation & RBAC",
    capabilities: [
      "User management for Cashier, Supervisor, and Admin roles",
      "Quick PIN setup for cashier login and supervisor authorization",
      "Restrict access to void, refund, and large discounts",
    ],
  },
  pengaturan: {
    id: "pengaturan",
    title: "Store Settings",
    subtitle: "Store profile, default tax rate, rounding, and POS preferences.",
    milestone: "Milestone 1 — App Configuration",
    capabilities: [
      "Store name, address, and contact info for receipt headers",
      "Inclusive/exclusive tax (VAT) rate and rounding settings",
      "Offline mode preferences and auto-print receipt behavior",
    ],
  },
  menu: {
    id: "menu",
    title: "Settings",
    subtitle: "Account profile, active store, operations, and devices.",
    milestone: "Milestone 1 — App Configuration",
    capabilities: [
      "Quick access to account, app, and sync settings",
      "Manage store info, staff, and profit/COGS",
      "Printer connection, receipt customization, and notifications",
    ],
  },
  notifikasi: {
    id: "notifikasi",
    title: "Notification Center",
    subtitle: "Store announcements, low-stock alerts, and account messages.",
    milestone: "Operations & Notifications",
    capabilities: [
      "Automatic low-stock and sync queue alerts",
      "Store broadcast and cashier void history",
      "Account inbox and system updates",
    ],
  },
  struk: {
    id: "struk",
    title: "Receipt Customization",
    subtitle: "Customize logo, message, QR code, and receipt preview.",
    milestone: "Operations & Printer",
    capabilities: [
      "Receipt header, logo, contact info, and opening/closing messages",
      "Custom notes (promos, Wi-Fi, opening hours) and QR code",
      "Real-time thermal preview and direct test print",
    ],
  },
  profil: {
    id: "profil",
    title: "My Profile",
    subtitle: "Manage your account details and security.",
    milestone: "Account & Profile",
    capabilities: [
      "Account identity summary and profile photo",
      "Email details and account registration date",
      "Sign-in method status & OAuth connections",
    ],
  },
  "kinerja-staf": {
    id: "kinerja-staf",
    title: "Staff Performance & Activity",
    subtitle: "Monitor sales contribution and store staff activity history.",
    milestone: "Team Management",
    capabilities: [
      "Revenue, transaction, and void summary per staff",
      "Activity log for cashier, stock, void/refund, and login",
      "Filter by staff, period, and activity category",
    ],
  },
  langganan: {
    id: "langganan",
    title: "Manage Subscription",
    subtitle: "Active plan status and Google Play Billing history.",
    milestone: "Account & Plan",
    capabilities: [
      "Active plan status and included features summary",
      "Google Play Billing transaction history",
      "Plan changes available via Mobile / Android devices",
    ],
  },
  pengingat: {
    id: "pengingat",
    title: "Notifications & Reminders",
    subtitle: "Configure stock alerts, sync warnings, daily reports, and preferences.",
    milestone: "Operations & Notifications",
    capabilities: [
      "Low-stock, out-of-stock, and sync queue alerts",
      "Daily sales summary & closing shift reminders",
      "Sound preferences, system notifications, and test alert",
    ],
  },
  broadcast: {
    id: "broadcast",
    title: "Broadcast Notification",
    subtitle: "Send real-time announcements to all store staff devices.",
    milestone: "Operations & Notifications",
    capabilities: [
      "Live notification preview before sending",
      "Notification type options (Announcement, Important, Promo, Maintenance)",
      "Instant message delivery to all staff devices",
    ],
  },
  akun: {
    id: "akun",
    title: "Account Settings",
    subtitle: "Manage password, Google/email links, PIN, and session security.",
    milestone: "Account & Security",
    capabilities: [
      "Change password with strength indicator",
      "Link/unlink Google account, change email, and set cashier PIN",
      "2FA settings, auto-lock screen, and session management",
    ],
  },
}

export function getPosMenuMeta(menuId: PosMenuId, lang: AppLang): PosMenuMeta {
  return lang === "EN" ? POS_MENU_META_EN[menuId] : POS_MENU_META[menuId]
}
