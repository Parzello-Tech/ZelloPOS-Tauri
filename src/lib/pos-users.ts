import { type UserRole as SupabaseUserRole } from "@/types/database"

/** Mengikuti CHECK constraint Supabase: public.users.role & public.store_members.role */
export type UserRole = SupabaseUserRole

export interface PosUser {
  id: string
  name: string
  username: string
  role: UserRole
  pin: string
  active: boolean
  lastLogin: string
}

export type PermissionKey =
  | "pos_checkout"
  | "hold_bill"
  | "large_discount"
  | "void_transaction"
  | "refund_transaction"
  | "manual_drawer"
  | "manage_catalog_stock"
  | "view_profit_reports"
  | "manage_system"

export interface PermissionMeta {
  key: PermissionKey
  label: string
  description: string
}

export const PERMISSION_LIST: PermissionMeta[] = [
  {
    key: "pos_checkout",
    label: "Layar Kasir & Pembayaran",
    description: "Buat transaksi penjualan dan terima pembayaran",
  },
  {
    key: "hold_bill",
    label: "Hold Bill",
    description: "Simpan dan panggil kembali tagihan sementara",
  },
  {
    key: "large_discount",
    label: "Diskon Besar (> 10%)",
    description: "Berikan potongan harga di atas batas standar",
  },
  {
    key: "void_transaction",
    label: "Batalkan Transaksi (Void)",
    description: "Batalkan transaksi berjalan atau selesai",
  },
  {
    key: "refund_transaction",
    label: "Pengembalian (Refund)",
    description: "Proses retur barang dan pengembalian dana",
  },
  {
    key: "manual_drawer",
    label: "Buka Laci Kas Manual",
    description: "Buka laci kas di luar transaksi tunai",
  },
  {
    key: "manage_catalog_stock",
    label: "Kelola Katalog & Stok",
    description: "Ubah produk, harga, restock, dan stock opname",
  },
  {
    key: "view_profit_reports",
    label: "Laporan Laba & Ekspor",
    description: "Lihat estimasi laba kotor dan ekspor data",
  },
  {
    key: "manage_system",
    label: "Perangkat, Sync & Pengaturan",
    description: "Ubah konfigurasi toko, printer, sync, dan pengguna",
  },
]

export type RolePermissionsMap = Record<UserRole, Record<PermissionKey, boolean>>

export const DEFAULT_ROLE_PERMISSIONS: RolePermissionsMap = {
  Owner: {
    pos_checkout: true,
    hold_bill: true,
    large_discount: true,
    void_transaction: true,
    refund_transaction: true,
    manual_drawer: true,
    manage_catalog_stock: true,
    view_profit_reports: true,
    manage_system: true,
  },
  Karyawan: {
    pos_checkout: true,
    hold_bill: true,
    large_discount: false,
    void_transaction: false,
    refund_transaction: false,
    manual_drawer: false,
    manage_catalog_stock: false,
    view_profit_reports: false,
    manage_system: false,
  },
  Pelanggan: {
    pos_checkout: false,
    hold_bill: false,
    large_discount: false,
    void_transaction: false,
    refund_transaction: false,
    manual_drawer: false,
    manage_catalog_stock: false,
    view_profit_reports: false,
    manage_system: false,
  },
}

export const INITIAL_POS_USERS: PosUser[] = [
  {
    id: "usr-1",
    name: "Kasir Utama",
    username: "admin",
    role: "Owner",
    pin: "123456",
    active: true,
    lastLogin: "Hari ini, 20:15",
  },
  {
    id: "usr-2",
    name: "Rina Wulandari",
    username: "rina.spv",
    role: "Karyawan",
    pin: "2580",
    active: true,
    lastLogin: "Hari ini, 14:02",
  },
  {
    id: "usr-3",
    name: "Dimas Pratama",
    username: "dimas.kasir",
    role: "Karyawan",
    pin: "1122",
    active: true,
    lastLogin: "Kemarin, 21:40",
  },
  {
    id: "usr-4",
    name: "Siti Rahma",
    username: "siti.kasir",
    role: "Karyawan",
    pin: "3344",
    active: false,
    lastLogin: "10 Des 2026",
  },
]
