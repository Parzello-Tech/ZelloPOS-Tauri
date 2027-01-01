import { localDb } from "@/lib/local-db-store"
import { type PosMenuId } from "@/lib/pos-menu"

export type EntitlementKey =
  | "multi_outlet"
  | "unlimited_transactions"
  | "full_history"
  | "unlimited_products"
  | "stock_mutation_export"
  | "full_dashboard_range"
  | "profit_reports"
  | "multi_staff"
  | "staff_performance"
  | "broadcast"
  | "custom_receipt"
  | "cloud_sync"
  | "custom_reminders"

export interface EntitlementMeta {
  key: EntitlementKey
  label: string
  labelEn: string
  description: string
  descriptionEn: string
}

export const ENTITLEMENT_LIST: EntitlementMeta[] = [
  {
    key: "multi_outlet",
    label: "Multi Outlet",
    labelEn: "Multi Outlet",
    description: "Kelola lebih dari 1 cabang/outlet dalam satu akun.",
    descriptionEn: "Manage more than 1 branch/outlet in a single account.",
  },
  {
    key: "unlimited_transactions",
    label: "Transaksi Tanpa Batas",
    labelEn: "Unlimited Transactions",
    description: "Lewati batas 300 transaksi/bulan pada paket Gratis.",
    descriptionEn: "Remove the 300 monthly transactions limit on Free plan.",
  },
  {
    key: "full_history",
    label: "Riwayat Transaksi Lengkap",
    labelEn: "Full Transaction History",
    description: "Lihat riwayat transaksi lebih dari 30 hari terakhir.",
    descriptionEn: "Access transaction history beyond the last 30 days.",
  },
  {
    key: "unlimited_products",
    label: "Produk Tanpa Batas",
    labelEn: "Unlimited Products",
    description: "Simpan lebih dari 100 produk aktif di katalog.",
    descriptionEn: "Store more than 100 active products in the catalog.",
  },
  {
    key: "stock_mutation_export",
    label: "Ekspor Mutasi Stok",
    labelEn: "Export Stock Mutations",
    description: "Ekspor riwayat kartu stok ke file CSV.",
    descriptionEn: "Export stock mutation card history to CSV.",
  },
  {
    key: "full_dashboard_range",
    label: "Rentang Dashboard Lengkap",
    labelEn: "Full Dashboard Ranges",
    description: "Buka ringkasan performa Bulan Ini dan Semua Waktu.",
    descriptionEn: "Unlock This Month and All Time dashboard summaries.",
  },
  {
    key: "profit_reports",
    label: "Laporan Laba & HPP",
    labelEn: "Profit & COGS Reports",
    description: "Lihat kalkulasi laba kotor, HPP, dan ekspor laporan.",
    descriptionEn: "View gross profit, COGS calculations, and export reports.",
  },
  {
    key: "multi_staff",
    label: "Multi Staf & Custom RBAC",
    labelEn: "Multi Staff & Custom RBAC",
    description: "Tambahkan karyawan dan atur pembatasan akses per level.",
    descriptionEn: "Add staff members and customize role-based permissions.",
  },
  {
    key: "staff_performance",
    label: "Kinerja & Aktivitas Staf",
    labelEn: "Staff Performance & Activity",
    description: "Pantau omzet, transaksi, dan log aktivitas per karyawan.",
    descriptionEn: "Monitor revenue, transactions, and activity logs per staff.",
  },
  {
    key: "broadcast",
    label: "Broadcast Notifikasi",
    labelEn: "Broadcast Notifications",
    description: "Kirim pengumuman real-time ke seluruh perangkat staf.",
    descriptionEn: "Send real-time announcements to all staff devices.",
  },
  {
    key: "custom_receipt",
    label: "Kustomisasi Struk Penuh",
    labelEn: "Full Receipt Customization",
    description: "Hapus watermark ZelloPOS, tampilkan logo & area promo.",
    descriptionEn: "Remove ZelloPOS watermark, show logo & promo area.",
  },
  {
    key: "cloud_sync",
    label: "Auto-Sync Cloud Realtime",
    labelEn: "Realtime Cloud Auto-Sync",
    description: "Sinkronisasi otomatis & backup penuh ke Supabase.",
    descriptionEn: "Automatic sync and full cloud backup to Supabase.",
  },
  {
    key: "custom_reminders",
    label: "Pengingat Otomatis Lanjutan",
    labelEn: "Advanced Auto Reminders",
    description: "Kustom jadwal pengingat buka/tutup toko & stok menipis.",
    descriptionEn: "Customize open/close store and low-stock reminders.",
  },
]

export const DEFAULT_FREE_LIMITS = {
  maxOutlets: 1,
  maxTransactionsPerMonth: 300,
  maxActiveProducts: 100,
  historyDays: 30,
  maxStaffMembers: 1,
  gracePeriodDays: 7,
} as const

/** Halaman yang dikunci penuh dengan soft paywall (PosProGate) jika belum berlangganan */
export const MENU_REQUIRED_ENTITLEMENT: Partial<Record<PosMenuId, EntitlementKey>> = {
  laporan: "profit_reports",
  "kinerja-staf": "staff_performance",
  broadcast: "broadcast",
}

interface RawStoredSubscription {
  status?: string | null
  start_date?: string | null
  end_date?: string | null
  plan?: {
    slug?: string | null
    name?: string | null
    price?: number | null
    price_monthly?: number | null
    max_outlets?: number | null
    max_transactions?: number | null
    features?: Record<string, unknown> | null
  } | null
}

