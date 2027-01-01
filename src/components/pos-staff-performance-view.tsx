import * as React from "react"
import { PageAppBar } from "@/components/page-app-bar"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { localDb } from "@/lib/local-db-store"
import { type PosUser } from "@/lib/pos-users"
import {
  type Product,
  type StockChangeType,
  type StockHistory,
  type Transaction,
  type TransactionItem,
} from "@/types/database"
import { useI18n } from "@/hooks/use-app-lang"
import { cn } from "@/lib/utils"
import {
  ActivityIcon,
  ArrowLeftRightIcon,
  BanknoteIcon,
  BarChart3Icon,
  BoxesIcon,
  CalendarIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  CreditCardIcon,
  HashIcon,
  ImageIcon,
  LogInIcon,
  Maximize2Icon,
  PackageIcon,
  ReceiptTextIcon,
  RotateCcwIcon,
  SearchIcon,
  ShieldCheckIcon,
  ShoppingBagIcon,
  StickyNoteIcon,
  TagIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  UserIcon,
  WalletIcon,
  XCircleIcon,
  XIcon,
} from "lucide-react"

type PerformanceTab = "kinerja" | "aktivitas"
type PeriodFilter = "today" | "7d" | "30d"
type ActivityDateFilter = "all" | "today" | "yesterday" | "custom"
type ActivityCategory = "all" | "transaksi" | "stok" | "void" | "sistem"

interface StaffActivityItem {
  id: string
  dateKey: string
  dateLabel: string
  time: string
  createdAt: string | null
  staffName: string
  staffRole: string
  category: Exclude<ActivityCategory, "all">
  title: string
  detail: string
  rawTransaction?: Transaction
  rawStock?: StockHistory
}

function stockChangeTypeLabel(
  type: StockChangeType,
  t: (idText: string, enText: string) => string
): string {
  switch (type) {
    case "sale":
      return t("Penjualan", "Sale")
    case "manual_addition":
      return t("Penambahan Manual", "Manual Addition")
    case "manual_reduction":
      return t("Pengurangan Manual", "Manual Reduction")
    case "manual_adjustment":
      return t("Penyesuaian Manual", "Manual Adjustment")
    default:
      return type
  }
}

function categoryLabel(
  category: Exclude<ActivityCategory, "all">,
  t: (idText: string, enText: string) => string
): string {
  switch (category) {
    case "transaksi":
      return t("Transaksi", "Transaction")
    case "stok":
      return t("Mutasi Stok", "Stock Change")
    case "void":
      return t("Void / Refund", "Void / Refund")
    case "sistem":
      return t("Login / Kas", "Login / Cash")
  }
}

function paymentMethodLabel(
  method: string | null | undefined,
  t: (idText: string, enText: string) => string
): string {
  const m = method ?? "Tunai"
  if (m === "Tunai") return t("Tunai", "Cash")
  return m
}

function txStatusLabel(
  status: string | null | undefined,
  t: (idText: string, enText: string) => string
): string {
  if (status === "Dibatalkan") return t("Dibatalkan", "Cancelled")
  if (status === "Pending") return t("Pending", "Pending")
  return t("Berhasil", "Completed")
}

