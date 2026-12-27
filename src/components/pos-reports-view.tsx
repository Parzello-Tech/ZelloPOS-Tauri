import * as React from "react"
import { invoke, isTauri } from "@tauri-apps/api/core"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { toast } from "sonner"
import { PageAppBar } from "@/components/page-app-bar"
import { Badge } from "@/components/ui/badge"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent } from "@/components/ui/tabs"
import {
  formatRupiah,
  type PosProduct,
  type PosStockMovement,
} from "@/lib/pos-catalog"
import { cn } from "@/lib/utils"
import {
  DownloadIcon,
  FileSpreadsheetIcon,
  Loader2Icon,
  PrinterIcon,
  RefreshCwIcon,
  TrendingUpIcon,
} from "lucide-react"
import {
  fetchPosReportSummary,
  formatReportBucketDate,
  formatReportBucketLabel,
  usePendingTxSyncCount,
  type PosReportSummary,
} from "@/lib/analytics-service"

type ReportPeriod = "all" | "today" | "7d" | "30d"

interface DailyRecapRow {
  date: string
  transactions: number
  cash: number
  nonCash: number
  discount: number
  tax: number
  netTotal: number
}

interface TopProductRow {
  sku: string
  name: string
  category: string
  qtySold: number
  revenue: number
  estimatedProfit: number
}

