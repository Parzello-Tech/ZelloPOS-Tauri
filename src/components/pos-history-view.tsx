"use client"

import * as React from "react"
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Separator } from "@/components/ui/separator"
import { formatRupiah, type PosProduct } from "@/lib/pos-catalog"
import { cn } from "@/lib/utils"
import {
  ArrowDownWideNarrowIcon,
  ArrowUpNarrowWideIcon,
  BoxIcon,
  CalendarIcon,
  ChartNoAxesCombinedIcon,
  CrownIcon,
  PresentationIcon,
  PrinterIcon,
  ReceiptTextIcon,
  SearchIcon,
  TrendingUpIcon,
  XIcon,
} from "lucide-react"

type HistoryTab = "list" | "analytics"
type DateFilter = "semua" | "hari_ini" | "kemarin" | "custom"
type AnalyticsPeriod = "hari_ini" | "minggu_ini" | "bulan_ini" | "semua"

interface TransactionItem {
  name: string
  qty: number
  price: number
}

interface TransactionRecord {
  id: string
  dateKey: string // YYYY-MM-DD
  dateLabel: string // e.g. "30 OCT 2026"
  time: string
  method: "QRIS" | "Tunai" | "Kartu"
  amount: number
  status: "BERHASIL" | "REFUND" | "VOID"
  cashier: string
  items: TransactionItem[]
}

const SAMPLE_TRANSACTIONS: TransactionRecord[] = [
  {
    id: "#14A59583",
    dateKey: "2026-12-19",
    dateLabel: "19 DEC 2026",
    time: "21:49",
    method: "QRIS",
    amount: 45000,
    status: "BERHASIL",
    cashier: "Kasir Utama",
    items: [
      { name: "Kopi Susu Gula Aren", qty: 1, price: 22000 },
      { name: "Croissant Butter", qty: 1, price: 23000 },
    ],
  },
  {
    id: "#8B312C09",
    dateKey: "2026-12-19",
    dateLabel: "19 DEC 2026",
    time: "18:22",
    method: "Tunai",
    amount: 64000,
    status: "BERHASIL",
    cashier: "Kasir Utama",
    items: [
      { name: "Nasi Goreng Spesial", qty: 2, price: 32000 },
    ],
  },
  {
    id: "#1A936E41",
    dateKey: "2026-12-18",
    dateLabel: "18 DEC 2026",
    time: "20:14",
    method: "Tunai",
    amount: 30000,
    status: "BERHASIL",
    cashier: "Kasir Utama",
    items: [{ name: "Matcha Latte", qty: 1, price: 30000 }],
  },
  {
    id: "#B0B1D25",
    dateKey: "2026-12-17",
    dateLabel: "17 DEC 2026",
    time: "15:18",
    method: "Tunai",
    amount: 25000,
    status: "BERHASIL",
    cashier: "Kasir Utama",
    items: [{ name: "Teh Tarik", qty: 1, price: 25000 }],
  },
  {
    id: "#7C44F901",
    dateKey: "2026-12-15",
    dateLabel: "15 DEC 2026",
    time: "12:05",
    method: "QRIS",
    amount: 88000,
    status: "BERHASIL",
    cashier: "Kasir Utama",
    items: [
      { name: "Kopi Susu Gula Aren", qty: 2, price: 22000 },
      { name: "Rice Bowl Teriyaki", qty: 1, price: 44000 },
    ],
  },
  {
    id: "#5D90E112",
    dateKey: "2026-12-12",
    dateLabel: "12 DEC 2026",
    time: "14:40",
    method: "Kartu",
    amount: 112000,
    status: "BERHASIL",
    cashier: "Kasir Utama",
    items: [
      { name: "Paket Sarapan", qty: 2, price: 56000 },
    ],
  },
  {
    id: "#2F18A730",
    dateKey: "2026-12-08",
    dateLabel: "08 DEC 2026",
    time: "09:30",
    method: "Tunai",
    amount: 18000,
    status: "REFUND",
    cashier: "Kasir Utama",
    items: [{ name: "Americano", qty: 1, price: 18000 }],
  },
  {
    id: "#9E71B445",
    dateKey: "2026-11-30",
    dateLabel: "30 NOV 2026",
    time: "17:12",
    method: "QRIS",
    amount: 54000,
    status: "BERHASIL",
    cashier: "Kasir Utama",
    items: [
      { name: "Kentang Goreng", qty: 2, price: 27000 },
    ],
  },
]

