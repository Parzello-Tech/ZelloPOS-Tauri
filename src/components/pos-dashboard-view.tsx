"use client"

import * as React from "react"
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts"
import {
  fetchPosReportSummary,
  formatReportBucketLabel,
  usePendingTxSyncCount,
  type AnalyticsRangeKey,
  type PosReportSummary,
} from "@/lib/analytics-service"
import { type PosProduct, formatRupiah } from "@/lib/pos-catalog"
import { localDb } from "@/lib/local-db-store"
import { type PosMenuId } from "@/lib/pos-menu"
import { type Transaction } from "@/types/database"
import { cn } from "@/lib/utils"
import {
  BanknoteIcon,
  BoxesIcon,
  BoxIcon,
  CalculatorIcon,
  ChartNoAxesCombinedIcon,
  ChevronRightIcon,
  LayoutGridIcon,
  PrinterIcon,
  SettingsIcon,
  ShoppingCartIcon,
  TrendingUpIcon,
  WalletIcon,
} from "lucide-react"

type PeriodFilter = "hari_ini" | "minggu_ini" | "bulan_ini" | "semua"

const PERIOD_OPTIONS: { id: PeriodFilter; label: string }[] = [
  { id: "hari_ini", label: "Hari Ini" },
  { id: "minggu_ini", label: "Minggu Ini" },
  { id: "bulan_ini", label: "Bulan Ini" },
  { id: "semua", label: "Semua" },
]

const PERIOD_METRICS: Record<
  PeriodFilter,
  {
    omzetLabel: string
    omzetValue: string
    transaksiLabel: string
    transaksiValue: string
    chartSubtitle: string
    chartData: { day: string; omzet: number }[]
  }
> = {
  hari_ini: {
    omzetLabel: "Omzet Hari Ini",
    omzetValue: "Rp 0",
    transaksiLabel: "Transaksi Hari Ini",
    transaksiValue: "0",
    chartSubtitle: "Belum ada transaksi hari ini",
    chartData: [],
  },
  minggu_ini: {
    omzetLabel: "Omzet Minggu Ini",
    omzetValue: "Rp 0",
    transaksiLabel: "Transaksi Minggu Ini",
    transaksiValue: "0",
    chartSubtitle: "Belum ada transaksi minggu ini",
    chartData: [],
  },
  bulan_ini: {
    omzetLabel: "Omzet Bulan Ini",
    omzetValue: "Rp 0",
    transaksiLabel: "Transaksi Bulan Ini",
    transaksiValue: "0",
    chartSubtitle: "Belum ada transaksi bulan ini",
    chartData: [],
  },
  semua: {
    omzetLabel: "Omzet Keseluruhan",
    omzetValue: "Rp 0",
    transaksiLabel: "Transaksi Keseluruhan",
    transaksiValue: "0",
    chartSubtitle: "Belum ada transaksi",
    chartData: [],
  },
}

const QUICK_ACCESS_ITEMS: {
  id: string
  label: string
  target: PosMenuId
  icon: React.ComponentType<{ className?: string }>
  tileClassName: string
}[] = [
  {
    id: "transaksi",
    label: "Transaksi",
    target: "kasir",
    icon: BanknoteIcon,
    tileClassName:
      "bg-[#E6F7F0] text-[#0E9F72] dark:bg-emerald-500/15 dark:text-emerald-400",
  },
  {
    id: "produk",
    label: "Produk",
    target: "katalog",
    icon: BoxIcon,
    tileClassName:
      "bg-[#ECF3FF] text-[#3B82F6] dark:bg-blue-500/15 dark:text-blue-400",
  },
  {
    id: "kelola-stok",
    label: "Kelola Stok",
    target: "stok",
    icon: BoxesIcon,
    tileClassName:
      "bg-[#FFF4DF] text-[#D48A00] dark:bg-amber-500/15 dark:text-amber-400",
  },
  {
    id: "kategori",
    label: "Kategori",
    target: "katalog",
    icon: LayoutGridIcon,
    tileClassName:
      "bg-[#FDECF3] text-[#DB4D88] dark:bg-pink-500/15 dark:text-pink-400",
  },
  {
    id: "printer",
    label: "Printer",
    target: "perangkat",
    icon: PrinterIcon,
    tileClassName:
      "bg-[#E6F8FC] text-[#0891B2] dark:bg-cyan-500/15 dark:text-cyan-400",
  },
  {
    id: "laba-hpp",
    label: "Laba & HPP",
    target: "laporan",
    icon: CalculatorIcon,
    tileClassName:
      "bg-[#F2ECFD] text-[#8B5CF6] dark:bg-purple-500/15 dark:text-purple-400",
  },
  {
    id: "pengaturan",
    label: "Pengaturan",
    target: "menu",
    icon: SettingsIcon,
    tileClassName:
      "bg-[#F1F2F4] text-[#6B7280] dark:bg-neutral-500/20 dark:text-neutral-300",
  },
]

