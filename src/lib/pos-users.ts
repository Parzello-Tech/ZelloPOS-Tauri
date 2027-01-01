import { type PosMenuId } from "@/lib/pos-menu"
import { type UserRole as SupabaseUserRole } from "@/types/database"

/** Mengikuti CHECK constraint Supabase: public.users.role & public.store_members.role */
export type UserRole = SupabaseUserRole

export interface PosUser {
  id: string
  /** ID baris pada public.store_members (dipakai untuk update/delete keanggotaan) */
  memberId?: string
  /** ID user pada auth.users / public.users (dipakai untuk mencocokkan cashier_id transaksi & stok) */
  userId?: string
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
  | "manage_catalog_stock"
  | "view_profit_reports"
  | "manage_system"

export interface PermissionMeta {
  key: PermissionKey
  label: string
  labelEn: string
  description: string
  descriptionEn: string
  /** Daftar halaman yang dikunci oleh izin ini */
  menus?: PosMenuId[]
}

export const PERMISSION_LIST: PermissionMeta[] = [
  {
    key: "pos_checkout",
    label: "Layar Kasir & Pembayaran",
    labelEn: "Cashier Screen & Checkout",
    description: "Buat transaksi penjualan, terima pembayaran, dan lihat riwayat",
    descriptionEn: "Create sales transactions, accept payments, and view history",
    menus: ["kasir", "transaksi"],
  },
  {
    key: "hold_bill",
    label: "Hold Bill",
    labelEn: "Hold Bill",
    description: "Simpan dan panggil kembali tagihan sementara",
    descriptionEn: "Save and resume temporary held bills",
  },
  {
    key: "large_discount",
    label: "Diskon Besar (> 10%)",
    labelEn: "Large Discount (> 10%)",
    description: "Berikan potongan harga di atas batas standar",
    descriptionEn: "Apply discounts above the standard limit",
  },
  {
    key: "void_transaction",
    label: "Batalkan Transaksi (Void)",
    labelEn: "Void Transaction",
    description: "Batalkan transaksi berjalan atau selesai",
    descriptionEn: "Cancel ongoing or completed transactions",
  },
  {
    key: "refund_transaction",
    label: "Pengembalian (Refund)",
    labelEn: "Refund Transaction",
    description: "Proses retur barang dan pengembalian dana",
    descriptionEn: "Process item returns and customer refunds",
  },
  {
    key: "manage_catalog_stock",
    label: "Kelola Katalog & Stok",
    labelEn: "Manage Catalog & Stock",
    description: "Ubah produk, kategori, harga, restock, dan mutasi stok",
    descriptionEn: "Edit products, categories, pricing, restock, and stock mutations",
    menus: ["katalog", "stok", "mutasi"],
  },
  {
    key: "view_profit_reports",
    label: "Laporan Laba & Ekspor",
    labelEn: "Profit Reports & Export",
    description: "Lihat estimasi laba kotor, kinerja staf, dan ekspor data",
    descriptionEn: "View gross profit estimates, staff performance, and export data",
    menus: ["laporan", "kinerja-staf"],
  },
  {
    key: "manage_system",
    label: "Perangkat, Sync & Pengaturan",
    labelEn: "Devices, Sync & Settings",
    description: "Ubah konfigurasi toko, printer, struk, sync, notifikasi, dan pengguna",
    descriptionEn: "Configure store settings, printer, receipt, sync, alerts, and staff",
    menus: [
      "perangkat",
      "struk",
      "sync",
      "pengaturan",
      "pengguna",
      "pengingat",
      "broadcast",
      "langganan",
    ],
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
    manage_catalog_stock: true,
    view_profit_reports: false,
    manage_system: false,
  },
  Pelanggan: {
    pos_checkout: false,
    hold_bill: false,
    large_discount: false,
    void_transaction: false,
    refund_transaction: false,
    manage_catalog_stock: false,
    view_profit_reports: false,
    manage_system: false,
  },
}

/**
 * Peta kebutuhan izin untuk setiap halaman/menu POS.
 * Menu yang tidak tercantum (dashboard, menu, profil, akun, notifikasi)
 * selalu dapat diakses oleh semua level user yang sudah login ke toko.
 */
export const MENU_REQUIRED_PERMISSION: Partial<Record<PosMenuId, PermissionKey>> = {
  kasir: "pos_checkout",
  transaksi: "pos_checkout",
  katalog: "manage_catalog_stock",
  stok: "manage_catalog_stock",
  mutasi: "manage_catalog_stock",
  laporan: "view_profit_reports",
  "kinerja-staf": "view_profit_reports",
  perangkat: "manage_system",
  struk: "manage_system",
  sync: "manage_system",
  pengaturan: "manage_system",
  pengguna: "manage_system",
  pengingat: "manage_system",
  broadcast: "manage_system",
  langganan: "manage_system",
}

export function normalizeUserRole(role?: string | null): UserRole {
  const upper = (role ?? "").trim().toUpperCase()
  if (upper === "OWNER") return "Owner"
  if (upper === "PELANGGAN") return "Pelanggan"
  return "Karyawan"
}

export function mergeRolePermissions(
  saved?: Partial<Record<UserRole, Partial<Record<PermissionKey, boolean>>>> | null
): RolePermissionsMap {
  return {
    Owner: { ...DEFAULT_ROLE_PERMISSIONS.Owner },
    Karyawan: {
      ...DEFAULT_ROLE_PERMISSIONS.Karyawan,
      ...(saved?.Karyawan ?? {}),
    },
    Pelanggan: {
      ...DEFAULT_ROLE_PERMISSIONS.Pelanggan,
      ...(saved?.Pelanggan ?? {}),
    },
  }
}

export function hasPermission(
  role: UserRole | string | null | undefined,
  permissions: RolePermissionsMap,
  key: PermissionKey
): boolean {
  const normalized = normalizeUserRole(role)
  // Owner selalu punya akses penuh agar tidak bisa mengunci dirinya sendiri.
  if (normalized === "Owner") return true
  return Boolean(permissions[normalized]?.[key])
}

export function getRequiredPermissionForMenu(
  menuId: PosMenuId
): PermissionKey | null {
  return MENU_REQUIRED_PERMISSION[menuId] ?? null
}

export function canAccessMenu(
  role: UserRole | string | null | undefined,
  permissions: RolePermissionsMap,
  menuId: PosMenuId
): boolean {
  const required = getRequiredPermissionForMenu(menuId)
  if (!required) return true
  return hasPermission(role, permissions, required)
}

export function getPermissionMeta(key: PermissionKey): PermissionMeta | undefined {
  return PERMISSION_LIST.find((item) => item.key === key)
}

export const INITIAL_POS_USERS: PosUser[] = []