const ANALYTICS_DATA: Record<
  AnalyticsPeriod,
  {
    subtitle: string
    points: { label: string; value: number }[]
  }
> = {
  hari_ini: {
    subtitle: "HARIAN",
    points: [
      { label: "08:00", value: 45000 },
      { label: "10:00", value: 120000 },
      { label: "12:00", value: 185000 },
      { label: "14:00", value: 92000 },
      { label: "16:00", value: 64000 },
      { label: "18:00", value: 110000 },
    ],
  },
  minggu_ini: {
    subtitle: "MINGGUAN",
    points: [
      { label: "Sen", value: 180000 },
      { label: "Sel", value: 340000 },
      { label: "Rab", value: 495000 },
      { label: "Kam", value: 210000 },
      { label: "Jum", value: 140000 },
      { label: "Sab", value: 175000 },
      { label: "Min", value: 230000 },
    ],
  },
  bulan_ini: {
    subtitle: "MINGGUAN",
    points: [
      { label: "M1", value: 320000 },
      { label: "M2", value: 640000 },
      { label: "M3", value: 280000 },
      { label: "M4", value: 420000 },
    ],
  },
  semua: {
    subtitle: "BULANAN",
    points: [
      { label: "Apr 26", value: 420000 },
      { label: "May 26", value: 960000 },
      { label: "Jun 26", value: 190000 },
      { label: "Aug 26", value: 68000 },
      { label: "Sep 26", value: 64000 },
      { label: "Oct 26", value: 210000 },
    ],
  },
}