const chartConfig = {
  cash: {
    label: "Tunai",
    color: "var(--primary)",
  },
  nonCash: {
    label: "Non-Tunai",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig

function downloadCsvFile(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
  const csv = [
    headers.map(escape).join(","),
    ...rows.map((r) => r.map(escape).join(",")),
  ].join("\n")
  // Tambahkan UTF-8 BOM agar Excel langsung membaca karakter dengan benar
  const blob = new Blob([`\uFEFF${csv}`], {
    type: "text/csv;charset=utf-8;",
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

import { localDb } from "@/lib/local-db-store"
import {
  type Transaction,
  type TransactionItem as DbTransactionItem,
} from "@/types/database"

export function PosReportsView({
  products,
  stockMovements,
  storeId = "default",
  onBack,
}: {
  products: PosProduct[]
  stockMovements: PosStockMovement[]
  storeId?: string
  onBack?: () => void
}) {
  const [period, setPeriod] = React.useState<ReportPeriod>("all")
  const [activeTab, setActiveTab] = React.useState<
    "harian" | "produk" | "stok"
  >("harian")
  const [dbRecords, setDbRecords] = React.useState<
    { transaction: Transaction; items: DbTransactionItem[] }[]
  >([])
  const [rpcSummary, setRpcSummary] = React.useState<PosReportSummary | null>(
    null
  )
  const [rpcLoading, setRpcLoading] = React.useState(false)
  const pendingTxSyncCount = usePendingTxSyncCount(storeId)

  React.useEffect(() => {
    let cancelled = false
    void localDb.listTransactionsWithItems(storeId).then((rows) => {
      if (!cancelled) setDbRecords(rows)
    })
    return () => {
      cancelled = true
    }
  }, [storeId])

  const rpcReqIdRef = React.useRef(0)

  const loadRpcSummary = React.useCallback(
    async (forceRefresh = false) => {
      const reqId = ++rpcReqIdRef.current
      setRpcLoading(true)
      try {
        const res = await fetchPosReportSummary({
          storeId,
          range: period,
          topLimit: 50,
          topSort: "revenue",
          forceRefresh,
        })
        if (reqId === rpcReqIdRef.current) {
          setRpcSummary(res)
        }
      } finally {
        if (reqId === rpcReqIdRef.current) {
          setRpcLoading(false)
        }
      }
    },
    [storeId, period]
  )

  React.useEffect(() => {
    setRpcSummary(null)
    void loadRpcSummary(false)
  }, [loadRpcSummary])

  const usingMonthlyBuckets =
    rpcSummary?.bucket === "month" || (!rpcSummary && false)
  const usingHourlyBuckets = rpcSummary?.bucket === "hour"

  const periodLabel =
    period === "all"
      ? "Semua Waktu"
      : period === "today"
        ? "Hari Ini"
        : period === "7d"
          ? "7 Hari"
          : "30 Hari"

  const filteredRecords = React.useMemo(() => {
    const now = new Date()
    const startOfDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    ).getTime()
    return dbRecords.filter(({ transaction }) => {
      if (transaction.status !== "Berhasil") return false
      if (period === "all") return true
      const ts = transaction.created_at
        ? new Date(transaction.created_at).getTime()
        : 0
      if (!ts) return false
      if (period === "today") return ts >= startOfDay
      if (period === "7d") return ts >= startOfDay - 6 * 86400000
      return ts >= startOfDay - 29 * 86400000
    })
  }, [dbRecords, period])

  const filteredStockMovements = React.useMemo(() => {
    if (period === "all") return stockMovements
    const now = new Date()
    const startOfDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    ).getTime()
    return stockMovements.filter((m) => {
      const ts = new Date(m.timestamp).getTime()
      if (Number.isNaN(ts)) return false
      if (period === "today") return ts >= startOfDay
      if (period === "7d") return ts >= startOfDay - 6 * 86400000
      return ts >= startOfDay - 29 * 86400000
    })
  }, [stockMovements, period])

  const recapRows = React.useMemo<DailyRecapRow[]>(() => {
    if (rpcSummary) {
      return [...rpcSummary.series]
        .reverse()
        .map((row) => ({
          date: row.bucket,
          transactions: row.tx_count,
          cash: row.cash,
          nonCash: row.non_cash,
          discount: row.discount,
          tax: row.tax,
          netTotal: row.net_total,
        }))
    }

    const byDate = new Map<string, DailyRecapRow>()
    for (const { transaction } of filteredRecords) {
      const dateKey = (transaction.created_at ?? new Date().toISOString()).slice(
        0,
        10
      )
      const existing = byDate.get(dateKey) ?? {
        date: dateKey,
        transactions: 0,
        cash: 0,
        nonCash: 0,
        discount: 0,
        tax: 0,
        netTotal: 0,
      }
      const amt = Number(transaction.total_amount || 0)
      const voucher = (transaction.voucher_info ?? {}) as Record<string, unknown>
      existing.transactions += 1
      if (transaction.payment_method === "Tunai") {
        existing.cash += amt
      } else {
        existing.nonCash += amt
      }
      existing.discount += Number(transaction.discount_total || 0)
      existing.tax += Number(voucher.tax_amount || 0)
      existing.netTotal += amt
      byDate.set(dateKey, existing)
    }
    return Array.from(byDate.values()).sort((a, b) =>
      b.date.localeCompare(a.date)
    )
  }, [filteredRecords, rpcSummary])

  const productById = React.useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  )

  const kpi = React.useMemo(() => {
    if (rpcSummary) {
      const netSales = rpcSummary.total_revenue
      const transactions = rpcSummary.total_transactions
      const totalDiscount = rpcSummary.total_discount
      const totalTax = rpcSummary.total_tax
      const grossProfit = Math.max(0, netSales - rpcSummary.total_cost)
      const marginPct =
        netSales > 0 ? Math.round((grossProfit / netSales) * 100) : 0
      const avgBasket = transactions > 0 ? Math.round(netSales / transactions) : 0
      return {
        netSales,
        transactions,
        totalDiscount,
        totalTax,
        estimatedProfit: grossProfit,
        marginPct,
        hasCostData: rpcSummary.has_cost_data,
        avgBasket,
      }
    }

    const netSales = recapRows.reduce((s, r) => s + r.netTotal, 0)
    const transactions = recapRows.reduce((s, r) => s + r.transactions, 0)
    const totalDiscount = recapRows.reduce((s, r) => s + r.discount, 0)
    const totalTax = recapRows.reduce((s, r) => s + r.tax, 0)

    let totalCost = 0
    let hasCostData = false
    for (const { items } of filteredRecords) {
      for (const item of items) {
        const unitCost =
          Number(item.cost_price || 0) ||
          (item.product_id ? Number(productById.get(item.product_id)?.costPrice || 0) : 0)
        if (unitCost > 0) hasCostData = true
        totalCost += unitCost * Number(item.quantity || 0)
      }
    }
    const grossProfit = Math.max(0, netSales - totalCost)
    const marginPct =
      netSales > 0 ? Math.round((grossProfit / netSales) * 100) : 0
    const avgBasket = transactions > 0 ? Math.round(netSales / transactions) : 0

    return {
      netSales,
      transactions,
      totalDiscount,
      totalTax,
      estimatedProfit: grossProfit,
      marginPct,
      hasCostData,
      avgBasket,
    }
  }, [recapRows, filteredRecords, productById, rpcSummary])

  const topProducts = React.useMemo<TopProductRow[]>(() => {
    if (rpcSummary) {
      return rpcSummary.top_products.map((item) => {
        const prod = item.product_id ? productById.get(item.product_id) : undefined
        return {
          sku: item.sku || prod?.sku || "-",
          name: item.name,
          category: prod?.category || "Umum",
          qtySold: item.quantity,
          revenue: item.revenue,
          estimatedProfit: item.profit,
        }
      })
    }

    const map = new Map<string, TopProductRow>()
    for (const { items } of filteredRecords) {
      for (const item of items) {
        const prod = item.product_id ? productById.get(item.product_id) : undefined
        const key = item.product_id ?? item.product_name
        const existing = map.get(key) ?? {
          sku: item.product_sku || prod?.sku || "-",
          name: item.product_name,
          category: prod?.category || "Umum",
          qtySold: 0,
          revenue: 0,
          estimatedProfit: 0,
        }
        const sub = Number(item.subtotal || 0)
        const unitCost =
          Number(item.cost_price || 0) || Number(prod?.costPrice || 0)
        const cost = unitCost * Number(item.quantity || 0)
        existing.qtySold += Number(item.quantity || 0)
        existing.revenue += sub
        existing.estimatedProfit += sub - cost
        map.set(key, existing)
      }
    }
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue)
  }, [filteredRecords, productById, rpcSummary])

  const paymentSummary = React.useMemo(() => {
    if (rpcSummary) {
      const total = rpcSummary.total_revenue
      return rpcSummary.by_payment.map((item) => ({
        method: item.method,
        amount: item.amount,
        count: item.tx_count,
        share: total > 0 ? `${Math.round((item.amount / total) * 100)}%` : "0%",
      }))
    }

    const map = new Map<string, { amount: number; count: number }>()
    let total = 0
    for (const { transaction } of filteredRecords) {
      const method = transaction.payment_method ?? "Tunai"
      const amt = Number(transaction.total_amount || 0)
      total += amt
      const curr = map.get(method) ?? { amount: 0, count: 0 }
      curr.amount += amt
      curr.count += 1
      map.set(method, curr)
    }
    return Array.from(map.entries()).map(([method, v]) => ({
      method,
      amount: v.amount,
      count: v.count,
      share: total > 0 ? `${Math.round((v.amount / total) * 100)}%` : "0%",
    }))
  }, [filteredRecords, rpcSummary])

  const handleExportActiveCsv = () => {
    const dateStamp = new Date().toISOString().slice(0, 10)
    if (activeTab === "harian") {
      downloadCsvFile(
        `laporan-harian-${dateStamp}.csv`,
        [
          "Tanggal",
          "Jumlah Transaksi",
          "Tunai",
          "Non-Tunai",
          "Diskon",
          "Pajak",
          "Total Bersih",
        ],
        recapRows.map((r) => [
          r.date,
          r.transactions,
          r.cash,
          r.nonCash,
          r.discount,
          r.tax,
          r.netTotal,
        ])
      )
      toast.success("Laporan rekap harian berhasil diekspor (CSV / Excel)")
      return
    }

    if (activeTab === "produk") {
      downloadCsvFile(
        `laporan-produk-terlaris-${dateStamp}.csv`,
        ["SKU", "Nama Produk", "Kategori", "Qty Terjual", "Omzet", "Est. Laba"],
        topProducts.map((p) => [
          p.sku,
          p.name,
          p.category,
          p.qtySold,
          p.revenue,
          p.estimatedProfit,
        ])
      )
      toast.success("Laporan produk terlaris berhasil diekspor (CSV / Excel)")
      return
    }

    downloadCsvFile(
      `laporan-mutasi-stok-${dateStamp}.csv`,
      [
        "Waktu",
        "Produk",
        "Varian",
        "SKU",
        "Jenis",
        "Perubahan",
        "Stok Awal",
        "Stok Akhir",
        "Catatan",
      ],
          filteredStockMovements.map((m) => [
            m.timestamp,
            m.productName,
            m.variantName ?? "",
            m.sku,
            m.type,
            m.delta,
            m.beforeStock,
            m.afterStock,
            m.note,
          ])
    )
    toast.success("Laporan mutasi stok berhasil diekspor (CSV / Excel)")
  }

  const handlePrintPdf = () => {
    toast.info("Membuka dialog cetak / simpan PDF laporan...")
    window.print()
  }

  const handleNativeExportCsv = async () => {
    if (!isTauri()) {
      handleExportActiveCsv()
      return
    }
    const toastId = toast.loading("Mengekspor transaksi dari SQLite...")
    try {
      const res = await invoke<{ path: string; rows: number }>(
        "export_transactions_csv",
        {
          storeId,
          dateFrom: null,
          dateTo: null,
          outputPath: null,
        }
      )
      toast.success(
        `${res.rows.toLocaleString("id-ID")} transaksi diekspor ke ${res.path}`,
        { id: toastId }
      )
    } catch (err) {
      toast.error(
        typeof err === "string"
          ? err
          : err instanceof Error
            ? err.message
            : "Gagal ekspor CSV native",
        { id: toastId }
      )
    }
  }

  const handleNativeBackupDb = async () => {
    if (!isTauri()) {
      toast.info("Backup database SQLite hanya tersedia di aplikasi native.")
      return
    }
    const toastId = toast.loading("Membuat backup database SQLite...")
    try {
      const path = await invoke<string>("backup_sqlite_db", {
        outputPath: null,
      })
      toast.success(`Backup database disimpan ke ${path}`, { id: toastId })
    } catch (err) {
      toast.error(
        typeof err === "string"
          ? err
          : err instanceof Error
            ? err.message
            : "Gagal backup database",
        { id: toastId }
      )
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 pb-8 lg:px-6">
      <PageAppBar
        title="Laba & HPP Toko"
        centerTitle
        backIcon="arrow"
        onBack={onBack}
        backAriaLabel="Kembali"
      />

      {/* Toolbar Periode & Ekspor */}
      {rpcSummary && pendingTxSyncCount > 0 && (
        <div className="rounded-[14px] border border-amber-200 bg-amber-50 px-3.5 py-2 text-[12px] font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          {pendingTxSyncCount} transaksi lokal belum tersinkron ke cloud — angka Cloud RPC akan diperbarui setelah sinkronisasi selesai.
        </div>
      )}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0">
          {[
            { id: "all", label: "Semua" },
            { id: "today", label: "Hari Ini" },
            { id: "7d", label: "7 Hari" },
            { id: "30d", label: "30 Hari" },
          ].map((opt) => {
            const isActive = period === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id as ReportPeriod)}
                className={cn(
                  "h-9 rounded-full px-4 text-[12.5px] font-semibold transition-all active:scale-95",
                  isActive
                    ? "bg-neutral-950 text-white dark:bg-foreground dark:text-background"
                    : "border border-neutral-200/80 bg-white text-neutral-600 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-muted-foreground"
                )}
              >
                {opt.label}
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-bold",
              rpcSummary
                ? "bg-[#F2FBE0] text-[#3F6212] dark:bg-lime-500/20 dark:text-lime-300"
                : "bg-neutral-100 text-neutral-600 dark:bg-muted dark:text-muted-foreground"
            )}
          >
            {rpcLoading ? (
              <Loader2Icon className="size-3 animate-spin" />
            ) : null}
            {rpcSummary ? "Cloud RPC" : "Data Lokal"}
          </span>
          <button
            type="button"
            disabled={rpcLoading}
            onClick={() => void loadRpcSummary(true)}
            aria-label="Segarkan ringkasan server"
            className="inline-flex size-9 items-center justify-center rounded-[12px] border border-neutral-200/80 bg-white text-neutral-700 transition-colors hover:bg-neutral-50 active:scale-95 disabled:opacity-50 dark:border-border dark:bg-card dark:text-foreground"
          >
            <RefreshCwIcon
              className={cn("size-3.5", rpcLoading && "animate-spin")}
            />
          </button>
          <button
            type="button"
            onClick={handleExportActiveCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-[12px] border border-neutral-200/80 bg-white px-3.5 text-[12.5px] font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 active:scale-95 dark:border-border dark:bg-card dark:text-foreground"
          >
            <FileSpreadsheetIcon className="size-3.5 text-[#6FA800]" />
            <span>Ekspor CSV</span>
          </button>
          {isTauri() && (
            <>
              <button
                type="button"
                onClick={() => void handleNativeExportCsv()}
                className="inline-flex h-9 items-center gap-1.5 rounded-[12px] border border-neutral-200/80 bg-white px-3.5 text-[12.5px] font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 active:scale-95 dark:border-border dark:bg-card dark:text-foreground"
              >
                <span>Ekspor Raw DB</span>
              </button>
              <button
                type="button"
                onClick={() => void handleNativeBackupDb()}
                className="inline-flex h-9 items-center gap-1.5 rounded-[12px] border border-neutral-200/80 bg-white px-3.5 text-[12.5px] font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 active:scale-95 dark:border-border dark:bg-card dark:text-foreground"
              >
                <span>Backup DB</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex h-9 items-center gap-1.5 rounded-[12px] bg-[#A3E60D] px-3.5 text-[12.5px] font-bold text-neutral-950 transition-colors hover:bg-[#95D60A] active:scale-95"
          >
            <PrinterIcon className="size-3.5 stroke-[2.2]" />
            <span>Cetak / PDF</span>
          </button>
        </div>
      </div>

      {/* KPI Laporan */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <div className="rounded-[18px] border border-neutral-100 bg-white p-4 transition-all duration-150 hover:border-[#B5E354]/80 dark:border-border dark:bg-card">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-neutral-500 dark:text-muted-foreground">
              Omzet Bersih
            </span>
            <span className="h-1 w-5 rounded-full bg-[#9DE100]" />
          </div>
          <p className="mt-1.5 truncate text-[19px] font-extrabold tracking-tight text-neutral-950 tabular-nums dark:text-foreground">
            {formatRupiah(kpi.netSales)}
          </p>
          <p className="mt-1 truncate text-[11px] text-neutral-500 dark:text-muted-foreground">
            Rata-rata {formatRupiah(kpi.avgBasket)} / struk
          </p>
        </div>

        <div className="rounded-[18px] border border-neutral-100 bg-white p-4 transition-all duration-150 hover:border-[#B5E354]/80 dark:border-border dark:bg-card">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-neutral-500 dark:text-muted-foreground">
              Transaksi
            </span>
            <span className="h-1 w-5 rounded-full bg-[#3B82F6]" />
          </div>
          <p className="mt-1.5 text-[19px] font-extrabold tracking-tight text-neutral-950 tabular-nums dark:text-foreground">
            {kpi.transactions.toLocaleString("id-ID")} Struk
          </p>
          <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            <TrendingUpIcon className="size-3" />
            <span>{periodLabel}</span>
          </p>
        </div>

        <div className="rounded-[18px] border border-neutral-100 bg-white p-4 transition-all duration-150 hover:border-[#B5E354]/80 dark:border-border dark:bg-card">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-neutral-500 dark:text-muted-foreground">
              Laba Kotor
            </span>
            <span className="h-1 w-5 rounded-full bg-[#10B981]" />
          </div>
          <p className="mt-1.5 truncate text-[19px] font-extrabold tracking-tight text-neutral-950 tabular-nums dark:text-foreground">
            {formatRupiah(kpi.estimatedProfit)}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500 dark:text-muted-foreground">
            {kpi.hasCostData
              ? `Margin kotor aktual ${kpi.marginPct}%`
              : "Lengkapi HPP produk untuk laba akurat"}
          </p>
        </div>

        <div className="rounded-[18px] border border-neutral-100 bg-white p-4 transition-all duration-150 hover:border-[#B5E354]/80 dark:border-border dark:bg-card">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-neutral-500 dark:text-muted-foreground">
              Pajak &amp; Diskon
            </span>
            <span className="h-1 w-5 rounded-full bg-[#F59E0B]" />
          </div>
          <p className="mt-1.5 truncate text-[19px] font-extrabold tracking-tight text-neutral-950 tabular-nums dark:text-foreground">
            {formatRupiah(kpi.totalTax)}
          </p>
          <p className="mt-1 truncate text-[11px] text-neutral-500 dark:text-muted-foreground">
            Diskon: {formatRupiah(kpi.totalDiscount)}
          </p>
        </div>
      </div>

      {/* Grafik & Rincian Metode Pembayaran */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-[22px] border border-neutral-100 bg-white p-5 lg:col-span-7 dark:border-border dark:bg-card">
          <div className="mb-4">
            <h2 className="text-[15px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
              Tunai vs Non-Tunai
            </h2>
            <p className="mt-0.5 text-[12px] text-neutral-500 dark:text-muted-foreground">
              {usingMonthlyBuckets
                ? "Perbandingan omzet bulanan berdasarkan metode pembayaran"
                : usingHourlyBuckets
                  ? "Perbandingan omzet per jam berdasarkan metode pembayaran"
                  : "Perbandingan omzet harian berdasarkan metode pembayaran"}
            </p>
          </div>
          <ChartContainer config={chartConfig} className="h-[230px] w-full">
            <BarChart data={[...recapRows].reverse()}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.4} />
              <XAxis
                dataKey="date"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11 }}
                tickFormatter={(val) =>
                  rpcSummary
                    ? formatReportBucketLabel(String(val), rpcSummary.bucket)
                    : new Date(val).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "short",
                      })
                }
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={48}
                tick={{ fontSize: 11 }}
                tickFormatter={(v) => `${Math.round(Number(v) / 1000000)}jt`}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    formatter={(value, name) => (
                      <div className="flex w-full items-center justify-between gap-4">
                        <span className="text-muted-foreground">
                          {name === "cash" ? "Tunai" : "Non-Tunai"}
                        </span>
                        <span className="font-mono font-medium tabular-nums">
                          {formatRupiah(Number(value))}
                        </span>
                      </div>
                    )}
                  />
                }
              />
              <Bar
                dataKey="cash"
                fill="var(--color-cash)"
                radius={[6, 6, 0, 0]}
              />
              <Bar
                dataKey="nonCash"
                fill="var(--color-nonCash)"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ChartContainer>
        </div>

        <div className="rounded-[22px] border border-neutral-100 bg-white p-5 lg:col-span-5 dark:border-border dark:bg-card">
          <div className="mb-4">
            <h2 className="text-[15px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
              Metode Pembayaran
            </h2>
            <p className="mt-0.5 text-[12px] text-neutral-500 dark:text-muted-foreground">
              Rincian pemasukan pada periode terpilih
            </p>
          </div>
          <div className="space-y-2.5">
            {paymentSummary.map((item) => (
              <div
                key={item.method}
                className="flex items-center justify-between rounded-[14px] border border-neutral-100 bg-neutral-50/60 px-3.5 py-2.5 dark:border-border dark:bg-muted/40"
              >
                <div>
                  <p className="text-[13.5px] font-bold text-neutral-950 dark:text-foreground">
                    {item.method}
                  </p>
                  <p className="text-[11.5px] text-neutral-500 dark:text-muted-foreground">
                    {item.count.toLocaleString("id-ID")} transaksi
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[13.5px] font-extrabold text-neutral-950 tabular-nums dark:text-foreground">
                    {formatRupiah(item.amount)}
                  </p>
                  <span className="inline-block rounded-full bg-[#F2FBE0] px-2 py-0.5 text-[10px] font-bold text-[#3F6212] tabular-nums dark:bg-lime-500/20 dark:text-lime-300">
                    {item.share}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Detail Rekap & Ekspor */}
      <div className="space-y-4 rounded-[22px] border border-neutral-100 bg-white p-5 dark:border-border dark:bg-card">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-[15px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
              Detail Rekap &amp; Ekspor
            </h2>
            <p className="mt-0.5 text-[12px] text-neutral-500 dark:text-muted-foreground">
              {products.filter((p) => !p.archived).length} produk aktif dalam
              rekap laporan
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportActiveCsv}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-[12px] border border-neutral-200/80 bg-white px-3.5 text-[12.5px] font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 active:scale-95 dark:border-border dark:bg-card dark:text-foreground"
          >
            <DownloadIcon className="size-3.5" />
            <span>Ekspor Tab Ini</span>
          </button>
        </div>

        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as "harian" | "produk" | "stok")}
        >
          <div
            role="tablist"
            aria-label="Tab detail laporan"
            className="grid w-full grid-cols-3 gap-1 rounded-[14px] bg-[#EEF1F4] p-1 dark:bg-muted"
          >
            {(
              [
                {
                  id: "harian",
                  label: usingMonthlyBuckets
                    ? "Rekap Bulanan"
                    : usingHourlyBuckets
                      ? "Rekap Per Jam"
                      : "Rekap Harian",
                },
                { id: "produk", label: "Produk Terlaris" },
                { id: "stok", label: `Mutasi Stok (${filteredStockMovements.length})` },
              ] as const
            ).map((tab) => {
              const isActive = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "flex h-9 items-center justify-center rounded-[11px] px-2 text-[12.5px] whitespace-nowrap transition-all active:scale-[0.98]",
                    isActive
                      ? "bg-white font-bold text-neutral-950 shadow-sm dark:bg-card dark:text-foreground"
                      : "font-medium text-neutral-500 hover:text-neutral-900 dark:text-muted-foreground"
                  )}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          <TabsContent value="harian" className="pt-3">
            <div className="overflow-x-auto rounded-[16px] border border-neutral-100 dark:border-border">
              <Table>
                <TableHeader className="bg-neutral-50/80 dark:bg-muted/40">
                  <TableRow>
                    <TableHead>
                      {usingMonthlyBuckets
                        ? "Bulan"
                        : usingHourlyBuckets
                          ? "Waktu"
                          : "Tanggal"}
                    </TableHead>
                    <TableHead className="text-right">Struk</TableHead>
                    <TableHead className="text-right">Tunai</TableHead>
                    <TableHead className="text-right">Non-Tunai</TableHead>
                    <TableHead className="text-right">Diskon</TableHead>
                    <TableHead className="text-right">Pajak</TableHead>
                    <TableHead className="text-right">Total Bersih</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recapRows.map((row) => (
                    <TableRow key={row.date}>
                      <TableCell className="font-medium tabular-nums whitespace-nowrap">
                        {rpcSummary
                          ? formatReportBucketDate(row.date, rpcSummary.bucket)
                          : new Date(row.date).toLocaleDateString("id-ID", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {row.transactions.toLocaleString("id-ID")}
                      </TableCell>
                      <TableCell className="text-right tabular-nums whitespace-nowrap">
                        {formatRupiah(row.cash)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums whitespace-nowrap">
                        {formatRupiah(row.nonCash)}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground tabular-nums whitespace-nowrap">
                        -{formatRupiah(row.discount)}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground tabular-nums whitespace-nowrap">
                        {formatRupiah(row.tax)}
                      </TableCell>
                      <TableCell className="text-right font-bold tabular-nums whitespace-nowrap">
                        {formatRupiah(row.netTotal)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          <TabsContent value="produk" className="pt-3">
            <div className="overflow-x-auto rounded-[16px] border border-neutral-100 dark:border-border">
              <Table>
                <TableHeader className="bg-neutral-50/80 dark:bg-muted/40">
                  <TableRow>
                    <TableHead>SKU</TableHead>
                    <TableHead>Produk</TableHead>
                    <TableHead>Kategori</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Omzet</TableHead>
                    <TableHead className="text-right">Est. Laba</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {topProducts.map((p, idx) => (
                    <TableRow key={`${p.sku}-${p.name}-${idx}`}>
                      <TableCell className="font-mono text-xs whitespace-nowrap">
                        {p.sku}
                      </TableCell>
                      <TableCell className="font-medium whitespace-nowrap">
                        {p.name}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="rounded-full">
                          {p.category}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {p.qtySold}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums whitespace-nowrap">
                        {formatRupiah(p.revenue)}
                      </TableCell>
                      <TableCell className="text-right font-bold text-emerald-600 tabular-nums whitespace-nowrap dark:text-emerald-400">
                        {formatRupiah(p.estimatedProfit)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          <TabsContent value="stok" className="pt-3">
            <div className="overflow-x-auto rounded-[16px] border border-neutral-100 dark:border-border">
              <Table>
                <TableHeader className="bg-neutral-50/80 dark:bg-muted/40">
                  <TableRow>
                    <TableHead>Waktu</TableHead>
                    <TableHead>Produk</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>Jenis</TableHead>
                    <TableHead className="text-right">Perubahan</TableHead>
                    <TableHead className="text-right">Stok Akhir</TableHead>
                    <TableHead>Catatan</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStockMovements.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell className="text-muted-foreground tabular-nums whitespace-nowrap">
                        {m.timestamp}
                      </TableCell>
                      <TableCell className="font-medium whitespace-nowrap">
                        {m.productName}
                        {m.variantName ? ` (${m.variantName})` : ""}
                      </TableCell>
                      <TableCell className="font-mono text-xs whitespace-nowrap">
                        {m.sku}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="rounded-full">
                          {m.type}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-bold tabular-nums">
                        {m.delta > 0 ? `+${m.delta}` : m.delta}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {m.afterStock}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                        {m.note}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
