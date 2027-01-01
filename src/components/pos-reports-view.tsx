import * as React from "react"
import { invoke, isTauri } from "@tauri-apps/api/core"
import { save } from "@tauri-apps/plugin-dialog"
import { revealItemInDir } from "@tauri-apps/plugin-opener"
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
import { useI18n } from "@/hooks/use-app-lang"
import {
  formatRupiah,
  type PosProduct,
  type PosStockMovement,
} from "@/lib/pos-catalog"
import { cn } from "@/lib/utils"
import {
  BanknoteIcon,
  CreditCardIcon,
  DownloadIcon,
  FileSpreadsheetIcon,
  Loader2Icon,
  PrinterIcon,
  QrCodeIcon,
  ReceiptTextIcon,
  RefreshCwIcon,
  ShoppingCartIcon,
  TrendingUpIcon,
  WalletIcon,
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
  estimatedCost: number
  estimatedProfit: number
}

const chartConfig = {
  cash: {
    label: "Tunai",
    color: "#93D900",
  },
  nonCash: {
    label: "Non-Tunai",
    color: "#14B8A6",
  },
} satisfies ChartConfig

function PaymentMethodTile({ method }: { method: string }) {
  const lower = method.toLowerCase()
  if (lower.includes("qris")) {
    return (
      <div className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-purple-50 text-purple-600 dark:bg-purple-500/15 dark:text-purple-400">
        <QrCodeIcon className="size-4 stroke-[2.1]" />
      </div>
    )
  }
  if (lower.includes("tunai") || lower.includes("cash")) {
    return (
      <div className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-[#F2FBE0] text-[#5B8A00] dark:bg-lime-500/15 dark:text-lime-400">
        <BanknoteIcon className="size-4 stroke-[2.1]" />
      </div>
    )
  }
  if (lower.includes("transfer") || lower.includes("kartu") || lower.includes("debit") || lower.includes("kredit")) {
    return (
      <div className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
        <CreditCardIcon className="size-4 stroke-[2.1]" />
      </div>
    )
  }
  return (
    <div className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-neutral-100 text-neutral-600 dark:bg-muted dark:text-muted-foreground">
      <WalletIcon className="size-4 stroke-[2.1]" />
    </div>
  )
}

function buildCsvContent(headers: string[], rows: (string | number)[][]) {
  const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
  return [
    headers.map(escape).join(","),
    ...rows.map((r) => r.map(escape).join(",")),
  ].join("\n")
}

function downloadCsvFile(filename: string, headers: string[], rows: (string | number)[][]) {
  const csv = buildCsvContent(headers, rows)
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

function getPeriodDateRange(period: ReportPeriod): {
  dateFrom: string | null
  dateTo: string | null
} {
  if (period === "all") return { dateFrom: null, dateTo: null }
  const now = new Date()
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const from =
    period === "today"
      ? startOfDay
      : period === "7d"
        ? new Date(startOfDay.getTime() - 6 * 86400000)
        : new Date(startOfDay.getTime() - 29 * 86400000)
  return {
    dateFrom: from.toISOString(),
    dateTo: now.toISOString(),
  }
}

async function pickSavePath(
  defaultFilename: string,
  filterName: string,
  extensions: string[]
): Promise<{ supported: boolean; path: string | null }> {
  if (!isTauri()) return { supported: false, path: null }
  try {
    const selected = await save({
      defaultPath: defaultFilename,
      filters: [{ name: filterName, extensions }],
    })
    return { supported: true, path: selected }
  } catch {
    return { supported: false, path: null }
  }
}

function showSavedFileToast(
  message: string,
  savedPath: string,
  t: (idText: string, enText: string) => string,
  toastId?: string | number
) {
  toast.success(message, {
    id: toastId,
    description: savedPath,
    action: isTauri()
      ? {
          label: t("Buka Lokasi", "Open Location"),
          onClick: () => {
            void revealItemInDir(savedPath).catch(() => {
              toast.error(
                t(
                  "Tidak dapat membuka folder tujuan.",
                  "Unable to open destination folder."
                )
              )
            })
          },
        }
      : undefined,
  })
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
  const { t, locale } = useI18n()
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

  const localizedChartConfig = React.useMemo<ChartConfig>(
    () => ({
      cash: {
        ...chartConfig.cash,
        label: t("Tunai", "Cash"),
      },
      nonCash: {
        ...chartConfig.nonCash,
        label: t("Non-Tunai", "Non-Cash"),
      },
    }),
    [t]
  )

  const periodLabel =
    period === "all"
      ? t("Semua Waktu", "All Time")
      : period === "today"
        ? t("Hari Ini", "Today")
        : period === "7d"
          ? t("7 Hari", "7 Days")
          : t("30 Hari", "30 Days")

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
        totalCost: rpcSummary.total_cost,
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
      totalCost,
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
        const estimatedCost = Math.max(0, item.revenue - item.profit)
        return {
          sku: item.sku || prod?.sku || "-",
          name: item.name,
          category: prod?.category || "Umum",
          qtySold: item.quantity,
          revenue: item.revenue,
          estimatedCost,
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
          estimatedCost: 0,
          estimatedProfit: 0,
        }
        const sub = Number(item.subtotal || 0)
        const unitCost =
          Number(item.cost_price || 0) || Number(prod?.costPrice || 0)
        const cost = unitCost * Number(item.quantity || 0)
        existing.qtySold += Number(item.quantity || 0)
        existing.revenue += sub
        existing.estimatedCost += cost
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

  const saveCsvExport = async (
    filename: string,
    headers: string[],
    rows: (string | number)[][],
    successLabel: string
  ) => {
    if (!isTauri()) {
      downloadCsvFile(filename, headers, rows)
      toast.success(successLabel)
      return
    }

    const picked = await pickSavePath(filename, "CSV / Excel", ["csv"])
    if (picked.supported && !picked.path) return

    const toastId = toast.loading(t("Menyimpan file CSV...", "Saving CSV file..."))
    try {
      const content = buildCsvContent(headers, rows)
      const savedPath = await invoke<string>("save_text_file", {
        filename,
        content,
        outputPath: picked.path,
        withBom: true,
      })
      showSavedFileToast(successLabel, savedPath, t, toastId)
    } catch (err) {
      toast.error(
        typeof err === "string"
          ? err
          : err instanceof Error
            ? err.message
            : t("Gagal menyimpan file CSV", "Failed to save CSV file"),
        { id: toastId }
      )
    }
  }

  const handleExportActiveCsv = async () => {
    const dateStamp = new Date().toISOString().slice(0, 10)
    if (activeTab === "harian") {
      await saveCsvExport(
        `laporan-harian-${dateStamp}.csv`,
        [
          t("Tanggal", "Date"),
          t("Jumlah Transaksi", "Transaction Count"),
          t("Tunai", "Cash"),
          t("Non-Tunai", "Non-Cash"),
          t("Diskon", "Discount"),
          t("Pajak", "Tax"),
          t("Total Bersih", "Net Total"),
        ],
        recapRows.map((r) => [
          r.date,
          r.transactions,
          r.cash,
          r.nonCash,
          r.discount,
          r.tax,
          r.netTotal,
        ]),
        t("Laporan rekap berhasil disimpan", "Recap report saved")
      )
      return
    }

    if (activeTab === "produk") {
      await saveCsvExport(
        `laporan-produk-terlaris-${dateStamp}.csv`,
        [
          "SKU",
          t("Nama Produk", "Product Name"),
          t("Kategori", "Category"),
          t("Qty Terjual", "Qty Sold"),
          t("Omzet", "Revenue"),
          t("Est. HPP", "Est. COGS"),
          t("Est. Laba", "Est. Profit"),
        ],
        topProducts.map((p) => [
          p.sku,
          p.name,
          p.category,
          p.qtySold,
          p.revenue,
          p.estimatedCost,
          p.estimatedProfit,
        ]),
        t(
          "Laporan produk terlaris berhasil disimpan",
          "Best-selling products report saved"
        )
      )
      return
    }

    await saveCsvExport(
      `laporan-mutasi-stok-${dateStamp}.csv`,
      [
        t("Waktu", "Time"),
        t("Produk", "Product"),
        t("Varian", "Variant"),
        "SKU",
        t("Jenis", "Type"),
        t("Perubahan", "Change"),
        t("Stok Awal", "Before Stock"),
        t("Stok Akhir", "After Stock"),
        t("Catatan", "Note"),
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
      ]),
      t(
        "Laporan mutasi stok berhasil disimpan",
        "Stock movement report saved"
      )
    )
  }

  const handlePrintPdf = () => {
    window.print()
  }

  const handleNativeExportCsv = async () => {
    if (!isTauri()) {
      await handleExportActiveCsv()
      return
    }
    const dateStamp = new Date().toISOString().slice(0, 10)
    const defaultName = `zellopos-transaksi-${period}-${dateStamp}.csv`
    const picked = await pickSavePath(defaultName, "CSV / Excel", ["csv"])
    if (picked.supported && !picked.path) return

    const { dateFrom, dateTo } = getPeriodDateRange(period)
    const toastId = toast.loading(
      t(
        "Mengekspor transaksi dari SQLite...",
        "Exporting transactions from SQLite..."
      )
    )
    try {
      const res = await invoke<{ path: string; rows: number }>(
        "export_transactions_csv",
        {
          storeId,
          dateFrom,
          dateTo,
          outputPath: picked.path,
        }
      )
      showSavedFileToast(
        t(
          `${res.rows.toLocaleString(locale)} transaksi berhasil diekspor`,
          `${res.rows.toLocaleString(locale)} transactions exported`
        ),
        res.path,
        t,
        toastId
      )
    } catch (err) {
      toast.error(
        typeof err === "string"
          ? err
          : err instanceof Error
            ? err.message
            : t("Gagal ekspor CSV native", "Failed to export native CSV"),
        { id: toastId }
      )
    }
  }

  const handleNativeBackupDb = async () => {
    if (!isTauri()) {
      toast.info(
        t(
          "Backup database SQLite hanya tersedia di aplikasi native.",
          "SQLite database backup is only available in the native app."
        )
      )
      return
    }
    const dateStamp = new Date().toISOString().slice(0, 10)
    const picked = await pickSavePath(
      `zellopos-backup-${dateStamp}.db`,
      "SQLite Database",
      ["db", "sqlite"]
    )
    if (picked.supported && !picked.path) return

    const toastId = toast.loading(
      t(
        "Membuat backup database SQLite...",
        "Creating SQLite database backup..."
      )
    )
    try {
      const path = await invoke<string>("backup_sqlite_db", {
        outputPath: picked.path,
      })
      showSavedFileToast(
        t("Backup database berhasil disimpan", "Database backup saved"),
        path,
        t,
        toastId
      )
    } catch (err) {
      toast.error(
        typeof err === "string"
          ? err
          : err instanceof Error
            ? err.message
            : t("Gagal backup database", "Failed to backup database"),
        { id: toastId }
      )
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 pb-8 lg:px-6">
      <div className="print:hidden">
        <PageAppBar
          title={t("Laba & HPP Toko", "Store Profit & COGS")}
          centerTitle
          backIcon="arrow"
          onBack={onBack}
          backAriaLabel={t("Kembali", "Back")}
        />
      </div>

      {/* Header khusus saat Cetak / PDF */}
      <div className="hidden border-b border-neutral-300 pb-3 print:block">
        <h1 className="text-xl font-extrabold text-neutral-950">
          {t("Laporan Laba & HPP Toko", "Store Profit & COGS Report")}
        </h1>
        <p className="mt-1 text-xs text-neutral-600">
          {t("Periode", "Period")}: {periodLabel} •{" "}
          {t("Dicetak pada", "Printed on")}{" "}
          {new Date().toLocaleString(locale, {
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </p>
      </div>

      {/* Alert Transaksi Belum Sinkron */}
      {rpcSummary && pendingTxSyncCount > 0 && (
        <div className="rounded-[16px] border border-amber-200/80 bg-amber-50 px-3.5 py-2.5 text-[12px] font-semibold text-amber-800 print:hidden dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          {t(
            `${pendingTxSyncCount} transaksi lokal belum tersinkron ke cloud — angka Cloud RPC akan diperbarui setelah sinkronisasi selesai.`,
            `${pendingTxSyncCount} local transactions are not yet synced to the cloud — Cloud RPC figures will update once sync finishes.`
          )}
        </div>
      )}

      {/* Segmented Period Filter */}
      <div
        role="tablist"
        aria-label={t("Filter periode laporan", "Report period filter")}
        className="grid grid-cols-4 gap-1 rounded-[18px] bg-[#F2F9E4] p-1.5 print:hidden dark:bg-muted/70"
      >
        {[
          { id: "all", label: t("Semua", "All") },
          { id: "today", label: t("Hari Ini", "Today") },
          { id: "7d", label: t("7 Hari", "7 Days") },
          { id: "30d", label: t("30 Hari", "30 Days") },
        ].map((opt) => {
          const isActive = period === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setPeriod(opt.id as ReportPeriod)}
              className={cn(
                "h-10 rounded-[13px] px-1 text-[13px] transition-all duration-200 active:scale-[0.98]",
                isActive
                  ? "bg-white font-bold text-neutral-950 shadow-[0_2px_10px_rgba(0,0,0,0.06)] dark:bg-card dark:text-foreground"
                  : "font-medium text-[#66705B] hover:text-neutral-900 dark:text-muted-foreground dark:hover:text-foreground"
              )}
            >
              <span className="truncate">{opt.label}</span>
            </button>
          )
        })}
      </div>

      {/* Status Sumber Data & Aksi Ekspor */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 print:hidden">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold",
              rpcSummary
                ? "bg-[#F2FBE0] text-[#3F6212] dark:bg-lime-500/20 dark:text-lime-300"
                : "bg-neutral-100 text-neutral-600 dark:bg-muted dark:text-muted-foreground"
            )}
          >
            {rpcLoading ? (
              <Loader2Icon className="size-3 animate-spin" />
            ) : null}
            {rpcSummary ? "Cloud RPC" : t("Data Lokal", "Local Data")}
          </span>
          <button
            type="button"
            disabled={rpcLoading}
            onClick={() => void loadRpcSummary(true)}
            aria-label={t(
              "Segarkan ringkasan server",
              "Refresh server summary"
            )}
            className="flex size-8 items-center justify-center rounded-full border border-neutral-200/80 bg-white text-neutral-500 transition-colors hover:bg-neutral-50 hover:text-neutral-900 active:scale-95 disabled:opacity-50 dark:border-border dark:bg-card dark:text-muted-foreground dark:hover:bg-muted"
          >
            <RefreshCwIcon
              className={cn("size-3.5", rpcLoading && "animate-spin")}
            />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleExportActiveCsv()}
            className="inline-flex h-9 items-center gap-1.5 rounded-[14px] border border-neutral-200/80 bg-white px-3.5 text-[12.5px] font-semibold text-neutral-800 transition-colors hover:bg-neutral-50 active:scale-95 dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-muted"
          >
            <FileSpreadsheetIcon className="size-3.5 text-[#6FA800]" />
            <span>{t("Ekspor CSV", "Export CSV")}</span>
          </button>
          {isTauri() && (
            <>
              <button
                type="button"
                onClick={() => void handleNativeExportCsv()}
                className="inline-flex h-9 items-center gap-1.5 rounded-[14px] border border-neutral-200/80 bg-white px-3.5 text-[12.5px] font-semibold text-neutral-800 transition-colors hover:bg-neutral-50 active:scale-95 dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-muted"
              >
                <span>{t("Ekspor Raw DB", "Export Raw DB")}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleNativeBackupDb()}
                className="inline-flex h-9 items-center gap-1.5 rounded-[14px] border border-neutral-200/80 bg-white px-3.5 text-[12.5px] font-semibold text-neutral-800 transition-colors hover:bg-neutral-50 active:scale-95 dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-muted"
              >
                <span>{t("Backup DB", "Backup DB")}</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex h-9 items-center gap-1.5 rounded-[14px] bg-[#9DE100] px-3.5 text-[12.5px] font-bold text-[#0E141B] transition-colors hover:bg-[#93D300] active:scale-95"
          >
            <PrinterIcon className="size-3.5 stroke-[2.2]" />
            <span>{t("Cetak / PDF", "Print / PDF")}</span>
          </button>
        </div>
      </div>

      {/* KPI Laporan */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="flex min-h-[132px] flex-col justify-between rounded-[22px] border border-neutral-100 bg-white p-4 shadow-[0_3px_14px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12px] font-medium leading-snug text-neutral-700 dark:text-muted-foreground">
              {t("Omzet Bersih", "Net Revenue")}
            </span>
            <WalletIcon className="size-[18px] shrink-0 text-[#8FD100]" />
          </div>
          <div className="mt-4">
            <p className="truncate text-[19px] font-extrabold leading-none tracking-tight text-[#8FD100] tabular-nums sm:text-[21px]">
              {formatRupiah(kpi.netSales)}
            </p>
            <p className="mt-2 truncate text-[11px] font-medium text-neutral-500 dark:text-muted-foreground">
              {t(
                `Rata-rata ${formatRupiah(kpi.avgBasket)} / struk`,
                `Avg ${formatRupiah(kpi.avgBasket)} / receipt`
              )}
            </p>
          </div>
        </div>

        <div className="flex min-h-[132px] flex-col justify-between rounded-[22px] border border-neutral-100 bg-white p-4 shadow-[0_3px_14px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12px] font-medium leading-snug text-neutral-700 dark:text-muted-foreground">
              {t("Transaksi", "Transactions")}
            </span>
            <ShoppingCartIcon className="size-[18px] shrink-0 text-neutral-500 dark:text-muted-foreground" />
          </div>
          <div className="mt-4">
            <p className="truncate text-[19px] font-extrabold leading-none tracking-tight text-neutral-950 tabular-nums sm:text-[21px] dark:text-foreground">
              {kpi.transactions.toLocaleString(locale)}{" "}
              {t("Struk", "Receipts")}
            </p>
            <p className="mt-2 truncate text-[11px] font-medium text-neutral-500 dark:text-muted-foreground">
              {t(`Periode ${periodLabel}`, `Period: ${periodLabel}`)}
            </p>
          </div>
        </div>

        <div className="flex min-h-[132px] flex-col justify-between rounded-[22px] border border-neutral-100 bg-white p-4 shadow-[0_3px_14px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12px] font-medium leading-snug text-neutral-700 dark:text-muted-foreground">
              {t("Laba Kotor", "Gross Profit")}
            </span>
            <TrendingUpIcon className="size-[18px] shrink-0 text-[#14B8A6]" />
          </div>
          <div className="mt-4">
            <p className="truncate text-[19px] font-extrabold leading-none tracking-tight text-emerald-600 tabular-nums sm:text-[21px] dark:text-emerald-400">
              {formatRupiah(kpi.estimatedProfit)}
            </p>
            <p className="mt-2 truncate text-[11px] font-medium text-neutral-500 dark:text-muted-foreground">
              {kpi.hasCostData
                ? `${t("HPP", "COGS")} ${formatRupiah(kpi.totalCost)} • Margin ${kpi.marginPct}%`
                : t(
                    "Lengkapi HPP produk untuk laba akurat",
                    "Fill in product COGS for accurate profit"
                  )}
            </p>
          </div>
        </div>

        <div className="flex min-h-[132px] flex-col justify-between rounded-[22px] border border-neutral-100 bg-white p-4 shadow-[0_3px_14px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12px] font-medium leading-snug text-neutral-700 dark:text-muted-foreground">
              {t("Pajak & Diskon", "Tax & Discount")}
            </span>
            <ReceiptTextIcon className="size-[18px] shrink-0 text-[#EA6B00]" />
          </div>
          <div className="mt-4">
            <p className="truncate text-[19px] font-extrabold leading-none tracking-tight text-neutral-950 tabular-nums sm:text-[21px] dark:text-foreground">
              {formatRupiah(kpi.totalTax)}
            </p>
            <p className="mt-2 truncate text-[11px] font-medium text-neutral-500 dark:text-muted-foreground">
              {t("Diskon", "Discount")}: {formatRupiah(kpi.totalDiscount)}
            </p>
          </div>
        </div>
      </div>

      {/* Grafik & Rincian Metode Pembayaran */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-[24px] border border-neutral-100 bg-white p-5 shadow-[0_3px_14px_rgba(0,0,0,0.025)] lg:col-span-7 dark:border-border dark:bg-card">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-extrabold leading-tight tracking-tight text-neutral-950 dark:text-foreground">
                {t("Tunai vs Non-Tunai", "Cash vs Non-Cash")}
              </h2>
              <p className="mt-0.5 text-[12.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                {usingMonthlyBuckets
                  ? t(
                      "Perbandingan omzet bulanan berdasarkan metode pembayaran",
                      "Monthly revenue comparison by payment method"
                    )
                  : usingHourlyBuckets
                    ? t(
                        "Perbandingan omzet per jam berdasarkan metode pembayaran",
                        "Hourly revenue comparison by payment method"
                      )
                    : t(
                        "Perbandingan omzet harian berdasarkan metode pembayaran",
                        "Daily revenue comparison by payment method"
                      )}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-3 pt-0.5 text-[11px] font-semibold text-neutral-600 dark:text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-[#93D900]" />
                {t("Tunai", "Cash")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-[#14B8A6]" />
                {t("Non-Tunai", "Non-Cash")}
              </span>
            </div>
          </div>
          {recapRows.length === 0 ? (
            <div className="flex h-[230px] items-center justify-center rounded-[16px] border border-dashed border-neutral-200 bg-neutral-50/50 text-[12.5px] font-medium text-neutral-500 dark:border-border dark:bg-muted/30 dark:text-muted-foreground">
              {t(
                "Belum ada data grafik pada periode ini",
                "No chart data for this period yet"
              )}
            </div>
          ) : (
            <ChartContainer
              config={localizedChartConfig}
              className="h-[230px] w-full"
            >
              <BarChart data={[...recapRows].reverse()}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.4} />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11, fill: "#737373" }}
                  tickFormatter={(val) =>
                    rpcSummary
                      ? formatReportBucketLabel(String(val), rpcSummary.bucket)
                      : new Date(val).toLocaleDateString(locale, {
                          day: "numeric",
                          month: "short",
                        })
                  }
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={48}
                  tick={{ fontSize: 11, fill: "#737373" }}
                  tickFormatter={(v) => `${Math.round(Number(v) / 1000000)}jt`}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(value, name) => (
                        <div className="flex w-full items-center justify-between gap-4">
                          <span className="text-muted-foreground">
                            {name === "cash"
                              ? t("Tunai", "Cash")
                              : t("Non-Tunai", "Non-Cash")}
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
          )}
        </div>

        <div className="rounded-[24px] border border-neutral-100 bg-white p-5 shadow-[0_3px_14px_rgba(0,0,0,0.025)] lg:col-span-5 dark:border-border dark:bg-card">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-extrabold leading-tight tracking-tight text-neutral-950 dark:text-foreground">
                {t("Metode Pembayaran", "Payment Methods")}
              </h2>
              <p className="mt-0.5 text-[12.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                {t(
                  "Rincian pemasukan pada periode terpilih",
                  "Revenue breakdown for the selected period"
                )}
              </p>
            </div>
            <WalletIcon className="mt-0.5 size-5 shrink-0 text-[#93D900] stroke-[2]" />
          </div>
          <div className="space-y-2.5">
            {paymentSummary.length === 0 ? (
              <div className="rounded-[16px] border border-dashed border-neutral-200 bg-neutral-50/50 px-4 py-8 text-center text-[12.5px] font-medium text-neutral-500 dark:border-border dark:bg-muted/30 dark:text-muted-foreground">
                {t(
                  "Belum ada transaksi pada periode ini",
                  "No transactions in this period yet"
                )}
              </div>
            ) : (
              paymentSummary.map((item) => (
                <div
                  key={item.method}
                  className="flex items-center justify-between gap-3 rounded-[16px] border border-neutral-100 bg-neutral-50/70 px-3.5 py-3 dark:border-border dark:bg-muted/40"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <PaymentMethodTile method={item.method} />
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-bold text-neutral-950 dark:text-foreground">
                        {item.method === "Tunai"
                          ? t("Tunai", "Cash")
                          : item.method}
                      </p>
                      <p className="text-[11.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                        {item.count.toLocaleString(locale)}{" "}
                        {t("transaksi", "transactions")}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[13.5px] font-extrabold text-neutral-950 tabular-nums dark:text-foreground">
                      {formatRupiah(item.amount)}
                    </p>
                    <span className="mt-0.5 inline-block rounded-full bg-[#F2FBE0] px-2 py-0.5 text-[10px] font-bold text-[#3F6212] tabular-nums dark:bg-lime-500/20 dark:text-lime-300">
                      {item.share}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Detail Rekap & Ekspor */}
      <div className="space-y-4 rounded-[24px] border border-neutral-100 bg-white p-5 shadow-[0_3px_14px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
        <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-[17px] font-extrabold leading-tight tracking-tight text-neutral-950 dark:text-foreground">
              {t("Detail Rekap & Ekspor", "Recap Details & Export")}
            </h2>
            <p className="mt-0.5 text-[12.5px] font-medium text-neutral-500 dark:text-muted-foreground">
              {products.filter((p) => !p.archived).length}{" "}
              {t(
                "produk aktif dalam rekap laporan",
                "active products in this report"
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleExportActiveCsv()}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-[14px] border border-neutral-200/80 bg-white px-3.5 text-[12.5px] font-semibold text-neutral-800 transition-colors hover:bg-neutral-50 active:scale-95 print:hidden dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-muted"
          >
            <DownloadIcon className="size-3.5" />
            <span>{t("Ekspor Tab Ini", "Export This Tab")}</span>
          </button>
        </div>

        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as "harian" | "produk" | "stok")}
        >
          <div
            role="tablist"
            aria-label={t("Tab detail laporan", "Report detail tabs")}
            className="grid w-full grid-cols-3 gap-1 rounded-[14px] bg-[#EEF1F4] p-1 dark:bg-muted"
          >
            {(
              [
                {
                  id: "harian",
                  label: usingMonthlyBuckets
                    ? t("Rekap Bulanan", "Monthly Recap")
                    : usingHourlyBuckets
                      ? t("Rekap Per Jam", "Hourly Recap")
                      : t("Rekap Harian", "Daily Recap"),
                },
                { id: "produk", label: t("Produk Terlaris", "Top Products") },
                {
                  id: "stok",
                  label: `${t("Mutasi", "Movements")} (${filteredStockMovements.length})`,
                },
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
                  <span className="truncate">{tab.label}</span>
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
                        ? t("Bulan", "Month")
                        : usingHourlyBuckets
                          ? t("Waktu", "Time")
                          : t("Tanggal", "Date")}
                    </TableHead>
                    <TableHead className="text-right">{t("Struk", "Receipts")}</TableHead>
                    <TableHead className="text-right">{t("Tunai", "Cash")}</TableHead>
                    <TableHead className="text-right">{t("Non-Tunai", "Non-Cash")}</TableHead>
                    <TableHead className="text-right">{t("Diskon", "Discount")}</TableHead>
                    <TableHead className="text-right">{t("Pajak", "Tax")}</TableHead>
                    <TableHead className="text-right">{t("Total Bersih", "Net Total")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recapRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="py-10 text-center text-[12.5px] font-medium text-muted-foreground"
                      >
                        {t(
                          "Belum ada data rekap pada periode ini.",
                          "No recap data for this period yet."
                        )}
                      </TableCell>
                    </TableRow>
                  ) : (
                    recapRows.map((row) => (
                      <TableRow key={row.date}>
                        <TableCell className="font-medium tabular-nums whitespace-nowrap">
                          {rpcSummary
                            ? formatReportBucketDate(row.date, rpcSummary.bucket)
                            : new Date(row.date).toLocaleDateString(locale, {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {row.transactions.toLocaleString(locale)}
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
                    ))
                  )}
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
                    <TableHead>{t("Produk", "Product")}</TableHead>
                    <TableHead>{t("Kategori", "Category")}</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">{t("Omzet", "Revenue")}</TableHead>
                    <TableHead className="text-right">{t("HPP", "COGS")}</TableHead>
                    <TableHead className="text-right">{t("Est. Laba", "Est. Profit")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {topProducts.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="py-10 text-center text-[12.5px] font-medium text-muted-foreground"
                      >
                        {t(
                          "Belum ada data produk terjual pada periode ini.",
                          "No product sales data for this period yet."
                        )}
                      </TableCell>
                    </TableRow>
                  ) : (
                    topProducts.map((p, idx) => (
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
                        <TableCell className="text-right text-muted-foreground tabular-nums whitespace-nowrap">
                          {formatRupiah(p.estimatedCost)}
                        </TableCell>
                        <TableCell className="text-right font-bold text-emerald-600 tabular-nums whitespace-nowrap dark:text-emerald-400">
                          {formatRupiah(p.estimatedProfit)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          <TabsContent value="stok" className="pt-3">
            <div className="overflow-x-auto rounded-[16px] border border-neutral-100 dark:border-border">
              <Table>
                <TableHeader className="bg-neutral-50/80 dark:bg-muted/40">
                  <TableRow>
                    <TableHead>{t("Waktu", "Time")}</TableHead>
                    <TableHead>{t("Produk", "Product")}</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>{t("Jenis", "Type")}</TableHead>
                    <TableHead className="text-right">{t("Perubahan", "Change")}</TableHead>
                    <TableHead className="text-right">{t("Stok Akhir", "After Stock")}</TableHead>
                    <TableHead>{t("Catatan", "Note")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStockMovements.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="py-10 text-center text-[12.5px] font-medium text-muted-foreground"
                      >
                        {t(
                          "Belum ada mutasi stok pada periode ini.",
                          "No stock movements for this period yet."
                        )}
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredStockMovements.map((m) => (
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
                        <TableCell
                          className={cn(
                            "text-right font-bold tabular-nums",
                            m.delta > 0
                              ? "text-emerald-600 dark:text-emerald-400"
                              : m.delta < 0
                                ? "text-rose-600 dark:text-rose-400"
                                : ""
                          )}
                        >
                          {m.delta > 0 ? `+${m.delta}` : m.delta}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {m.afterStock}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                          {m.note}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