export interface SubscriptionStatusSummary {
  status: "active" | "trial" | "expired" | "free"
  isPro: boolean
  isTrial: boolean
  isExpired: boolean
  inGracePeriod: boolean
  planName: string
  endDate: string | null
  graceEndsAt: string | null
  maxOutlets: number
  maxTransactions: number | null
  features: Record<string, unknown>
}

export function resolveSubscriptionSummary(
  raw: RawStoredSubscription | null | undefined,
  nowMs: number = Date.now()
): SubscriptionStatusSummary {
  const statusRaw = (raw?.status ?? "").trim().toLowerCase()
  const planName = raw?.plan?.name?.trim() || "Free"
  const endDate = raw?.end_date ?? null
  const endMs = endDate ? new Date(endDate).getTime() : null
  const hasValidEnd = typeof endMs === "number" && Number.isFinite(endMs)
  const graceMs = DEFAULT_FREE_LIMITS.gracePeriodDays * 24 * 60 * 60 * 1000
  const features = raw?.plan?.features ?? {}

  const slugLower = (raw?.plan?.slug ?? "").trim().toLowerCase()
  const nameLower = planName.toLowerCase()
  const rawPrice = raw?.plan?.price_monthly ?? raw?.plan?.price
  const hasExplicitZeroPrice =
    typeof rawPrice === "number" && Number.isFinite(rawPrice) && rawPrice === 0
  const isFreePlan =
    slugLower.includes("free") ||
    slugLower.includes("gratis") ||
    nameLower.includes("free") ||
    nameLower.includes("gratis") ||
    (hasExplicitZeroPrice && statusRaw !== "trial")

  if (
    !raw ||
    (isFreePlan && statusRaw !== "trial") ||
    (statusRaw !== "active" && statusRaw !== "trial" && statusRaw !== "expired")
  ) {
    return {
      status: "free",
      isPro: false,
      isTrial: false,
      isExpired: false,
      inGracePeriod: false,
      planName,
      endDate,
      graceEndsAt: null,
      maxOutlets: raw?.plan?.max_outlets ?? DEFAULT_FREE_LIMITS.maxOutlets,
      maxTransactions:
        raw?.plan?.max_transactions ?? DEFAULT_FREE_LIMITS.maxTransactionsPerMonth,
      features,
    }
  }

  if (statusRaw === "active") {
    const expiredByDate = hasValidEnd && endMs < nowMs
    const inGrace = Boolean(expiredByDate && hasValidEnd && nowMs <= endMs + graceMs)
    return {
      status: expiredByDate ? "expired" : "active",
      isPro: !expiredByDate || inGrace,
      isTrial: false,
      isExpired: Boolean(expiredByDate),
      inGracePeriod: inGrace,
      planName,
      endDate,
      graceEndsAt: hasValidEnd ? new Date(endMs + graceMs).toISOString() : null,
      maxOutlets: raw.plan?.max_outlets ?? 10,
      maxTransactions: raw.plan?.max_transactions ?? null,
      features,
    }
  }

  if (statusRaw === "trial") {
    const expiredByDate = hasValidEnd && endMs < nowMs
    const inGrace = Boolean(expiredByDate && hasValidEnd && nowMs <= endMs + graceMs)
    return {
      status: expiredByDate ? "expired" : "trial",
      isPro: !expiredByDate || inGrace,
      isTrial: !expiredByDate,
      isExpired: Boolean(expiredByDate),
      inGracePeriod: inGrace,
      planName,
      endDate,
      graceEndsAt: hasValidEnd ? new Date(endMs + graceMs).toISOString() : null,
      maxOutlets: raw.plan?.max_outlets ?? 5,
      maxTransactions: raw.plan?.max_transactions ?? null,
      features,
    }
  }

  // status === "expired"
  const inGrace = Boolean(hasValidEnd && nowMs <= endMs + graceMs)
  return {
    status: "expired",
    isPro: inGrace,
    isTrial: false,
    isExpired: true,
    inGracePeriod: inGrace,
    planName,
    endDate,
    graceEndsAt: hasValidEnd ? new Date(endMs + graceMs).toISOString() : null,
    maxOutlets: inGrace
      ? (raw.plan?.max_outlets ?? DEFAULT_FREE_LIMITS.maxOutlets)
      : DEFAULT_FREE_LIMITS.maxOutlets,
    maxTransactions: inGrace
      ? (raw.plan?.max_transactions ?? null)
      : DEFAULT_FREE_LIMITS.maxTransactionsPerMonth,
    features,
  }
}

export function getStoreSubscriptionSummary(
  storeId: string | null | undefined
): SubscriptionStatusSummary {
  if (!storeId) return resolveSubscriptionSummary(null)
  const raw = localDb.readStoreScopedJson<RawStoredSubscription>(
    "db_subscription",
    storeId
  )
  return resolveSubscriptionSummary(raw)
}

export function hasEntitlement(
  summary: SubscriptionStatusSummary,
  key: EntitlementKey
): boolean {
  if (typeof summary.features?.[key] === "boolean") {
    return Boolean(summary.features[key])
  }
  return summary.isPro
}

export function getRequiredEntitlementForMenu(
  menuId: PosMenuId
): EntitlementKey | null {
  return MENU_REQUIRED_ENTITLEMENT[menuId] ?? null
}

export function canAccessMenuBySubscription(
  summary: SubscriptionStatusSummary,
  menuId: PosMenuId
): boolean {
  const required = getRequiredEntitlementForMenu(menuId)
  if (!required) return true
  return hasEntitlement(summary, required)
}

export function getEntitlementMeta(
  key: EntitlementKey
): EntitlementMeta | undefined {
  return ENTITLEMENT_LIST.find((item) => item.key === key)
}