function formatFullDateTime(iso: string | null, locale: string): string {
  if (!iso) return "-"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "-"
  return d.toLocaleString(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function toLocalDateKey(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return ""
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

function PaginationBar({
  pageSize,
  onPageSizeChange,
  itemLabel,
}: {
  pageSize: number
  onPageSizeChange: (size: number) => void
  itemLabel: string
}) {
  const { t } = useI18n()
  return (
    <Select
      value={String(pageSize)}
      onValueChange={(val) => {
        if (val) onPageSizeChange(Number(val))
      }}
    >
      <SelectTrigger
        aria-label={t(
          `Jumlah ${itemLabel} per halaman`,
          `Number of ${itemLabel} per page`
        )}
        className="h-8 w-[92px] rounded-full border-neutral-200/80 bg-white px-2.5 text-[12px] font-semibold dark:border-border dark:bg-card"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="10">10 / {t("hal", "pg")}</SelectItem>
        <SelectItem value="20">20 / {t("hal", "pg")}</SelectItem>
        <SelectItem value="50">50 / {t("hal", "pg")}</SelectItem>
        <SelectItem value="100">100 / {t("hal", "pg")}</SelectItem>
      </SelectContent>
    </Select>
  )
}

function PaginationFooter({
  safePage,
  totalPages,
  onPageChange,
}: {
  safePage: number
  totalPages: number
  onPageChange: (page: number) => void
}) {
  const { t } = useI18n()
  if (totalPages <= 1) return null
  return (
    <div className="flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row">
      <p className="text-[12.5px] font-medium text-neutral-500 tabular-nums dark:text-muted-foreground">
        {t("Halaman", "Page")}{" "}
        <span className="font-bold text-neutral-900 dark:text-foreground">
          {safePage}
        </span>{" "}
        {t("dari", "of")}{" "}
        <span className="font-bold text-neutral-900 dark:text-foreground">
          {totalPages}
        </span>
      </p>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          aria-label={t("Halaman sebelumnya", "Previous page")}
          className="inline-flex h-9 items-center gap-1 rounded-full border border-neutral-200/80 bg-white px-3 text-[12.5px] font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 dark:border-border dark:bg-card dark:text-foreground"
        >
          <ChevronLeftIcon className="size-4" />
          <span className="hidden sm:inline">{t("Sebelumnya", "Previous")}</span>
        </button>

        {Array.from({ length: totalPages }, (_, i) => i + 1)
          .filter(
            (page) =>
              page === 1 ||
              page === totalPages ||
              Math.abs(page - safePage) <= 1
          )
          .reduce<(number | "ellipsis")[]>((acc, page, idx, arr) => {
            if (idx > 0 && page - arr[idx - 1] > 1) {
              acc.push("ellipsis")
            }
            acc.push(page)
            return acc
          }, [])
          .map((item, idx) =>
            item === "ellipsis" ? (
              <span key={`el-${idx}`} className="px-1 text-xs text-neutral-400">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                aria-current={item === safePage ? "page" : undefined}
                onClick={() => onPageChange(item)}
                className={cn(
                  "flex size-9 items-center justify-center rounded-full text-[13px] tabular-nums transition-all active:scale-95",
                  item === safePage
                    ? "bg-[#9AE600] font-bold text-neutral-950 shadow-xs"
                    : "border border-neutral-200/80 bg-white font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-foreground"
                )}
              >
                {item}
              </button>
            )
          )}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          aria-label={t("Halaman berikutnya", "Next page")}
          className="inline-flex h-9 items-center gap-1 rounded-full border border-neutral-200/80 bg-white px-3 text-[12.5px] font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 dark:border-border dark:bg-card dark:text-foreground"
        >
          <span className="hidden sm:inline">{t("Berikutnya", "Next")}</span>
          <ChevronRightIcon className="size-4" />
        </button>
      </div>
    </div>
  )
}

function formatRupiah(value: number) {
  return `Rp ${value.toLocaleString("id-ID")}`
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "ST"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

function roleLabel(
  role: string,
  t: (idText: string, enText: string) => string
) {
  return role === "Owner" ? "Owner" : t("Karyawan", "Staff")
}

export function PosStaffPerformanceView({
  users,
  storeId = "default",
  onBack,
}: {
  users: PosUser[]
  storeId?: string
  onBack?: () => void
}) {
  const { t, locale } = useI18n()
  const [activeTab, setActiveTab] = React.useState<PerformanceTab>("kinerja")
  const [period, setPeriod] = React.useState<PeriodFilter>("7d")
  const [staffSearchQuery, setStaffSearchQuery] = React.useState("")
  const [staffPage, setStaffPage] = React.useState(1)
  const [staffPageSize, setStaffPageSize] = React.useState(50)

  const [searchQuery, setSearchQuery] = React.useState("")
  const [staffFilter, setStaffFilter] = React.useState<string>("all")
  const [categoryFilter, setCategoryFilter] =
    React.useState<ActivityCategory>("all")
  const [activityDateFilter, setActivityDateFilter] =
    React.useState<ActivityDateFilter>("all")
  const [activityCustomDate, setActivityCustomDate] = React.useState("")
  const [activityPage, setActivityPage] = React.useState(1)
  const [activityPageSize, setActivityPageSize] = React.useState(50)
  const activityDateInputRef = React.useRef<HTMLInputElement>(null)

  const [transactions, setTransactions] = React.useState<Transaction[]>([])
  const [stockHistory, setStockHistory] = React.useState<StockHistory[]>([])
  const [products, setProducts] = React.useState<Product[]>([])
  const [selectedActivity, setSelectedActivity] =
    React.useState<StaffActivityItem | null>(null)
  const [selectedTxItems, setSelectedTxItems] = React.useState<
    TransactionItem[]
  >([])
  const [loadingTxItems, setLoadingTxItems] = React.useState(false)
  const [previewProofUrl, setPreviewProofUrl] = React.useState<string | null>(
    null
  )

  const productMaps = React.useMemo(() => {
    const byId = new Map<string, Product>()
    const byName = new Map<string, Product>()
    for (const p of products) {
      byId.set(p.id, p)
      byName.set(p.name.trim().toLowerCase(), p)
    }
    return { byId, byName }
  }, [products])

  const getProductImage = React.useCallback(
    (productId?: string | null, productName?: string | null) => {
      if (productId) {
        const hit = productMaps.byId.get(productId)
        if (hit?.image_url) return hit.image_url
      }
      if (productName) {
        const hit = productMaps.byName.get(productName.trim().toLowerCase())
        if (hit?.image_url) return hit.image_url
      }
      return null
    },
    [productMaps]
  )

  React.useEffect(() => {
    const txId = selectedActivity?.rawTransaction?.id
    if (!txId) {
      setSelectedTxItems([])
      setLoadingTxItems(false)
      return
    }
    let cancelled = false
    setLoadingTxItems(true)
    void localDb
      .listTransactionItems(txId)
      .then((items) => {
        if (cancelled) return
        setSelectedTxItems(items)
      })
      .catch(() => {
        if (cancelled) return
        setSelectedTxItems([])
      })
      .finally(() => {
        if (cancelled) return
        setLoadingTxItems(false)
      })
    return () => {
      cancelled = true
    }
  }, [selectedActivity?.rawTransaction?.id])

  React.useEffect(() => {
    let cancelled = false
    void Promise.all([
      localDb.listTransactions(storeId),
      localDb.listStockHistory(storeId),
      localDb.listProducts(storeId).catch(() => [] as Product[]),
    ]).then(([txs, stocks, prods]) => {
      if (cancelled) return
      setTransactions(txs)
      setStockHistory(stocks)
      setProducts(prods)
    })
    return () => {
      cancelled = true
    }
  }, [storeId])

  const filteredTransactions = React.useMemo(() => {
    const now = new Date()
    const startOfDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    ).getTime()
    return transactions.filter((tx) => {
      const ts = tx.created_at ? new Date(tx.created_at).getTime() : 0
      if (!ts) return false
      if (period === "today") return ts >= startOfDay
      if (period === "7d") return ts >= startOfDay - 6 * 86400000
      return ts >= startOfDay - 29 * 86400000
    })
  }, [transactions, period])

  const performanceRows = React.useMemo(() => {
    return users
      .map((u) => {
        const matchId = u.userId ?? u.id
        const userTxs = filteredTransactions.filter(
          (tx) => tx.cashier_id === matchId || tx.cashier_id === u.id
        )
        const successTxs = userTxs.filter((tx) => tx.status === "Berhasil")
        const voidCount = userTxs.filter(
          (tx) => tx.status === "Dibatalkan"
        ).length
        const revenue = successTxs.reduce(
          (s, tx) => s + Number(tx.total_amount || 0),
          0
        )
        return {
          id: u.id,
          name: u.name,
          username: u.username,
          role: roleLabel(u.role, t),
          active: u.active,
          txCount: successTxs.length,
          revenue,
          voidCount,
          lastActive: u.lastLogin || "-",
        }
      })
      .sort((a, b) => b.revenue - a.revenue)
      .map((row, idx) => ({ ...row, rank: idx + 1 }))
  }, [users, filteredTransactions, t])

  const filteredPerformanceRows = React.useMemo(() => {
    const q = staffSearchQuery.trim().toLowerCase()
    if (!q) return performanceRows
    return performanceRows.filter(
      (row) =>
        row.name.toLowerCase().includes(q) ||
        row.username.toLowerCase().includes(q) ||
        row.role.toLowerCase().includes(q)
    )
  }, [performanceRows, staffSearchQuery])

  const staffTotalPages = Math.max(
    1,
    Math.ceil(filteredPerformanceRows.length / staffPageSize)
  )
  const safeStaffPage = Math.min(staffPage, staffTotalPages)
  const paginatedPerformanceRows = React.useMemo(() => {
    const start = (safeStaffPage - 1) * staffPageSize
    return filteredPerformanceRows.slice(start, start + staffPageSize)
  }, [filteredPerformanceRows, safeStaffPage, staffPageSize])

  const totals = React.useMemo(() => {
    const successTxs = filteredTransactions.filter(
      (tx) => tx.status === "Berhasil"
    )
    const totalRevenue = successTxs.reduce(
      (s, tx) => s + Number(tx.total_amount || 0),
      0
    )
    const totalTx = successTxs.length
    const avgTx = totalTx > 0 ? Math.round(totalRevenue / totalTx) : 0
    return { totalRevenue, totalTx, avgTx }
  }, [filteredTransactions])

  const maxRevenue = Math.max(1, ...performanceRows.map((r) => r.revenue))

  const allActivities = React.useMemo<StaffActivityItem[]>(() => {
    const todayKey = toLocalDateKey(new Date())
    const yesterdayKey = toLocalDateKey(new Date(Date.now() - 86400000))
    const userById = new Map<string, PosUser>()
    for (const u of users) {
      if (u.userId) userById.set(u.userId, u)
      userById.set(u.id, u)
    }

    const formatDateLabel = (iso: string | null) => {
      if (!iso) return t("Hari Ini", "Today")
      const key = toLocalDateKey(iso)
      if (key === todayKey) return t("Hari Ini", "Today")
      if (key === yesterdayKey) return t("Kemarin", "Yesterday")
      return new Date(iso).toLocaleDateString(locale, {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    }

    const formatTime = (iso: string | null) =>
      iso
        ? new Date(iso).toLocaleTimeString(locale, {
            hour: "2-digit",
            minute: "2-digit",
          })
        : "--:--"

    const raw: { item: StaffActivityItem; sortKey: string }[] = [
      ...transactions.map((tx) => {
        const staff = tx.cashier_id ? userById.get(tx.cashier_id) : undefined
        const isVoid = tx.status === "Dibatalkan"
        const code = tx.local_id ?? tx.id.slice(0, 8)
        return {
          sortKey: tx.created_at ?? "",
          item: {
            id: `tx-${tx.id}`,
            dateKey: tx.created_at ? toLocalDateKey(tx.created_at) : todayKey,
            dateLabel: formatDateLabel(tx.created_at),
            time: formatTime(tx.created_at),
            createdAt: tx.created_at,
            staffName: staff?.name ?? t("Kasir", "Cashier"),
            staffRole: staff ? roleLabel(staff.role, t) : t("Karyawan", "Staff"),
            category: (isVoid ? "void" : "transaksi") as Exclude<
              ActivityCategory,
              "all"
            >,
            title: isVoid
              ? t(`Void transaksi ${code}`, `Void transaction ${code}`)
              : t(`Transaksi ${code} selesai`, `Transaction ${code} completed`),
            detail: `${paymentMethodLabel(tx.payment_method, t)} • ${formatRupiah(Number(tx.total_amount || 0))}`,
            rawTransaction: tx,
          },
        }
      }),
      ...stockHistory.map((st) => {
        const staff = st.cashier_id ? userById.get(st.cashier_id) : undefined
        return {
          sortKey: st.created_at ?? "",
          item: {
            id: `st-${st.id}`,
            dateKey: st.created_at ? toLocalDateKey(st.created_at) : todayKey,
            dateLabel: formatDateLabel(st.created_at),
            time: formatTime(st.created_at),
            createdAt: st.created_at,
            staffName: staff?.name ?? t("Kasir", "Cashier"),
            staffRole: staff ? roleLabel(staff.role, t) : t("Karyawan", "Staff"),
            category: "stok" as Exclude<ActivityCategory, "all">,
            title: t(
              `Mutasi stok ${st.product_name}`,
              `Stock change ${st.product_name}`
            ),
            detail: `${st.old_stock} → ${st.new_stock} (${st.quantity_change >= 0 ? "+" : ""}${st.quantity_change})`,
            rawStock: st,
          },
        }
      }),
    ]

    return raw
      .sort((a, b) => b.sortKey.localeCompare(a.sortKey))
      .map((entry) => entry.item)
  }, [users, transactions, stockHistory, locale, t])

  const staffOptions = React.useMemo(
    () => Array.from(new Set(allActivities.map((a) => a.staffName))),
    [allActivities]
  )

  const filteredActivities = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const todayKey = toLocalDateKey(new Date())
    const yesterdayKey = toLocalDateKey(new Date(Date.now() - 86400000))
    return allActivities.filter((item) => {
      if (staffFilter !== "all" && item.staffName !== staffFilter) return false
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false
      }
      if (activityDateFilter === "today" && item.dateKey !== todayKey) {
        return false
      }
      if (
        activityDateFilter === "yesterday" &&
        item.dateKey !== yesterdayKey
      ) {
        return false
      }
      if (
        activityDateFilter === "custom" &&
        activityCustomDate &&
        item.dateKey !== activityCustomDate
      ) {
        return false
      }
      if (!q) return true
      return (
        item.staffName.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.detail.toLowerCase().includes(q)
      )
    })
  }, [
    allActivities,
    searchQuery,
    staffFilter,
    categoryFilter,
    activityDateFilter,
    activityCustomDate,
  ])

  const activityTotalPages = Math.max(
    1,
    Math.ceil(filteredActivities.length / activityPageSize)
  )
  const safeActivityPage = Math.min(activityPage, activityTotalPages)
  const paginatedActivities = React.useMemo(() => {
    const start = (safeActivityPage - 1) * activityPageSize
    return filteredActivities.slice(start, start + activityPageSize)
  }, [filteredActivities, safeActivityPage, activityPageSize])

  const groupedActivities = React.useMemo(() => {
    const groups: { dateLabel: string; items: StaffActivityItem[] }[] = []
    for (const item of paginatedActivities) {
      const last = groups[groups.length - 1]
      if (last && last.dateLabel === item.dateLabel) {
        last.items.push(item)
      } else {
        groups.push({ dateLabel: item.dateLabel, items: [item] })
      }
    }
    return groups
  }, [paginatedActivities])

  const handleOpenStaffHistory = (staffName: string) => {
    setStaffFilter(staffOptions.includes(staffName) ? staffName : "all")
    setCategoryFilter("all")
    setSearchQuery("")
    setActivityDateFilter("all")
    setActivityCustomDate("")
    setActivityPage(1)
    setActiveTab("aktivitas")
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pb-8 lg:px-6">
      <PageAppBar
        title={t("Kinerja & Aktivitas", "Performance & Activity")}
        centerTitle
        backIcon="arrow"
        onBack={onBack}
        backAriaLabel={t("Kembali", "Back")}
      />

      {/* Segmented Tabs */}
      <div
        role="tablist"
        aria-label={t(
          "Tab kinerja dan aktivitas staf",
          "Staff performance and activity tabs"
        )}
        className="grid grid-cols-2 gap-1 rounded-[14px] bg-[#EEF1F4] p-1 dark:bg-muted"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "kinerja"}
          onClick={() => setActiveTab("kinerja")}
          className={cn(
            "flex h-10 items-center justify-center gap-2 rounded-[11px] text-[13px] transition-all active:scale-[0.98]",
            activeTab === "kinerja"
              ? "bg-white font-bold text-neutral-950 shadow-sm dark:bg-card dark:text-foreground"
              : "font-medium text-neutral-500 hover:text-neutral-900 dark:text-muted-foreground"
          )}
        >
          <BarChart3Icon
            className={cn(
              "size-4",
              activeTab === "kinerja" ? "text-[#6FA800]" : "text-neutral-400"
            )}
          />
          <span>{t("Kinerja Staf", "Staff Performance")}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "aktivitas"}
          onClick={() => setActiveTab("aktivitas")}
          className={cn(
            "flex h-10 items-center justify-center gap-2 rounded-[11px] text-[13px] transition-all active:scale-[0.98]",
            activeTab === "aktivitas"
              ? "bg-white font-bold text-neutral-950 shadow-sm dark:bg-card dark:text-foreground"
              : "font-medium text-neutral-500 hover:text-neutral-900 dark:text-muted-foreground"
          )}
        >
          <ActivityIcon
            className={cn(
              "size-4",
              activeTab === "aktivitas" ? "text-[#6FA800]" : "text-neutral-400"
            )}
          />
          <span>{t("Riwayat Aktivitas", "Activity Log")}</span>
        </button>
      </div>

      {activeTab === "kinerja" ? (
        <>
          {/* Filter Periode */}
          <div className="flex items-center gap-2">
            {[
              { id: "today", label: t("Hari Ini", "Today") },
              { id: "7d", label: t("7 Hari", "7 Days") },
              { id: "30d", label: t("30 Hari", "30 Days") },
            ].map((item) => {
              const isActive = period === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setPeriod(item.id as PeriodFilter)
                    setStaffPage(1)
                  }}
                  className={cn(
                    "h-9 rounded-full px-4 text-[12.5px] font-semibold transition-all active:scale-95",
                    isActive
                      ? "bg-neutral-950 text-white dark:bg-foreground dark:text-background"
                      : "border border-neutral-200/80 bg-white text-neutral-600 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-muted-foreground"
                  )}
                >
                  {item.label}
                </button>
              )
            })}
          </div>

          {/* Ringkasan KPI */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-[16px] border border-neutral-100 bg-white px-3 py-2.5 dark:border-border dark:bg-card">
              <p className="text-[10.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                {t("Total Omzet", "Total Revenue")}
              </p>
              <p className="mt-1 truncate text-[14px] font-extrabold text-neutral-950 tabular-nums sm:text-[15.5px] dark:text-foreground">
                {formatRupiah(totals.totalRevenue)}
              </p>
            </div>
            <div className="rounded-[16px] border border-neutral-100 bg-white px-3 py-2.5 dark:border-border dark:bg-card">
              <p className="text-[10.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                {t("Transaksi", "Transactions")}
              </p>
              <p className="mt-1 text-[14px] font-extrabold text-neutral-950 tabular-nums sm:text-[15.5px] dark:text-foreground">
                {totals.totalTx}
              </p>
            </div>
            <div className="rounded-[16px] border border-neutral-100 bg-white px-3 py-2.5 dark:border-border dark:bg-card">
              <p className="text-[10.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                {t("Rata-rata", "Average")}
              </p>
              <p className="mt-1 truncate text-[14px] font-extrabold text-neutral-950 tabular-nums sm:text-[15.5px] dark:text-foreground">
                {formatRupiah(totals.avgTx)}
              </p>
            </div>
          </div>

          {/* Search Bar Staf */}
          <div className="relative w-full">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-neutral-400" />
            <Input
              value={staffSearchQuery}
              onChange={(e) => {
                setStaffSearchQuery(e.target.value)
                setStaffPage(1)
              }}
              placeholder={t(
                "Cari nama, username, atau peran staf...",
                "Search staff name, username, or role..."
              )}
              className="h-11 rounded-[14px] border-neutral-200/80 bg-white pr-9 pl-10 text-sm dark:border-border dark:bg-card"
            />
            {staffSearchQuery && (
              <button
                type="button"
                onClick={() => {
                  setStaffSearchQuery("")
                  setStaffPage(1)
                }}
                aria-label={t("Hapus pencarian staf", "Clear staff search")}
                className="absolute top-1/2 right-2.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 active:scale-95 dark:hover:bg-muted dark:hover:text-foreground"
              >
                <XIcon className="size-3.5 stroke-[2.2]" />
              </button>
            )}
          </div>

          {/* Count + Page Size Row */}
          <div className="flex items-center justify-between pt-0.5 text-[12.5px] font-medium text-neutral-500 dark:text-muted-foreground">
            <span className="tabular-nums">
              {filteredPerformanceRows.length === 0
                ? t("0 staf", "0 staff")
                : t(
                    `Menampilkan ${(safeStaffPage - 1) * staffPageSize + 1}–${Math.min(
                      safeStaffPage * staffPageSize,
                      filteredPerformanceRows.length
                    )} dari ${filteredPerformanceRows.length} staf`,
                    `Showing ${(safeStaffPage - 1) * staffPageSize + 1}–${Math.min(
                      safeStaffPage * staffPageSize,
                      filteredPerformanceRows.length
                    )} of ${filteredPerformanceRows.length} staff`
                  )}
            </span>
            <PaginationBar
              pageSize={staffPageSize}
              itemLabel={t("staf", "staff")}
              onPageSizeChange={(size) => {
                setStaffPageSize(size)
                setStaffPage(1)
              }}
            />
          </div>

          {/* Daftar Kinerja per Staf */}
          {paginatedPerformanceRows.length === 0 ? (
            <div className="rounded-[18px] border border-dashed border-neutral-200 bg-white py-10 text-center text-sm text-muted-foreground dark:border-border dark:bg-card">
              {t("Tidak ada staf yang cocok.", "No matching staff found.")}
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {paginatedPerformanceRows.map((row) => {
                const pct = Math.max(
                  8,
                  Math.round((row.revenue / maxRevenue) * 100)
                )
                return (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => handleOpenStaffHistory(row.name)}
                    className="flex w-full flex-col gap-3 rounded-[18px] border border-neutral-100 bg-white p-4 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#B5E354]/80 hover:shadow-[0_6px_20px_rgba(163,230,13,0.12)] dark:border-border dark:bg-card dark:hover:border-lime-500/40"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[13px] font-bold text-neutral-700 dark:bg-muted dark:text-foreground">
                          {getInitials(row.name)}
                          <span className="absolute -top-1 -right-1 flex size-4.5 items-center justify-center rounded-full bg-neutral-900 text-[9.5px] font-bold text-white tabular-nums dark:bg-foreground dark:text-background">
                            {row.rank}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-[14.5px] font-bold text-neutral-950 dark:text-foreground">
                            {row.name}
                          </p>
                          <p className="truncate text-[11.5px] text-neutral-500 dark:text-muted-foreground">
                            {row.role} &bull; {row.txCount}{" "}
                            {t("transaksi", "transactions")}
                            {row.voidCount > 0 ? ` • ${row.voidCount} void` : ""}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="text-[14px] font-extrabold text-neutral-950 tabular-nums dark:text-foreground">
                          {formatRupiah(row.revenue)}
                        </span>
                        <ChevronRightIcon className="size-4 text-neutral-400" />
                      </div>
                    </div>

                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-muted">
                      <div
                        className="h-full rounded-full bg-[#A3E60D] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          <PaginationFooter
            safePage={safeStaffPage}
            totalPages={staffTotalPages}
            onPageChange={setStaffPage}
          />
        </>
      ) : (
        <>
          {/* Search Bar */}
          <div className="relative w-full">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-neutral-400" />
            <Input
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setActivityPage(1)
              }}
              placeholder={t(
                "Cari aktivitas atau nama staf...",
                "Search activity or staff name..."
              )}
              className="h-11 rounded-[14px] border-neutral-200/80 bg-white pr-9 pl-10 text-sm dark:border-border dark:bg-card"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("")
                  setActivityPage(1)
                }}
                aria-label={t("Hapus pencarian", "Clear search")}
                className="absolute top-1/2 right-2.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 active:scale-95 dark:hover:bg-muted dark:hover:text-foreground"
              >
                <XIcon className="size-3.5 stroke-[2.2]" />
              </button>
            )}
          </div>

          {/* Filter Tanggal */}
          <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0">
            {[
              { id: "all", label: t("Semua", "All") },
              { id: "today", label: t("Hari Ini", "Today") },
              { id: "yesterday", label: t("Kemarin", "Yesterday") },
            ].map((chip) => {
              const isActive = activityDateFilter === chip.id
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => {
                    setActivityDateFilter(chip.id as ActivityDateFilter)
                    setActivityPage(1)
                  }}
                  className={cn(
                    "h-9 shrink-0 rounded-[12px] px-3.5 text-[12.5px] font-semibold whitespace-nowrap transition-all active:scale-95",
                    isActive
                      ? "bg-neutral-950 text-white dark:bg-foreground dark:text-background"
                      : "border border-neutral-200/80 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-muted-foreground"
                  )}
                >
                  {chip.label}
                </button>
              )
            })}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  const input = activityDateInputRef.current
                  if (!input) return
                  if (typeof input.showPicker === "function") {
                    try {
                      input.showPicker()
                      return
                    } catch {
                      // Fallback jika browser/webview menolak showPicker
                    }
                  }
                  input.focus()
                  input.click()
                }}
                className={cn(
                  "flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-[12px] border px-3.5 text-[12.5px] font-semibold whitespace-nowrap transition-colors active:scale-95",
                  activityDateFilter === "custom"
                    ? "border-neutral-950 bg-neutral-950 text-white dark:border-foreground dark:bg-foreground dark:text-background"
                    : "border-neutral-200/80 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-muted-foreground"
                )}
              >
                <CalendarIcon className="size-3.5" />
                <span>
                  {activityCustomDate
                    ? activityCustomDate
                    : t("Pilih Tanggal", "Pick Date")}
                </span>
              </button>
              <input
                ref={activityDateInputRef}
                type="date"
                aria-label={t("Pilih tanggal aktivitas", "Pick activity date")}
                value={activityCustomDate}
                onChange={(e) => {
                  setActivityCustomDate(e.target.value)
                  setActivityDateFilter(e.target.value ? "custom" : "all")
                  setActivityPage(1)
                }}
                className="pointer-events-none absolute top-full left-0 h-0 w-0 opacity-0"
                tabIndex={-1}
              />
            </div>
          </div>

          {/* Filter Staf + Kategori */}
          <div className="flex flex-col gap-2">
            <Select
              value={staffFilter}
              onValueChange={(val) => {
                if (val) {
                  setStaffFilter(val)
                  setActivityPage(1)
                }
              }}
            >
              <SelectTrigger className="h-10 w-full rounded-[12px] border-neutral-200/80 bg-white text-[13px] font-semibold data-[size=default]:h-10 dark:border-border dark:bg-card">
                <SelectValue>
                  {staffFilter === "all"
                    ? t("Semua Staf", "All Staff")
                    : staffFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {t("Semua Staf", "All Staff")}
                </SelectItem>
                {staffOptions.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0">
              {[
                { id: "all", label: t("Semua", "All") },
                { id: "transaksi", label: t("Transaksi", "Transactions") },
                { id: "stok", label: t("Stok", "Stock") },
                { id: "void", label: "Void / Refund" },
                { id: "sistem", label: t("Login / Kas", "Login / Cash") },
              ].map((chip) => {
                const isActive = categoryFilter === chip.id
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => {
                      setCategoryFilter(chip.id as ActivityCategory)
                      setActivityPage(1)
                    }}
                    className={cn(
                      "h-8.5 shrink-0 rounded-full px-3.5 text-[12px] font-semibold whitespace-nowrap transition-all active:scale-95",
                      isActive
                        ? "bg-neutral-950 text-white dark:bg-foreground dark:text-background"
                        : "border border-neutral-200/80 bg-white text-neutral-600 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-muted-foreground"
                    )}
                  >
                    {chip.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Count + Page Size Row */}
          <div className="flex items-center justify-between pt-0.5 text-[12.5px] font-medium text-neutral-500 dark:text-muted-foreground">
            <span className="tabular-nums">
              {filteredActivities.length === 0
                ? t("0 aktivitas", "0 activities")
                : t(
                    `Menampilkan ${(safeActivityPage - 1) * activityPageSize + 1}–${Math.min(
                      safeActivityPage * activityPageSize,
                      filteredActivities.length
                    )} dari ${filteredActivities.length} aktivitas`,
                    `Showing ${(safeActivityPage - 1) * activityPageSize + 1}–${Math.min(
                      safeActivityPage * activityPageSize,
                      filteredActivities.length
                    )} of ${filteredActivities.length} activities`
                  )}
            </span>
            <PaginationBar
              pageSize={activityPageSize}
              itemLabel={t("aktivitas", "activities")}
              onPageSizeChange={(size) => {
                setActivityPageSize(size)
                setActivityPage(1)
              }}
            />
          </div>

          {/* Daftar Riwayat Aktivitas */}
          {groupedActivities.length === 0 ? (
            <div className="rounded-[18px] border border-dashed border-neutral-200 bg-white py-10 text-center text-sm text-muted-foreground dark:border-border dark:bg-card">
              {t(
                "Tidak ada aktivitas yang cocok.",
                "No matching activities found."
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {groupedActivities.map((group) => (
                <div key={group.dateLabel} className="space-y-2">
                  <div className="flex items-center gap-2 px-0.5">
                    <span className="text-[11.5px] font-bold tracking-[0.12em] text-neutral-500 uppercase dark:text-muted-foreground">
                      {group.dateLabel}
                    </span>
                    <span className="text-[11px] font-semibold text-neutral-400 tabular-nums">
                      ({group.items.length})
                    </span>
                  </div>

                  <div className="flex flex-col gap-2">
                    {group.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedActivity(item)}
                        className="flex w-full items-center gap-3 rounded-[16px] border border-neutral-100 bg-white px-3.5 py-3 text-left transition-all duration-150 hover:border-[#B5E354]/80 hover:bg-neutral-50/60 active:scale-[0.99] dark:border-border dark:bg-card dark:hover:border-lime-500/40"
                      >
                        <div
                          className={cn(
                            "flex size-9 shrink-0 items-center justify-center rounded-[11px]",
                            item.category === "transaksi"
                              ? "bg-[#F2FBE0] text-[#6FA800] dark:bg-lime-500/15 dark:text-lime-400"
                              : item.category === "stok"
                                ? "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400"
                                : item.category === "void"
                                  ? "bg-red-50 text-red-500 dark:bg-red-500/15 dark:text-red-400"
                                  : "bg-neutral-100 text-neutral-600 dark:bg-muted dark:text-muted-foreground"
                          )}
                        >
                          {item.category === "transaksi" ? (
                            <ShoppingBagIcon className="size-4 stroke-[2]" />
                          ) : item.category === "stok" ? (
                            <BoxesIcon className="size-4 stroke-[2]" />
                          ) : item.category === "void" ? (
                            <RotateCcwIcon className="size-4 stroke-[2]" />
                          ) : (
                            <LogInIcon className="size-4 stroke-[2]" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="truncate text-[13.5px] font-bold text-neutral-950 dark:text-foreground">
                              {item.title}
                            </p>
                            <span className="shrink-0 text-[11px] font-medium text-neutral-400 tabular-nums">
                              {item.time}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[12px] text-neutral-500 dark:text-muted-foreground">
                            <span className="font-semibold text-neutral-700 dark:text-foreground/80">
                              {item.staffName}
                            </span>{" "}
                            &bull; {item.detail}
                          </p>
                        </div>

                        <ChevronRightIcon className="size-4 shrink-0 text-neutral-300 dark:text-muted-foreground/60" />
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <PaginationFooter
                safePage={safeActivityPage}
                totalPages={activityTotalPages}
                onPageChange={setActivityPage}
              />
            </div>
          )}
        </>
      )}

      {/* Drawer Detail Aktivitas */}
      <Drawer
        showSwipeHandle
        open={selectedActivity !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedActivity(null)
        }}
      >
        <DrawerContent className="sm:mx-auto sm:max-w-md sm:border-x">
          {selectedActivity && (
            <>
              <DrawerHeader className="text-left">
                <div className="flex items-start gap-3">
                  <div
                    className={cn(
                      "flex size-10 shrink-0 items-center justify-center rounded-[12px]",
                      selectedActivity.category === "transaksi"
                        ? "bg-[#F2FBE0] text-[#6FA800] dark:bg-lime-500/15 dark:text-lime-400"
                        : selectedActivity.category === "stok"
                          ? "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400"
                          : selectedActivity.category === "void"
                            ? "bg-red-50 text-red-500 dark:bg-red-500/15 dark:text-red-400"
                            : "bg-neutral-100 text-neutral-600 dark:bg-muted dark:text-muted-foreground"
                    )}
                  >
                    {selectedActivity.category === "transaksi" ? (
                      <ShoppingBagIcon className="size-5 stroke-[2]" />
                    ) : selectedActivity.category === "stok" ? (
                      <BoxesIcon className="size-5 stroke-[2]" />
                    ) : selectedActivity.category === "void" ? (
                      <RotateCcwIcon className="size-5 stroke-[2]" />
                    ) : (
                      <LogInIcon className="size-5 stroke-[2]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <DrawerTitle className="text-[15.5px] font-bold text-neutral-950 dark:text-foreground">
                      {selectedActivity.title}
                    </DrawerTitle>
                    <DrawerDescription className="mt-0.5 text-[12.5px]">
                      {categoryLabel(selectedActivity.category, t)} &bull;{" "}
                      {formatFullDateTime(selectedActivity.createdAt, locale)}
                    </DrawerDescription>
                  </div>
                </div>
              </DrawerHeader>

              <div className="no-scrollbar max-h-[60vh] space-y-4 overflow-y-auto px-4 pb-2">
                {/* Info Umum */}
                <div className="rounded-[16px] border border-neutral-100 bg-neutral-50/70 p-3.5 text-[13px] dark:border-border dark:bg-muted/40">
                  <div className="flex items-center justify-between py-1">
                    <span className="flex items-center gap-2 text-neutral-500 dark:text-muted-foreground">
                      <UserIcon className="size-3.5 text-neutral-400" />
                      {t("Staf", "Staff")}
                    </span>
                    <span className="font-semibold text-neutral-900 dark:text-foreground">
                      {selectedActivity.staffName}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="flex items-center gap-2 text-neutral-500 dark:text-muted-foreground">
                      <ShieldCheckIcon className="size-3.5 text-neutral-400" />
                      {t("Peran", "Role")}
                    </span>
                    <span className="font-medium text-neutral-800 dark:text-foreground">
                      {selectedActivity.staffRole}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="flex items-center gap-2 text-neutral-500 dark:text-muted-foreground">
                      <ClockIcon className="size-3.5 text-neutral-400" />
                      {t("Waktu", "Time")}
                    </span>
                    <span className="font-medium text-neutral-800 tabular-nums dark:text-foreground">
                      {formatFullDateTime(selectedActivity.createdAt, locale)}
                    </span>
                  </div>
                </div>

                {/* Detail Transaksi / Void */}
                {selectedActivity.rawTransaction &&
                  (() => {
                    const tx = selectedActivity.rawTransaction
                    const isVoid = tx.status === "Dibatalkan"
                    const isPending = tx.status === "Pending"
                    return (
                      <>
                        <div className="space-y-1 rounded-[16px] border border-neutral-100 bg-white p-3.5 text-[13px] dark:border-border dark:bg-card">
                          <div className="flex items-center justify-between py-1">
                            <span className="flex items-center gap-2 text-neutral-500 dark:text-muted-foreground">
                              <HashIcon className="size-3.5 text-neutral-400" />
                              {t("Kode / Ref", "Code / Ref")}
                            </span>
                            <span className="font-mono text-[12px] font-semibold text-neutral-900 dark:text-foreground">
                              {tx.local_id ?? tx.id.slice(0, 8)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between py-1">
                            <span className="flex items-center gap-2 text-neutral-500 dark:text-muted-foreground">
                              {isVoid ? (
                                <XCircleIcon className="size-3.5 text-red-500" />
                              ) : isPending ? (
                                <ClockIcon className="size-3.5 text-amber-500" />
                              ) : (
                                <CheckCircle2Icon className="size-3.5 text-[#6FA800]" />
                              )}
                              Status
                            </span>
                            <span
                              className={cn(
                                "rounded-full px-2.5 py-0.5 text-[11.5px] font-bold",
                                isVoid
                                  ? "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400"
                                  : isPending
                                    ? "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400"
                                    : "bg-[#F2FBE0] text-[#5B8A00] dark:bg-lime-500/15 dark:text-lime-400"
                              )}
                            >
                              {txStatusLabel(tx.status, t)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between py-1">
                            <span className="flex items-center gap-2 text-neutral-500 dark:text-muted-foreground">
                              {tx.payment_method === "Tunai" ||
                              !tx.payment_method ? (
                                <BanknoteIcon className="size-3.5 text-neutral-400" />
                              ) : (
                                <CreditCardIcon className="size-3.5 text-neutral-400" />
                              )}
                              {t("Metode Bayar", "Payment Method")}
                            </span>
                            <span className="font-semibold text-neutral-900 dark:text-foreground">
                              {paymentMethodLabel(tx.payment_method, t)}
                            </span>
                          </div>
                          {Number(tx.discount_total || 0) > 0 && (
                            <div className="flex items-center justify-between py-1">
                              <span className="flex items-center gap-2 text-neutral-500 dark:text-muted-foreground">
                                <TagIcon className="size-3.5 text-red-400" />
                                {t("Diskon", "Discount")}
                              </span>
                              <span className="font-medium text-red-600 tabular-nums dark:text-red-400">
                                -{formatRupiah(Number(tx.discount_total || 0))}
                              </span>
                            </div>
                          )}
                          {Number(tx.tax_amount || 0) > 0 && (
                            <div className="flex items-center justify-between py-1">
                              <span className="flex items-center gap-2 text-neutral-500 dark:text-muted-foreground">
                                <ReceiptTextIcon className="size-3.5 text-neutral-400" />
                                {t("Pajak", "Tax")}
                              </span>
                              <span className="font-medium text-neutral-800 tabular-nums dark:text-foreground">
                                {formatRupiah(Number(tx.tax_amount || 0))}
                              </span>
                            </div>
                          )}
                          <div className="my-1 border-t border-neutral-100 dark:border-border" />
                          <div className="flex items-center justify-between py-1">
                            <span className="flex items-center gap-2 font-semibold text-neutral-900 dark:text-foreground">
                              <WalletIcon className="size-4 text-[#6FA800]" />
                              Total
                            </span>
                            <span className="text-[15px] font-extrabold text-neutral-950 tabular-nums dark:text-foreground">
                              {formatRupiah(Number(tx.total_amount || 0))}
                            </span>
                          </div>
                          {tx.cash_paid != null && (
                            <div className="flex items-center justify-between py-0.5 text-[12.5px]">
                              <span className="text-neutral-500 dark:text-muted-foreground">
                                {t("Dibayar", "Paid")}
                              </span>
                              <span className="text-neutral-700 tabular-nums dark:text-foreground/80">
                                {formatRupiah(Number(tx.cash_paid))}
                              </span>
                            </div>
                          )}
                          {tx.change_amount != null && (
                            <div className="flex items-center justify-between py-0.5 text-[12.5px]">
                              <span className="text-neutral-500 dark:text-muted-foreground">
                                {t("Kembalian", "Change")}
                              </span>
                              <span className="text-neutral-700 tabular-nums dark:text-foreground/80">
                                {formatRupiah(Number(tx.change_amount))}
                              </span>
                            </div>
                          )}
                          {tx.notes && (
                            <div className="pt-2">
                              <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                                <StickyNoteIcon className="size-3.5 text-neutral-400" />
                                {t("Catatan", "Notes")}
                              </p>
                              <p className="mt-0.5 rounded-[10px] bg-neutral-50 px-2.5 py-1.5 text-[12.5px] text-neutral-800 dark:bg-muted/50 dark:text-foreground">
                                {tx.notes}
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Bukti Pembayaran */}
                        {(tx.payment_method === "Transfer" ||
                          tx.payment_method === "QRIS" ||
                          Boolean(tx.transfer_proof_url)) && (
                          <div className="space-y-2">
                            <p className="flex items-center gap-1.5 px-0.5 text-[11.5px] font-bold tracking-[0.08em] text-neutral-500 uppercase dark:text-muted-foreground">
                              <ImageIcon className="size-3.5 text-neutral-400" />
                              {t("Bukti Pembayaran", "Payment Proof")}
                            </p>
                            {tx.transfer_proof_url ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewProofUrl(
                                    tx.transfer_proof_url ?? null
                                  )
                                }
                                className="group relative block w-full overflow-hidden rounded-[16px] border border-neutral-200/80 bg-neutral-50 transition-colors hover:border-[#B5E354] dark:border-border dark:bg-muted/40"
                              >
                                <img
                                  src={tx.transfer_proof_url}
                                  alt={t(
                                    `Bukti pembayaran ${tx.local_id ?? tx.id.slice(0, 8)}`,
                                    `Payment proof ${tx.local_id ?? tx.id.slice(0, 8)}`
                                  )}
                                  className="max-h-56 w-full object-contain"
                                  loading="lazy"
                                />
                                <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-full bg-neutral-950/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs transition-opacity group-hover:bg-neutral-950">
                                  <Maximize2Icon className="size-3" />
                                  {t("Perbesar", "Enlarge")}
                                </span>
                              </button>
                            ) : (
                              <div className="flex items-center gap-2.5 rounded-[14px] border border-dashed border-neutral-200 bg-neutral-50/50 px-3.5 py-3 text-[12.5px] text-muted-foreground dark:border-border dark:bg-muted/30">
                                <ImageIcon className="size-4 shrink-0 text-neutral-400" />
                                <span>
                                  {t(
                                    "Belum ada foto bukti pembayaran.",
                                    "No payment proof photo yet."
                                  )}
                                </span>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Daftar Item Transaksi */}
                        <div className="space-y-2">
                          <p className="flex items-center gap-1.5 px-0.5 text-[11.5px] font-bold tracking-[0.08em] text-neutral-500 uppercase dark:text-muted-foreground">
                            <PackageIcon className="size-3.5 text-neutral-400" />
                            {t("Item Transaksi", "Transaction Items")} (
                            {selectedTxItems.length})
                          </p>
                          {loadingTxItems ? (
                            <div className="rounded-[14px] border border-dashed border-neutral-200 py-5 text-center text-[12.5px] text-muted-foreground dark:border-border">
                              {t(
                                "Memuat item transaksi...",
                                "Loading transaction items..."
                              )}
                            </div>
                          ) : selectedTxItems.length === 0 ? (
                            <div className="rounded-[14px] border border-dashed border-neutral-200 py-5 text-center text-[12.5px] text-muted-foreground dark:border-border">
                              {t(
                                "Rincian item tidak tersedia.",
                                "Item details unavailable."
                              )}
                            </div>
                          ) : (
                            <div className="divide-y divide-neutral-100 rounded-[16px] border border-neutral-100 bg-white dark:divide-border dark:border-border dark:bg-card">
                              {selectedTxItems.map((it) => {
                                const imgUrl = getProductImage(
                                  it.product_id,
                                  it.product_name
                                )
                                return (
                                  <div
                                    key={it.id}
                                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                                  >
                                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                      <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-neutral-100 bg-neutral-50 dark:border-border dark:bg-muted">
                                        {imgUrl ? (
                                          <img
                                            src={imgUrl}
                                            alt={it.product_name}
                                            className="size-full object-cover"
                                            loading="lazy"
                                          />
                                        ) : (
                                          <PackageIcon className="size-4 text-neutral-400" />
                                        )}
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <p className="truncate text-[13px] font-semibold text-neutral-900 dark:text-foreground">
                                          {it.product_name}
                                        </p>
                                        <p className="text-[12px] text-neutral-500 tabular-nums dark:text-muted-foreground">
                                          {it.quantity} &times;{" "}
                                          {formatRupiah(
                                            Number(it.unit_price || 0)
                                          )}
                                        </p>
                                      </div>
                                    </div>
                                    <span className="shrink-0 text-[13px] font-bold text-neutral-900 tabular-nums dark:text-foreground">
                                      {formatRupiah(Number(it.subtotal || 0))}
                                    </span>
                                  </div>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      </>
                    )
                  })()}

                {/* Detail Mutasi Stok */}
                {selectedActivity.rawStock &&
                  (() => {
                    const st = selectedActivity.rawStock
                    const isPositive = st.quantity_change >= 0
                    const imgUrl = getProductImage(
                      st.product_id,
                      st.product_name
                    )
                    return (
                      <div className="space-y-1 rounded-[16px] border border-neutral-100 bg-white p-3.5 text-[13px] dark:border-border dark:bg-card">
                        <div className="flex items-center gap-3 pb-2">
                          <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-[12px] border border-neutral-100 bg-neutral-50 dark:border-border dark:bg-muted">
                            {imgUrl ? (
                              <img
                                src={imgUrl}
                                alt={st.product_name}
                                className="size-full object-cover"
                                loading="lazy"
                              />
                            ) : (
                              <PackageIcon className="size-5 text-neutral-400" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-medium text-neutral-500 dark:text-muted-foreground">
                              {t("Produk", "Product")}
                            </p>
                            <p className="truncate text-[13.5px] font-bold text-neutral-950 dark:text-foreground">
                              {st.product_name}
                            </p>
                          </div>
                        </div>
                        <div className="my-1 border-t border-neutral-100 dark:border-border" />
                        <div className="flex items-center justify-between py-1">
                          <span className="flex items-center gap-2 text-neutral-500 dark:text-muted-foreground">
                            <ArrowLeftRightIcon className="size-3.5 text-neutral-400" />
                            {t("Jenis Mutasi", "Change Type")}
                          </span>
                          <span className="font-semibold text-neutral-900 dark:text-foreground">
                            {stockChangeTypeLabel(st.change_type, t)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between py-1">
                          <span className="flex items-center gap-2 text-neutral-500 dark:text-muted-foreground">
                            <BoxesIcon className="size-3.5 text-neutral-400" />
                            {t("Stok Sebelum", "Previous Stock")}
                          </span>
                          <span className="font-medium text-neutral-800 tabular-nums dark:text-foreground">
                            {st.old_stock}
                          </span>
                        </div>
                        <div className="flex items-center justify-between py-1">
                          <span className="flex items-center gap-2 text-neutral-500 dark:text-muted-foreground">
                            {isPositive ? (
                              <TrendingUpIcon className="size-3.5 text-[#6FA800]" />
                            ) : (
                              <TrendingDownIcon className="size-3.5 text-red-500" />
                            )}
                            {t("Perubahan", "Change")}
                          </span>
                          <span
                            className={cn(
                              "font-bold tabular-nums",
                              isPositive
                                ? "text-[#5B8A00] dark:text-lime-400"
                                : "text-red-600 dark:text-red-400"
                            )}
                          >
                            {isPositive ? "+" : ""}
                            {st.quantity_change}
                          </span>
                        </div>
                        <div className="flex items-center justify-between py-1">
                          <span className="flex items-center gap-2 font-semibold text-neutral-900 dark:text-foreground">
                            <BoxesIcon className="size-3.5 text-blue-500" />
                            {t("Stok Sesudah", "New Stock")}
                          </span>
                          <span className="text-[15px] font-extrabold text-neutral-950 tabular-nums dark:text-foreground">
                            {st.new_stock}
                          </span>
                        </div>
                        {st.reference_id && (
                          <div className="flex items-center justify-between py-1">
                            <span className="flex items-center gap-2 text-neutral-500 dark:text-muted-foreground">
                              <HashIcon className="size-3.5 text-neutral-400" />
                              {t("Referensi", "Reference")}
                            </span>
                            <span className="font-mono text-[12px] font-medium text-neutral-700 dark:text-foreground/80">
                              {st.reference_id.slice(0, 8)}
                            </span>
                          </div>
                        )}
                      </div>
                    )
                  })()}
              </div>

              <DrawerFooter className="pt-2">
                <DrawerClose
                  render={
                    <button
                      type="button"
                      className="flex h-11 w-full items-center justify-center rounded-[14px] bg-neutral-950 text-[13.5px] font-bold text-white transition-colors hover:bg-neutral-800 active:scale-[0.98] dark:bg-foreground dark:text-background"
                    />
                  }
                >
                  {t("Tutup", "Close")}
                </DrawerClose>
              </DrawerFooter>
            </>
          )}
        </DrawerContent>
      </Drawer>

      {/* Lightbox Preview Bukti Pembayaran */}
      {previewProofUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t(
            "Preview bukti pembayaran",
            "Payment proof preview"
          )}
          onClick={() => setPreviewProofUrl(null)}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
        >
          <button
            type="button"
            onClick={() => setPreviewProofUrl(null)}
            aria-label={t("Tutup preview", "Close preview")}
            className="absolute top-4 right-4 flex size-10 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 active:scale-95"
          >
            <XIcon className="size-5" />
          </button>
          <img
            src={previewProofUrl}
            alt={t(
              "Bukti pembayaran ukuran penuh",
              "Full-size payment proof"
            )}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] max-w-full rounded-[14px] object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  )
}