export function PosHistoryView({ products }: { products: PosProduct[] }) {
  const [activeTab, setActiveTab] = React.useState<HistoryTab>("list")
  const [searchQuery, setSearchQuery] = React.useState("")
  const [methodFilter, setMethodFilter] = React.useState<string>("Semua")
  const [sortDesc, setSortDesc] = React.useState(true)
  const [dateFilter, setDateFilter] = React.useState<DateFilter>("semua")
  const [customDate, setCustomDate] = React.useState("")
  const [pageSize, setPageSize] = React.useState(20)
  const [currentPage, setCurrentPage] = React.useState(1)
  const [analyticsPeriod, setAnalyticsPeriod] =
    React.useState<AnalyticsPeriod>("semua")
  const [selectedTx, setSelectedTx] = React.useState<TransactionRecord | null>(
    null
  )

  const filteredTransactions = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = SAMPLE_TRANSACTIONS.filter((tx) => {
      if (methodFilter !== "Semua" && tx.method !== methodFilter) return false
      if (dateFilter === "hari_ini" && tx.dateKey !== "2026-12-19") return false
      if (dateFilter === "kemarin" && tx.dateKey !== "2026-12-18") return false
      if (dateFilter === "custom" && customDate && tx.dateKey !== customDate) {
        return false
      }
      if (!q) return true
      return (
        tx.id.toLowerCase().includes(q) ||
        tx.method.toLowerCase().includes(q) ||
        tx.items.some((item) => item.name.toLowerCase().includes(q))
      )
    })

    return [...list].sort((a, b) => {
      const keyA = `${a.dateKey} ${a.time}`
      const keyB = `${b.dateKey} ${b.time}`
      return sortDesc ? keyB.localeCompare(keyA) : keyA.localeCompare(keyB)
    })
  }, [searchQuery, methodFilter, dateFilter, customDate, sortDesc])

  const totalPages = Math.max(
    1,
    Math.ceil(filteredTransactions.length / pageSize)
  )
  const safePage = Math.min(currentPage, totalPages)
  const paginatedTransactions = React.useMemo(() => {
    const start = (safePage - 1) * pageSize
    return filteredTransactions.slice(start, start + pageSize)
  }, [filteredTransactions, safePage, pageSize])

  const groupedByDate = React.useMemo(() => {
    const groups: { dateLabel: string; items: TransactionRecord[] }[] = []
    for (const tx of paginatedTransactions) {
      const last = groups[groups.length - 1]
      if (last && last.dateLabel === tx.dateLabel) {
        last.items.push(tx)
      } else {
        groups.push({ dateLabel: tx.dateLabel, items: [tx] })
      }
    }
    return groups
  }, [paginatedTransactions])

  const totalOmzet = React.useMemo(
    () =>
      filteredTransactions
        .filter((tx) => tx.status === "BERHASIL")
        .reduce((sum, tx) => sum + tx.amount, 0),
    [filteredTransactions]
  )

  const topProducts = React.useMemo(() => {
    const active = products.filter((p) => !p.archived).slice(0, 5)
    const soldPresets = [65, 44, 17, 13, 9]
    return active.map((product, idx) => ({
      id: product.id,
      rank: String(idx + 1).padStart(2, "0"),
      name: product.name,
      sku: product.sku,
      image: product.image,
      sold: soldPresets[idx] ?? 5,
    }))
  }, [products])

  const analytics = ANALYTICS_DATA[analyticsPeriod]

  return (
    <div className="flex flex-col gap-4 px-4 lg:px-6">
      {/* Top Segmented Tab Switcher */}
      <div
        role="tablist"
        aria-label="Tab riwayat dan analitik"
        className="grid grid-cols-2 gap-1 rounded-[18px] bg-[#F2F3F4] p-1 dark:bg-muted"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "list"}
          onClick={() => setActiveTab("list")}
          className={cn(
            "flex h-11 items-center justify-center gap-2 rounded-[14px] text-[13.5px] transition-all active:scale-[0.98]",
            activeTab === "list"
              ? "bg-white font-bold text-neutral-950 shadow-[0_2px_10px_rgba(0,0,0,0.06)] dark:bg-card dark:text-foreground"
              : "font-semibold text-neutral-500 hover:text-neutral-900 dark:text-muted-foreground"
          )}
        >
          <ReceiptTextIcon
            className={cn(
              "size-4",
              activeTab === "list" ? "text-[#8CD600]" : "text-neutral-400"
            )}
          />
          <span>Daftar Transaksi</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "analytics"}
          onClick={() => setActiveTab("analytics")}
          className={cn(
            "flex h-11 items-center justify-center gap-2 rounded-[14px] text-[13.5px] transition-all active:scale-[0.98]",
            activeTab === "analytics"
              ? "bg-white font-bold text-neutral-950 shadow-[0_2px_10px_rgba(0,0,0,0.06)] dark:bg-card dark:text-foreground"
              : "font-semibold text-neutral-500 hover:text-neutral-900 dark:text-muted-foreground"
          )}
        >
          <ChartNoAxesCombinedIcon
            className={cn(
              "size-4",
              activeTab === "analytics" ? "text-[#8CD600]" : "text-neutral-400"
            )}
          />
          <span>Tren &amp; Terlaris</span>
        </button>
      </div>

      {activeTab === "list" ? (
        <>
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-[20px] border border-neutral-100 bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
              <p className="text-[11px] font-bold tracking-[0.1em] text-neutral-500 uppercase dark:text-muted-foreground">
                Omzet
              </p>
              <p className="mt-1.5 text-[21px] font-extrabold leading-tight tracking-tight text-neutral-950 tabular-nums dark:text-foreground">
                {formatRupiah(totalOmzet)}
              </p>
              <div className="mt-2.5 h-1 w-7 rounded-full bg-[#9DE100]" />
            </div>

            <div className="rounded-[20px] border border-neutral-100 bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
              <p className="text-[11px] font-bold tracking-[0.1em] text-neutral-500 uppercase dark:text-muted-foreground">
                Transaksi
              </p>
              <p className="mt-1.5 text-[21px] font-extrabold leading-tight tracking-tight text-neutral-950 tabular-nums dark:text-foreground">
                {filteredTransactions.length}
              </p>
              <div className="mt-2.5 h-1 w-7 rounded-full bg-[#3B82F6]" />
            </div>
          </div>

          {/* Search + Method Filter + Sort */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-neutral-400" />
              <Input
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  setCurrentPage(1)
                }}
                placeholder="Cari transaksi..."
                className="h-11 rounded-[14px] border-neutral-200/80 bg-white pl-10 text-sm dark:border-border dark:bg-card"
              />
            </div>

            <Select
              value={methodFilter}
              onValueChange={(val) => {
                if (val) {
                  setMethodFilter(val)
                  setCurrentPage(1)
                }
              }}
            >
              <SelectTrigger className="h-11 w-[108px] shrink-0 rounded-[14px] border-neutral-200/80 bg-white text-[13px] font-semibold dark:border-border dark:bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Semua">Semua</SelectItem>
                <SelectItem value="QRIS">QRIS</SelectItem>
                <SelectItem value="Tunai">Tunai</SelectItem>
                <SelectItem value="Kartu">Kartu</SelectItem>
              </SelectContent>
            </Select>

            <button
              type="button"
              onClick={() => setSortDesc((prev) => !prev)}
              aria-label="Urutkan transaksi"
              className="flex size-11 shrink-0 items-center justify-center rounded-[14px] border border-neutral-200/80 bg-white text-[#8CD600] transition-colors hover:bg-[#F5FDE6] active:scale-95 dark:border-border dark:bg-card"
            >
              {sortDesc ? (
                <ArrowDownWideNarrowIcon className="size-4.5 stroke-[2.2]" />
              ) : (
                <ArrowUpNarrowWideIcon className="size-4.5 stroke-[2.2]" />
              )}
            </button>
          </div>

          {/* Date Quick Filter Chips */}
          <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0">
            {[
              { id: "semua", label: "Semua" },
              { id: "hari_ini", label: "Hari Ini" },
              { id: "kemarin", label: "Kemarin" },
            ].map((chip) => {
              const isActive = dateFilter === chip.id
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => {
                    setDateFilter(chip.id as DateFilter)
                    setCurrentPage(1)
                  }}
                  className={cn(
                    "h-10 shrink-0 rounded-[12px] px-4 text-[13px] font-semibold whitespace-nowrap transition-all active:scale-95",
                    isActive
                      ? "bg-neutral-950 text-white dark:bg-foreground dark:text-background"
                      : "border border-neutral-200/80 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-muted-foreground"
                  )}
                >
                  {chip.label}
                </button>
              )
            })}
            <label
              className={cn(
                "relative flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-[12px] border px-3.5 text-[13px] font-semibold whitespace-nowrap transition-colors",
                dateFilter === "custom"
                  ? "border-neutral-950 bg-neutral-950 text-white dark:border-foreground dark:bg-foreground dark:text-background"
                  : "border-neutral-200/80 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-muted-foreground"
              )}
            >
              <CalendarIcon className="size-3.5" />
              <span>{customDate ? customDate : "Pilih Tanggal"}</span>
              <input
                type="date"
                value={customDate}
                onChange={(e) => {
                  setCustomDate(e.target.value)
                  setDateFilter(e.target.value ? "custom" : "semua")
                  setCurrentPage(1)
                }}
                className="sr-only"
              />
            </label>
          </div>

          {/* Count + Page Controls Row */}
          <div className="flex items-center justify-between pt-1 text-[12.5px] font-semibold text-neutral-600 dark:text-muted-foreground">
            <span className="tabular-nums">
              {paginatedTransactions.length} / {filteredTransactions.length} data
            </span>
            <div className="flex items-center gap-2">
              <Select
                value={String(pageSize)}
                onValueChange={(val) => {
                  if (val) {
                    setPageSize(Number(val))
                    setCurrentPage(1)
                  }
                }}
              >
                <SelectTrigger className="h-8 w-[84px] rounded-full border-neutral-200/80 bg-white px-2.5 text-[12px] font-semibold dark:border-border dark:bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">10/hal</SelectItem>
                  <SelectItem value="20">20/hal</SelectItem>
                  <SelectItem value="50">50/hal</SelectItem>
                </SelectContent>
              </Select>
              <button
                type="button"
                onClick={() =>
                  setCurrentPage((p) => (p >= totalPages ? 1 : p + 1))
                }
                className="h-8 rounded-full border border-[#D4F08F] bg-[#F2FBE0] px-3 text-[12px] font-bold text-[#6BA600] transition-colors active:scale-95 dark:border-lime-500/30 dark:bg-lime-500/15 dark:text-lime-300"
              >
                Hal {safePage}
              </button>
            </div>
          </div>

          {/* Grouped Transactions List */}
          {groupedByDate.length === 0 ? (
            <div className="rounded-[20px] border border-dashed py-12 text-center text-sm text-muted-foreground">
              Tidak ada transaksi yang cocok.
            </div>
          ) : (
            <div className="space-y-4 pb-2">
              {groupedByDate.map((group) => (
                <div key={group.dateLabel} className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-[11px] font-bold tracking-[0.14em] text-neutral-500 uppercase dark:text-muted-foreground">
                      {group.dateLabel}
                    </span>
                    <span className="rounded-full border border-neutral-200/80 bg-white px-2.5 py-0.5 text-[11px] font-medium text-neutral-600 dark:border-border dark:bg-card dark:text-muted-foreground">
                      {group.items.length} transaksi
                    </span>
                  </div>

                  <div className="divide-y divide-neutral-100 rounded-[20px] border border-neutral-100 bg-white shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:divide-border dark:border-border dark:bg-card">
                    {group.items.map((tx) => (
                      <button
                        key={tx.id}
                        type="button"
                        onClick={() => setSelectedTx(tx)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors first:rounded-t-[20px] last:rounded-b-[20px] hover:bg-neutral-50/70 active:bg-neutral-100/70 dark:hover:bg-accent/50"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[15px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                            {tx.id}
                          </p>
                          <p className="mt-0.5 text-[12.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                            {tx.time} &bull; {tx.method}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-[15px] font-extrabold tracking-tight text-neutral-950 tabular-nums dark:text-foreground">
                            {formatRupiah(tx.amount)}
                          </p>
                          <p
                            className={cn(
                              "mt-0.5 text-[10.5px] font-extrabold tracking-[0.08em] uppercase",
                              tx.status === "BERHASIL"
                                ? "text-[#92D800]"
                                : tx.status === "REFUND"
                                  ? "text-amber-500"
                                  : "text-red-500"
                            )}
                          >
                            {tx.status}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          {/* Period Filter */}
          <div
            role="tablist"
            aria-label="Filter periode analitik"
            className="grid grid-cols-4 gap-1 rounded-[18px] bg-[#F2F3F4] p-1 dark:bg-muted"
          >
            {[
              { id: "hari_ini", label: "Hari Ini" },
              { id: "minggu_ini", label: "Minggu Ini" },
              { id: "bulan_ini", label: "Bulan Ini" },
              { id: "semua", label: "Semua" },
            ].map((option) => {
              const isActive = analyticsPeriod === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() =>
                    setAnalyticsPeriod(option.id as AnalyticsPeriod)
                  }
                  className={cn(
                    "h-10 rounded-[13px] px-1 text-[13px] transition-all active:scale-[0.98]",
                    isActive
                      ? "bg-white font-bold text-neutral-950 shadow-[0_2px_10px_rgba(0,0,0,0.06)] dark:bg-card dark:text-foreground"
                      : "font-medium text-neutral-500 hover:text-neutral-900 dark:text-muted-foreground"
                  )}
                >
                  {option.label}
                </button>
              )
            })}
          </div>

          {/* Tren Penjualan Card */}
          <div className="rounded-[24px] border border-neutral-100 bg-white p-5 shadow-[0_3px_14px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-[#A3E60D] text-white shadow-[0_4px_12px_rgba(163,230,13,0.3)]">
                  <PresentationIcon className="size-5 stroke-[2.2]" />
                </div>
                <div>
                  <h3 className="text-[17px] font-extrabold leading-tight tracking-tight text-neutral-950 dark:text-foreground">
                    Tren Penjualan
                  </h3>
                  <p className="mt-0.5 text-[11px] font-bold tracking-[0.14em] text-neutral-400 uppercase dark:text-muted-foreground">
                    {analytics.subtitle}
                  </p>
                </div>
              </div>
              <TrendingUpIcon className="size-5 shrink-0 text-[#93D900] stroke-[2.2]" />
            </div>

            <div className="mt-5 h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={analytics.points}
                  margin={{ top: 14, right: 12, left: 12, bottom: 4 }}
                >
                  <defs>
                    <linearGradient
                      id="historyTrendGrad"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#93D900"
                        stopOpacity={0.22}
                      />
                      <stop
                        offset="100%"
                        stopColor="#93D900"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#737373", fontSize: 11 }}
                    dy={6}
                  />
                  <Tooltip
                    cursor={{
                      stroke: "#93D900",
                      strokeWidth: 1,
                      strokeDasharray: "3 3",
                    }}
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null
                      const val = Number(payload[0].value ?? 0)
                      return (
                        <div className="rounded-xl border border-neutral-100 bg-white px-3 py-2 text-xs shadow-md dark:border-border dark:bg-popover">
                          <div className="font-medium text-neutral-500">
                            {label}
                          </div>
                          <div className="mt-0.5 text-sm font-bold text-neutral-950 tabular-nums dark:text-foreground">
                            {formatRupiah(val)}
                          </div>
                        </div>
                      )
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#93D900"
                    strokeWidth={3.2}
                    fill="url(#historyTrendGrad)"
                    dot={{
                      r: 4.5,
                      fill: "#ffffff",
                      stroke: "#93D900",
                      strokeWidth: 2.5,
                    }}
                    activeDot={{
                      r: 6,
                      fill: "#93D900",
                      stroke: "#ffffff",
                      strokeWidth: 2,
                    }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Produk Terlaris Card */}
          <div className="rounded-[24px] border border-neutral-100 bg-white p-5 shadow-[0_3px_14px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[17px] font-extrabold leading-tight tracking-tight text-neutral-950 dark:text-foreground">
                  Produk Terlaris
                </h3>
                <p className="mt-0.5 text-[12.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                  Volume penjualan tertinggi
                </p>
              </div>
              <CrownIcon className="mt-0.5 size-5 shrink-0 text-[#93D900] stroke-[2]" />
            </div>

            <div className="divide-y divide-neutral-100 dark:divide-border">
              {topProducts.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <span
                    className={cn(
                      "w-6 shrink-0 text-[13px] font-extrabold tabular-nums",
                      idx === 0 ? "text-[#93D900]" : "text-neutral-400"
                    )}
                  >
                    {item.rank}
                  </span>
                  <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-neutral-100 dark:bg-muted">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <BoxIcon className="size-5 text-neutral-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-bold text-neutral-950 dark:text-foreground">
                      {item.name}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-neutral-400">
                      {item.sku}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[16px] font-extrabold leading-none text-neutral-950 tabular-nums dark:text-foreground">
                      {item.sold}
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-neutral-500">
                      terjual
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Drawer Detail Struk */}
      <Drawer
        open={Boolean(selectedTx)}
        onOpenChange={(open) => {
          if (!open) setSelectedTx(null)
        }}
      >
        <DrawerContent className="sm:mx-auto sm:max-w-md sm:border-x">
          {selectedTx && (
            <>
              <DrawerHeader className="flex flex-row items-center justify-between px-4 pt-3 pb-2">
                <DrawerTitle className="text-[17px] font-extrabold tracking-tight">
                  {selectedTx.id}
                </DrawerTitle>
                <DrawerClose
                  aria-label="Tutup"
                  className="flex size-8 items-center justify-center rounded-full bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-muted dark:text-foreground"
                >
                  <XIcon className="size-4" />
                </DrawerClose>
              </DrawerHeader>
              <div className="space-y-3 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    {selectedTx.dateLabel} &bull; {selectedTx.time}
                  </span>
                  <span className="font-bold text-[#8CD600]">
                    {selectedTx.status}
                  </span>
                </div>
                <Separator />
                <div className="space-y-2 text-sm">
                  {selectedTx.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="truncate">
                        {item.qty}× {item.name}
                      </span>
                      <span className="font-semibold tabular-nums">
                        {formatRupiah(item.qty * item.price)}
                      </span>
                    </div>
                  ))}
                </div>
                <Separator />
                <div className="flex items-center justify-between text-base font-extrabold">
                  <span>Total ({selectedTx.method})</span>
                  <span className="tabular-nums">
                    {formatRupiah(selectedTx.amount)}
                  </span>
                </div>
                <Button
                  type="button"
                  onClick={() => toast.success(`Struk ${selectedTx.id} dicetak`)}
                  className="h-11 w-full rounded-full bg-[#A3E60D] font-bold text-neutral-950 hover:bg-[#95D60A]"
                >
                  <PrinterIcon className="size-4" />
                  Cetak Ulang Struk
                </Button>
              </div>
            </>
          )}
        </DrawerContent>
      </Drawer>
    </div>
  )
}