function RealtimeFooter() {
  return (
    <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-medium text-neutral-500 dark:text-muted-foreground">
      <ChartNoAxesCombinedIcon className="size-3.5 shrink-0 text-[#8DD100]" />
      <span>Real-time data</span>
    </div>
  )
}

export function PosDashboardView({
  products,
  storeId = "default",
  onNavigate,
  onOpenProducts,
  onOpenCategories,
}: {
  products: PosProduct[]
  storeId?: string
  onNavigate: (id: PosMenuId) => void
  onOpenProducts?: () => void
  onOpenCategories?: () => void
}) {
  const [period, setPeriod] = React.useState<PeriodFilter>("semua")
  const [transactions, setTransactions] = React.useState<Transaction[]>([])
  const [rpcSummary, setRpcSummary] = React.useState<PosReportSummary | null>(
    null
  )
  const pendingTxSyncCount = usePendingTxSyncCount(storeId)

  React.useEffect(() => {
    let cancelled = false
    void localDb.listTransactions(storeId).then((rows) => {
      if (!cancelled) {
        setTransactions(rows.filter((tx) => tx.status === "Berhasil"))
      }
    })
    return () => {
      cancelled = true
    }
  }, [storeId])

  React.useEffect(() => {
    let cancelled = false
    const range: AnalyticsRangeKey =
      period === "hari_ini"
        ? "today"
        : period === "minggu_ini"
          ? "7d"
          : period === "bulan_ini"
            ? "30d"
            : "all"
    setRpcSummary(null)
    void fetchPosReportSummary({
      storeId,
      range,
      topLimit: 1,
    }).then((res) => {
      if (!cancelled && res) setRpcSummary(res)
    })
    return () => {
      cancelled = true
    }
  }, [storeId, period])

  const activeProducts = React.useMemo(
    () => products.filter((product) => !product.archived),
    [products]
  )
  const lowStockCount = React.useMemo(
    () =>
      activeProducts.filter(
        (product) =>
          !product.isInfiniteStock && product.stock <= product.minStock
      ).length,
    [activeProducts]
  )

  const metrics = React.useMemo(() => {
    const base = PERIOD_METRICS[period]

    if (rpcSummary) {
      const chartData = rpcSummary.series.map((row) => ({
        day: formatReportBucketLabel(row.bucket, rpcSummary.bucket),
        omzet: row.net_total,
      }))
      return {
        omzetLabel: base.omzetLabel,
        omzetValue: formatRupiah(rpcSummary.total_revenue),
        transaksiLabel: base.transaksiLabel,
        transaksiValue: rpcSummary.total_transactions.toLocaleString("id-ID"),
        chartSubtitle:
          rpcSummary.total_transactions > 0
            ? `Tren omzet (${rpcSummary.total_transactions.toLocaleString("id-ID")} transaksi • Cloud RPC)${pendingTxSyncCount > 0 ? ` • ${pendingTxSyncCount} pending lokal` : ""}`
            : base.chartSubtitle,
        chartData,
      }
    }

    const now = new Date()
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    const filtered = transactions.filter((tx) => {
      if (period === "semua") return true
      const ts = tx.created_at ? new Date(tx.created_at).getTime() : 0
      if (!ts) return false
      if (period === "hari_ini") return ts >= startOfDay
      if (period === "minggu_ini") return ts >= startOfDay - 6 * 86400000
      return ts >= startOfDay - 29 * 86400000
    })

    // Urutkan kronologis (terlama -> terbaru) agar grafik berjalan dari kiri ke kanan
    const sortedAsc = [...filtered].sort((a, b) =>
      (a.created_at ?? "").localeCompare(b.created_at ?? "")
    )

    const totalOmzet = sortedAsc.reduce((sum, tx) => sum + Number(tx.total_amount || 0), 0)
    const buckets = new Map<string, number>()
    for (const tx of sortedAsc) {
      const d = tx.created_at ? new Date(tx.created_at) : now
      const label =
        period === "hari_ini"
          ? `${String(d.getHours()).padStart(2, "0")}:00`
          : d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" })
      buckets.set(label, (buckets.get(label) ?? 0) + Number(tx.total_amount || 0))
    }
    const chartData = Array.from(buckets.entries()).map(([day, omzet]) => ({
      day,
      omzet,
    }))

    return {
      omzetLabel: base.omzetLabel,
      omzetValue: formatRupiah(totalOmzet),
      transaksiLabel: base.transaksiLabel,
      transaksiValue: sortedAsc.length.toLocaleString("id-ID"),
      chartSubtitle:
        sortedAsc.length > 0
          ? `Tren omzet (${sortedAsc.length.toLocaleString("id-ID")} transaksi lokal)`
          : base.chartSubtitle,
      chartData,
    }
  }, [period, transactions, rpcSummary, pendingTxSyncCount])

  return (
    <div className="flex flex-col gap-6 px-4 lg:px-6">
      {/* Akses Cepat */}
      <section aria-labelledby="akses-cepat-heading" className="pt-1">
        <h2
          id="akses-cepat-heading"
          className="mb-4 text-[11px] font-bold tracking-[0.16em] text-neutral-800 uppercase dark:text-muted-foreground"
        >
          Akses Cepat
        </h2>
        <div className="grid grid-cols-4 gap-x-2 gap-y-5 sm:grid-cols-7 sm:gap-3">
          {QUICK_ACCESS_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === "kategori" && onOpenCategories) {
                    onOpenCategories()
                  } else if (item.id === "produk" && onOpenProducts) {
                    onOpenProducts()
                  } else {
                    onNavigate(item.target)
                  }
                }}
                className="group flex flex-col items-center gap-2 text-center outline-none transition-transform active:scale-95"
              >
                <div
                  className={cn(
                    "flex size-[58px] items-center justify-center rounded-[20px] transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-sm",
                    item.tileClassName
                  )}
                >
                  <Icon className="size-[25px] stroke-[1.9]" />
                </div>
                <span className="max-w-full truncate text-[12px] font-semibold leading-tight text-neutral-900 dark:text-foreground">
                  {item.label}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <div className="h-px w-full bg-neutral-100 dark:bg-border" />

      {/* Ringkasan Performa */}
      <section aria-labelledby="ringkasan-performa-heading" className="space-y-4">
        <div className="space-y-1">
          <p className="text-[11px] font-bold tracking-[0.16em] text-neutral-700 uppercase dark:text-muted-foreground">
            Dashboard
          </p>
          <h2
            id="ringkasan-performa-heading"
            className="text-[26px] font-extrabold leading-tight tracking-tight text-neutral-950 dark:text-foreground"
          >
            Ringkasan Performa
          </h2>
        </div>

        {/* Segmented Period Filter */}
        <div
          role="tablist"
          aria-label="Filter periode performa"
          className="grid grid-cols-4 gap-1 rounded-[18px] bg-[#F2F9E4] p-1.5 dark:bg-muted/70"
        >
          {PERIOD_OPTIONS.map((option) => {
            const isActive = period === option.id
            return (
              <button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setPeriod(option.id)}
                className={cn(
                  "h-10 rounded-[13px] px-1 text-[13px] transition-all duration-200 active:scale-[0.98]",
                  isActive
                    ? "bg-white font-bold text-neutral-950 shadow-[0_2px_10px_rgba(0,0,0,0.06)] dark:bg-card dark:text-foreground"
                    : "font-medium text-[#66705B] hover:text-neutral-900 dark:text-muted-foreground dark:hover:text-foreground"
                )}
              >
                <span className="truncate">{option.label}</span>
              </button>
            )
          })}
        </div>

        {/* 2x2 Metric Cards */}
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <div className="flex min-h-[144px] flex-col justify-between rounded-[22px] border border-neutral-100 bg-white p-4 shadow-[0_3px_14px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
            <div className="flex items-start justify-between gap-2">
              <span className="text-[12px] font-medium leading-snug text-neutral-700 dark:text-muted-foreground">
                {metrics.omzetLabel}
              </span>
              <WalletIcon className="size-[18px] shrink-0 text-[#8FD100]" />
            </div>
            <div className="mt-4">
              <p className="text-[20px] font-extrabold leading-none tracking-tight text-[#8FD100] tabular-nums sm:text-[23px]">
                {metrics.omzetValue}
              </p>
              <RealtimeFooter />
            </div>
          </div>

          <div className="flex min-h-[144px] flex-col justify-between rounded-[22px] border border-neutral-100 bg-white p-4 shadow-[0_3px_14px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
            <div className="flex items-start justify-between gap-2">
              <span className="text-[12px] font-medium leading-snug text-neutral-700 dark:text-muted-foreground">
                {metrics.transaksiLabel}
              </span>
              <ShoppingCartIcon className="size-[18px] shrink-0 text-neutral-500 dark:text-muted-foreground" />
            </div>
            <div className="mt-4">
              <p className="text-[24px] font-extrabold leading-none tracking-tight text-neutral-950 tabular-nums dark:text-foreground">
                {metrics.transaksiValue}
              </p>
              <RealtimeFooter />
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate("stok")}
            className="flex min-h-[144px] flex-col justify-between rounded-[22px] border border-neutral-100 bg-white p-4 text-left shadow-[0_3px_14px_rgba(0,0,0,0.025)] transition-colors hover:border-orange-200/70 active:scale-[0.99] dark:border-border dark:bg-card"
          >
            <div className="flex w-full items-start justify-between gap-2">
              <span className="text-[12px] font-medium leading-snug text-neutral-700 dark:text-muted-foreground">
                Stok Rendah
              </span>
              <BoxIcon className="size-[18px] shrink-0 text-[#EA6B00]" />
            </div>
            <div className="mt-4 w-full">
              <p className="text-[24px] font-extrabold leading-none tracking-tight text-[#EA6B00] tabular-nums">
                {lowStockCount}
              </p>
              <RealtimeFooter />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate("katalog")}
            className="flex min-h-[144px] flex-col justify-between rounded-[22px] border border-neutral-100 bg-white p-4 text-left shadow-[0_3px_14px_rgba(0,0,0,0.025)] transition-colors hover:border-neutral-200 active:scale-[0.99] dark:border-border dark:bg-card"
          >
            <div className="flex w-full items-start justify-between gap-2">
              <span className="text-[12px] font-medium leading-snug text-neutral-700 dark:text-muted-foreground">
                Produk Aktif
              </span>
              <BoxIcon className="size-[18px] shrink-0 text-neutral-500 dark:text-muted-foreground" />
            </div>
            <div className="mt-4 w-full">
              <p className="text-[24px] font-extrabold leading-none tracking-tight text-neutral-950 tabular-nums dark:text-foreground">
                {activeProducts.length}
              </p>
              <RealtimeFooter />
            </div>
          </button>
        </div>

        {/* Performa Penjualan Chart Card */}
        <div className="rounded-[26px] border border-neutral-100 bg-white p-5 shadow-[0_3px_16px_rgba(0,0,0,0.03)] dark:border-border dark:bg-card">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-[21px] font-extrabold leading-tight tracking-tight text-neutral-950 dark:text-foreground">
                Performa Penjualan
              </h3>
              <p className="text-[13px] font-medium text-neutral-600 dark:text-muted-foreground">
                {metrics.chartSubtitle}
              </p>
            </div>
            <div className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-full text-[#14B8A6]">
              <TrendingUpIcon className="size-5 stroke-[2.2]" />
            </div>
          </div>

          <div className="mt-5 h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={metrics.chartData}
                margin={{ top: 12, right: 6, left: 6, bottom: 8 }}
              >
                <defs>
                  <linearGradient id="omzetAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#93D900" stopOpacity={0.22} />
                    <stop offset="75%" stopColor="#93D900" stopOpacity={0.04} />
                    <stop offset="100%" stopColor="#93D900" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="day" hide />
                <Tooltip
                  cursor={{
                    stroke: "#93D900",
                    strokeWidth: 1,
                    strokeDasharray: "3 3",
                  }}
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null
                    const value = Number(payload[0].value ?? 0)
                    return (
                      <div className="rounded-xl border border-neutral-100 bg-white px-3 py-2 text-xs shadow-md dark:border-border dark:bg-popover">
                        <div className="font-medium text-neutral-500 dark:text-muted-foreground">
                          {label}
                        </div>
                        <div className="mt-0.5 text-sm font-bold text-neutral-950 tabular-nums dark:text-foreground">
                          Rp {value.toLocaleString("id-ID")}
                        </div>
                      </div>
                    )
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="omzet"
                  stroke="#93D900"
                  strokeWidth={3.2}
                  strokeLinecap="round"
                  fill="url(#omzetAreaGrad)"
                  activeDot={{
                    r: 5,
                    fill: "#93D900",
                    stroke: "#ffffff",
                    strokeWidth: 2,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <button
            type="button"
            onClick={() => onNavigate("laporan")}
            className="mt-3 flex h-12 w-full items-center justify-center gap-1.5 rounded-[16px] bg-[#EFFAD9] text-[14px] font-bold text-neutral-950 transition-colors hover:bg-[#E4F5C1] active:scale-[0.99] dark:bg-primary/20 dark:text-foreground dark:hover:bg-primary/30"
          >
            <span>Cek Detail</span>
            <ChevronRightIcon className="size-4 stroke-[2.5]" />
          </button>
        </div>
      </section>
    </div>
  )
}
