import * as React from "react"
import { CachedImage } from "@/components/cached-image"
import { PageAppBar } from "@/components/page-app-bar"
import { ProBadge } from "@/components/pos-pro-gate"
import { toast } from "sonner"
import { DownloadIcon, LockIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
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
import { useI18n } from "@/hooks/use-app-lang"
import { registerBackHandler } from "@/lib/back-handler"
import {
  UNCATEGORIZED_CATEGORY,
  formatRupiah,
  type PosProduct,
  type PosStockMovement,
} from "@/lib/pos-catalog"
import { cn } from "@/lib/utils"
import {
  ArrowDownLeftIcon,
  ArrowRightIcon,
  ArrowUpDownIcon,
  ArrowUpRightIcon,
  BoxIcon,
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PackageSearchIcon,
  RotateCcwIcon,
  SearchIcon,
  ShoppingBagIcon,
  XIcon,
} from "lucide-react"

type MutationFilter = "all" | "sale" | "in" | "out"
type PeriodFilter = "all" | "today" | "yesterday" | "7d" | "30d" | "range"
type MutationSortMode =
  | "newest"
  | "oldest"
  | "product_asc"
  | "product_desc"
  | "type_asc"
  | "type_desc"
  | "largest"
  | "smallest"

function getMovementCategoryLabel(
  movement: PosStockMovement,
  t: (idText: string, enText: string) => string
): string {
  const cat = classifyMovement(movement)
  if (cat === "sale") return t("Penjualan", "Sales")
  if (cat === "in") return t("Stok Masuk", "Stock In")
  return t("Stok Keluar", "Stock Out")
}

function classifyMovement(movement: PosStockMovement): "sale" | "in" | "out" {
  if (movement.type === "Penjualan") return "sale"
  if (movement.delta >= 0) return "in"
  return "out"
}

function movementSourceLabel(
  movement: PosStockMovement,
  t: (idText: string, enText: string) => string
): string {
  if (movement.type === "Penjualan") return t("Kasir", "Cashier")
  if (movement.note?.trim()) return movement.note.trim()
  return movement.type
}

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function parseMovementMeta(
  rawTimestamp: string,
  locale: string,
  t: (idText: string, enText: string) => string
): {
  dateKey: string
  dateLabel: string
  timeLabel: string
  epochMs: number
} {
  const parsed = new Date(rawTimestamp)
  if (Number.isNaN(parsed.getTime())) {
    const now = new Date()
    const todayKey = toLocalDateKey(now)
    return {
      dateKey: todayKey,
      dateLabel: t("Tanggal Tidak Tercatat", "Date Not Recorded"),
      timeLabel: rawTimestamp || "--:--",
      epochMs: 0,
    }
  }
  const today = new Date()
  const todayKey = toLocalDateKey(today)
  const yesterdayKey = toLocalDateKey(new Date(today.getTime() - 86400000))
  const dateKey = toLocalDateKey(parsed)
  const formattedDate = parsed.toLocaleDateString(locale, {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  })
  const dateLabel =
    dateKey === todayKey
      ? `${t("Hari Ini", "Today")}, ${parsed.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" })}`
      : dateKey === yesterdayKey
        ? `${t("Kemarin", "Yesterday")}, ${parsed.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" })}`
        : formattedDate
  const timeLabel = parsed.toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
  })
  return { dateKey, dateLabel, timeLabel, epochMs: parsed.getTime() }
}

export function PosStockMutationView({
  products,
  stockMovements,
  canExportCsv = true,
  onOpenSubscription,
  onBack,
}: {
  products: PosProduct[]
  setProducts: React.Dispatch<React.SetStateAction<PosProduct[]>>
  stockMovements: PosStockMovement[]
  setStockMovements: React.Dispatch<React.SetStateAction<PosStockMovement[]>>
  canExportCsv?: boolean
  onOpenSubscription?: () => void
  onBack?: () => void
}) {
  const { t, locale, isEn } = useI18n()
  const [searchQuery, setSearchQuery] = React.useState("")
  const [typeFilter, setTypeFilter] = React.useState<MutationFilter>("all")
  const [periodFilter, setPeriodFilter] = React.useState<PeriodFilter>("all")
  const [rangeStart, setRangeStart] = React.useState("")
  const [rangeEnd, setRangeEnd] = React.useState("")
  const [sortMode, setSortMode] = React.useState<MutationSortMode>("newest")
  const [pageSize, setPageSize] = React.useState<number>(50)
  const [currentPage, setCurrentPage] = React.useState<number>(1)
  const [pageInputValue, setPageInputValue] = React.useState<string>("1")
  const [selectedMovement, setSelectedMovement] = React.useState<{
    movement: PosStockMovement
    dateLabel: string
    timeLabel: string
  } | null>(null)

  React.useEffect(() => {
    return registerBackHandler(() => {
      if (selectedMovement) {
        setSelectedMovement(null)
        return true
      }
      return false
    })
  }, [selectedMovement])

  const selectedProduct = React.useMemo(() => {
    if (!selectedMovement) return null
    return (
      products.find((p) => p.id === selectedMovement.movement.productId) ??
      products.find(
        (p) =>
          selectedMovement.movement.sku &&
          p.sku === selectedMovement.movement.sku
      ) ??
      null
    )
  }, [selectedMovement, products])

  const counts = React.useMemo(() => {
    let sale = 0
    let incoming = 0
    let outgoing = 0
    for (const m of stockMovements) {
      const cat = classifyMovement(m)
      if (cat === "sale") sale += 1
      else if (cat === "in") incoming += 1
      else outgoing += 1
    }
    return {
      all: stockMovements.length,
      sale,
      in: incoming,
      out: outgoing,
    }
  }, [stockMovements])

  const filteredMovements = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const now = new Date()
    const todayKey = toLocalDateKey(now)
    const yesterdayKey = toLocalDateKey(new Date(now.getTime() - 86400000))
    const sevenDaysAgoKey = toLocalDateKey(
      new Date(now.getTime() - 6 * 86400000)
    )
    const thirtyDaysAgoKey = toLocalDateKey(
      new Date(now.getTime() - 29 * 86400000)
    )

    const indexed = stockMovements.map((m, idx) => {
      const meta = parseMovementMeta(m.timestamp, locale, t)
      return {
        movement: { ...m, timestamp: meta.timeLabel },
        dateKey: meta.dateKey,
        dateLabel: meta.dateLabel,
        epochMs: meta.epochMs,
        order: idx,
      }
    })

    const list = indexed.filter(({ movement, dateKey }) => {
      const cat = classifyMovement(movement)
      if (typeFilter !== "all" && cat !== typeFilter) return false
      if (periodFilter === "today" && dateKey !== todayKey) return false
      if (periodFilter === "yesterday" && dateKey !== yesterdayKey) return false
      if (periodFilter === "7d" && dateKey < sevenDaysAgoKey) return false
      if (periodFilter === "30d" && dateKey < thirtyDaysAgoKey) return false
      if (periodFilter === "range") {
        if (rangeStart && dateKey < rangeStart) return false
        if (rangeEnd && dateKey > rangeEnd) return false
      }
      if (!q) return true
      return (
        movement.productName.toLowerCase().includes(q) ||
        movement.sku.toLowerCase().includes(q) ||
        movement.type.toLowerCase().includes(q) ||
        (movement.note ?? "").toLowerCase().includes(q)
      )
    })

    if (sortMode === "oldest") {
      return [...list].sort((a, b) => a.epochMs - b.epochMs)
    }
    if (sortMode === "product_asc") {
      return [...list].sort((a, b) => {
        const cmp = a.movement.productName.localeCompare(
          b.movement.productName,
          isEn ? "en" : "id"
        )
        return cmp !== 0 ? cmp : b.epochMs - a.epochMs
      })
    }
    if (sortMode === "product_desc") {
      return [...list].sort((a, b) => {
        const cmp = b.movement.productName.localeCompare(
          a.movement.productName,
          isEn ? "en" : "id"
        )
        return cmp !== 0 ? cmp : b.epochMs - a.epochMs
      })
    }
    if (sortMode === "type_asc") {
      return [...list].sort((a, b) => {
        const cmp = getMovementCategoryLabel(a.movement, t).localeCompare(
          getMovementCategoryLabel(b.movement, t),
          isEn ? "en" : "id"
        )
        return cmp !== 0 ? cmp : b.epochMs - a.epochMs
      })
    }
    if (sortMode === "type_desc") {
      return [...list].sort((a, b) => {
        const cmp = getMovementCategoryLabel(b.movement, t).localeCompare(
          getMovementCategoryLabel(a.movement, t),
          isEn ? "en" : "id"
        )
        return cmp !== 0 ? cmp : b.epochMs - a.epochMs
      })
    }
    if (sortMode === "largest") {
      return [...list].sort(
        (a, b) => Math.abs(b.movement.delta) - Math.abs(a.movement.delta)
      )
    }
    if (sortMode === "smallest") {
      return [...list].sort(
        (a, b) => Math.abs(a.movement.delta) - Math.abs(b.movement.delta)
      )
    }
    return [...list].sort((a, b) => b.epochMs - a.epochMs)
  }, [
    stockMovements,
    searchQuery,
    typeFilter,
    periodFilter,
    rangeStart,
    rangeEnd,
    sortMode,
    locale,
    isEn,
    t,
  ])

  const sortLabel =
    sortMode === "newest"
      ? t("Terbaru", "Newest")
      : sortMode === "oldest"
        ? t("Terlama", "Oldest")
        : sortMode === "product_asc"
          ? t("Produk A-Z", "Product A-Z")
          : sortMode === "product_desc"
            ? t("Produk Z-A", "Product Z-A")
            : sortMode === "type_asc"
              ? t("Jenis A-Z", "Type A-Z")
              : sortMode === "type_desc"
                ? t("Jenis Z-A", "Type Z-A")
                : sortMode === "largest"
                  ? t("Terbesar", "Largest")
                  : t("Terkecil", "Smallest")

  React.useEffect(() => {
    setCurrentPage(1)
  }, [
    searchQuery,
    typeFilter,
    periodFilter,
    rangeStart,
    rangeEnd,
    sortMode,
    pageSize,
  ])

  const totalPages = Math.max(1, Math.ceil(filteredMovements.length / pageSize))
  const safePage = Math.min(currentPage, totalPages)

  React.useEffect(() => {
    setPageInputValue(String(safePage))
  }, [safePage])

  const commitPageJump = () => {
    const parsed = Number(pageInputValue)
    if (!Number.isFinite(parsed) || parsed < 1) {
      setPageInputValue(String(safePage))
      return
    }
    const clamped = Math.min(totalPages, Math.max(1, Math.floor(parsed)))
    setCurrentPage(clamped)
    setPageInputValue(String(clamped))
  }
  const paginatedMovements = React.useMemo(() => {
    const start = (safePage - 1) * pageSize
    return filteredMovements.slice(start, start + pageSize)
  }, [filteredMovements, safePage, pageSize])
  const startItem =
    filteredMovements.length === 0 ? 0 : (safePage - 1) * pageSize + 1
  const endItem = Math.min(safePage * pageSize, filteredMovements.length)

  const groupedMovements = React.useMemo(() => {
    const groups: {
      groupLabel: string
      items: Array<{ movement: PosStockMovement; dateLabel: string }>
    }[] = []
    for (const entry of paginatedMovements) {
      const groupLabel =
        sortMode === "product_asc" || sortMode === "product_desc"
          ? entry.movement.productName
          : sortMode === "type_asc" || sortMode === "type_desc"
            ? getMovementCategoryLabel(entry.movement, t)
            : sortMode === "largest"
              ? t("Mutasi Terbesar", "Largest Movements")
              : sortMode === "smallest"
                ? t("Mutasi Terkecil", "Smallest Movements")
                : entry.dateLabel
      const last = groups[groups.length - 1]
      if (last && last.groupLabel === groupLabel) {
        last.items.push({
          movement: entry.movement,
          dateLabel: entry.dateLabel,
        })
      } else {
        groups.push({
          groupLabel,
          items: [{ movement: entry.movement, dateLabel: entry.dateLabel }],
        })
      }
    }
    return groups
  }, [paginatedMovements, sortMode, t])

  const periodLabel =
    periodFilter === "all"
      ? t("Semua Waktu", "All Time")
      : periodFilter === "today"
        ? t("Hari Ini", "Today")
        : periodFilter === "yesterday"
          ? t("Kemarin", "Yesterday")
          : periodFilter === "7d"
            ? t("7 Hari", "7 Days")
            : periodFilter === "30d"
              ? t("30 Hari", "30 Days")
              : t("Rentang Waktu", "Date Range")

  const handleExportCsv = () => {
    if (!canExportCsv) {
      toast.info(
        t(
          "Ekspor CSV mutasi stok tersedia di paket Pro.",
          "Stock mutation CSV export is available on the Pro plan."
        )
      )
      onOpenSubscription?.()
      return
    }
    if (filteredMovements.length === 0) {
      toast.info(t("Tidak ada data untuk diekspor.", "No data to export."))
      return
    }
    const header = ["Tanggal", "Waktu", "Produk", "SKU", "Jenis", "Delta", "Sebelum", "Sesudah", "Catatan"]
    const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`
    const rows = filteredMovements.map(({ movement, dateKey }) =>
      [
        dateKey,
        movement.timestamp,
        movement.productName,
        movement.sku,
        movement.type,
        movement.delta,
        movement.beforeStock,
        movement.afterStock,
        movement.note ?? "",
      ]
        .map(escape)
        .join(",")
    )
    const csv = [header.map(escape).join(","), ...rows].join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `mutasi-stok-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success(t("CSV mutasi stok berhasil diunduh.", "Stock mutation CSV downloaded."))
  }

  return (
    <div className="flex flex-col gap-3.5 px-4 lg:px-6">
      {/* Sticky Header Riwayat Stok */}
      <PageAppBar
        title={t("Riwayat Stok", "Stock History")}
        centerTitle
        backIcon="arrow"
        onBack={onBack}
        backAriaLabel={t("Kembali", "Back")}
      />

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleExportCsv}
          className={cn(
            "inline-flex h-9 items-center gap-1.5 rounded-[12px] border px-3 text-[12.5px] font-semibold transition-colors active:scale-95",
            !canExportCsv
              ? "border-amber-300/80 bg-amber-50 text-amber-800 hover:bg-amber-100/70 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
              : "border-neutral-200/80 bg-white text-neutral-800 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-accent"
          )}
        >
          {!canExportCsv ? (
            <LockIcon className="size-3.5 stroke-[2.2]" />
          ) : (
            <DownloadIcon className="size-3.5" />
          )}
          <span>{t("Ekspor CSV", "Export CSV")}</span>
          {!canExportCsv && <ProBadge className="ml-0.5" />}
        </button>
      </div>

      {/* Baris 1: Search Bar Full Width */}
      <div className="relative w-full">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-neutral-400" />
        <Input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t("Cari riwayat produk...", "Search product history...")}
          className="h-11 w-full rounded-[14px] border-neutral-200/80 bg-white pr-9 pl-10 text-sm dark:border-border dark:bg-card"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            aria-label={t("Hapus pencarian", "Clear search")}
            className="absolute top-1/2 right-2.5 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 active:scale-95 dark:hover:bg-muted dark:hover:text-foreground"
          >
            <XIcon className="size-3.5 stroke-[2.2]" />
          </button>
        )}
      </div>

      {/* Baris 2: Filter Periode (kiri) & Sortir (kanan) */}
      <div className="grid grid-cols-2 gap-2">
        <Select
          value={periodFilter}
          onValueChange={(val) => {
            if (
              val === "all" ||
              val === "today" ||
              val === "yesterday" ||
              val === "7d" ||
              val === "30d" ||
              val === "range"
            ) {
              setPeriodFilter(val)
            }
          }}
        >
          <SelectTrigger className="w-full rounded-[14px] border-neutral-200/80 bg-white px-3 text-[13px] font-semibold text-neutral-800 data-[size=default]:h-11 dark:border-border dark:bg-card dark:text-foreground">
            <CalendarIcon className="size-3.5 shrink-0 text-neutral-500" />
            <SelectValue>{periodLabel}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("Semua Waktu", "All Time")}</SelectItem>
            <SelectItem value="today">{t("Hari Ini", "Today")}</SelectItem>
            <SelectItem value="yesterday">{t("Kemarin", "Yesterday")}</SelectItem>
            <SelectItem value="7d">{t("7 Hari", "7 Days")}</SelectItem>
            <SelectItem value="30d">{t("30 Hari", "30 Days")}</SelectItem>
            <SelectItem value="range">{t("Pilih Rentang...", "Select Range...")}</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={sortMode}
          onValueChange={(val) => {
            if (
              val === "newest" ||
              val === "oldest" ||
              val === "product_asc" ||
              val === "product_desc" ||
              val === "type_asc" ||
              val === "type_desc" ||
              val === "largest" ||
              val === "smallest"
            ) {
              setSortMode(val)
            }
          }}
        >
          <SelectTrigger
            className={cn(
              "w-full rounded-[14px] border px-3 text-[13px] font-semibold data-[size=default]:h-11",
              sortMode !== "newest"
                ? "border-[#B5E354] bg-[#F2FBE0] font-bold text-neutral-950 dark:border-lime-500/50 dark:bg-lime-500/20 dark:text-lime-200"
                : "border-neutral-200/80 bg-white text-neutral-800 dark:border-border dark:bg-card dark:text-foreground"
            )}
          >
            <ArrowUpDownIcon
              className={cn(
                "size-3.5 shrink-0 stroke-[2.2]",
                sortMode !== "newest" ? "text-[#6FA800]" : "text-neutral-500"
              )}
            />
            <SelectValue>{sortLabel}</SelectValue>
          </SelectTrigger>
          <SelectContent align="end">
            <SelectItem value="newest">{t("Waktu: Terbaru", "Time: Newest")}</SelectItem>
            <SelectItem value="oldest">{t("Waktu: Terlama", "Time: Oldest")}</SelectItem>
            <SelectItem value="product_asc">{t("Produk: A–Z", "Product: A–Z")}</SelectItem>
            <SelectItem value="product_desc">{t("Produk: Z–A", "Product: Z–A")}</SelectItem>
            <SelectItem value="type_asc">{t("Jenis Mutasi: A–Z", "Movement Type: A–Z")}</SelectItem>
            <SelectItem value="type_desc">{t("Jenis Mutasi: Z–A", "Movement Type: Z–A")}</SelectItem>
            <SelectItem value="largest">{t("Mutasi Terbesar", "Largest Movement")}</SelectItem>
            <SelectItem value="smallest">{t("Mutasi Terkecil", "Smallest Movement")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Input Rentang Waktu Kustom */}
      {periodFilter === "range" && (
        <div className="grid grid-cols-2 gap-2.5 rounded-[16px] border border-[#CBEF78] bg-[#F6FDEA] p-3 dark:border-lime-500/40 dark:bg-lime-500/10">
          <div className="space-y-1">
            <label
              htmlFor="mutation-range-start"
              className="text-[11px] font-bold tracking-wide text-neutral-600 uppercase dark:text-muted-foreground"
            >
              {t("Dari Tanggal", "From Date")}
            </label>
            <Input
              id="mutation-range-start"
              type="date"
              value={rangeStart}
              onChange={(e) => setRangeStart(e.target.value)}
              className="h-9 rounded-xl bg-white text-xs dark:bg-card"
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor="mutation-range-end"
              className="text-[11px] font-bold tracking-wide text-neutral-600 uppercase dark:text-muted-foreground"
            >
              {t("Sampai Tanggal", "To Date")}
            </label>
            <Input
              id="mutation-range-end"
              type="date"
              value={rangeEnd}
              onChange={(e) => setRangeEnd(e.target.value)}
              className="h-9 rounded-xl bg-white text-xs dark:bg-card"
            />
          </div>
        </div>
      )}

      {/* Chip Filter Jenis Mutasi */}
      <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0">
        {[
          {
            id: "all" as MutationFilter,
            label: t("Semua", "All"),
            count: counts.all,
            badgeClass: "bg-neutral-100 text-neutral-600 dark:bg-muted",
          },
          {
            id: "sale" as MutationFilter,
            label: t("Penjualan", "Sales"),
            count: counts.sale,
            badgeClass:
              "bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300",
          },
          {
            id: "in" as MutationFilter,
            label: t("Stok Masuk", "Stock In"),
            count: counts.in,
            badgeClass:
              "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
          },
          {
            id: "out" as MutationFilter,
            label: t("Stok Keluar", "Stock Out"),
            count: counts.out,
            badgeClass:
              "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300",
          },
        ].map((chip) => {
          const isActive = typeFilter === chip.id
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => setTypeFilter(chip.id)}
              className={cn(
                "flex h-9 shrink-0 items-center gap-1.5 rounded-[11px] border px-3.5 text-[13px] whitespace-nowrap transition-all active:scale-95",
                isActive
                  ? "border-[#B5E354] bg-[#F2FBE0] font-bold text-neutral-950 dark:border-lime-500/50 dark:bg-lime-500/20 dark:text-lime-200"
                  : "border-neutral-200/80 bg-white font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-muted-foreground"
              )}
            >
              <span>{chip.label}</span>
              <span
                className={cn(
                  "rounded-md px-1.5 py-0.5 text-[10.5px] font-bold leading-none tabular-nums",
                  isActive
                    ? "bg-[#DDF5A8] text-[#3F6212] dark:bg-lime-500/30 dark:text-lime-100"
                    : chip.badgeClass
                )}
              >
                {chip.count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Daftar Riwayat Mutasi Dikelompokkan per Tanggal */}
      {groupedMovements.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[22px] border border-dashed border-neutral-200 bg-white px-6 py-12 text-center shadow-[0_2px_10px_rgba(0,0,0,0.015)] dark:border-border dark:bg-card">
          <div className="mb-3.5 flex size-16 items-center justify-center rounded-[20px] bg-[#F3FAE6] text-[#7BC100] dark:bg-lime-500/15 dark:text-lime-400">
            <PackageSearchIcon className="size-8 stroke-[1.75]" />
          </div>
          <p className="text-[15.5px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
            {t("Tidak ada riwayat mutasi", "No stock movement history")}
          </p>
          <p className="mt-1 max-w-[260px] text-[12.5px] font-medium text-neutral-500 dark:text-muted-foreground">
            {t(
              "Coba ubah kata kunci pencarian atau reset filter yang sedang aktif.",
              "Try changing your search keyword or reset the active filters."
            )}
          </p>
          {(searchQuery.trim() !== "" ||
            typeFilter !== "all" ||
            periodFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("")
                setTypeFilter("all")
                setPeriodFilter("all")
                setRangeStart("")
                setRangeEnd("")
              }}
              className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-full border border-[#B5E354] bg-[#F2FBE0] px-4 text-[12.5px] font-bold text-neutral-950 transition-colors hover:bg-[#E7F6C8] active:scale-95 dark:border-lime-500/40 dark:bg-lime-500/15 dark:text-lime-200"
            >
              <RotateCcwIcon className="size-3.5 stroke-[2.2]" />
              <span>{t("Reset Filter", "Reset Filters")}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4 pb-4">
          {groupedMovements.map((group) => (
            <div key={group.groupLabel} className="space-y-2">
              <div className="flex items-center gap-2 px-0.5">
                <span className="text-[12px] font-bold text-neutral-600 dark:text-muted-foreground">
                  {group.groupLabel}
                </span>
                <span className="text-[11.5px] font-semibold text-neutral-400 tabular-nums">
                  ({group.items.length})
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2 2xl:grid-cols-3">
                {group.items.map(({ movement, dateLabel }) => {
                  const cat = classifyMovement(movement)
                  const isPositive = movement.delta >= 0

                  return (
                    <div
                      key={movement.id}
                      role="button"
                      tabIndex={0}
                      onClick={() =>
                        setSelectedMovement({
                          movement,
                          dateLabel,
                          timeLabel: movement.timestamp,
                        })
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault()
                          setSelectedMovement({
                            movement,
                            dateLabel,
                            timeLabel: movement.timestamp,
                          })
                        }
                      }}
                      aria-label={t(
                        `Lihat detail mutasi ${movement.productName}`,
                        `View movement details for ${movement.productName}`
                      )}
                      className="flex cursor-pointer items-center gap-3 rounded-[18px] border border-neutral-100 bg-white px-3.5 py-3 shadow-[0_2px_10px_rgba(0,0,0,0.02)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#B5E354]/80 hover:shadow-[0_6px_20px_rgba(163,230,13,0.12)] focus-visible:ring-2 focus-visible:ring-[#A3E60D] focus-visible:outline-none active:scale-[0.99] dark:border-border dark:bg-card dark:hover:border-lime-500/40 dark:hover:shadow-[0_6px_20px_rgba(0,0,0,0.28)]"
                    >
                      {/* Ikon Jenis Mutasi */}
                      <div
                        className={cn(
                          "flex size-10 shrink-0 items-center justify-center rounded-[13px]",
                          cat === "sale"
                            ? "bg-orange-50 text-orange-500 dark:bg-orange-500/15 dark:text-orange-400"
                            : cat === "in"
                              ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
                              : "bg-rose-50 text-rose-500 dark:bg-rose-500/15 dark:text-rose-400"
                        )}
                      >
                        {cat === "sale" ? (
                          <ShoppingBagIcon className="size-4.5 stroke-[2]" />
                        ) : cat === "in" ? (
                          <ArrowDownLeftIcon className="size-5 stroke-[2.2]" />
                        ) : (
                          <ArrowUpRightIcon className="size-5 stroke-[2.2]" />
                        )}
                      </div>

                      {/* Info Produk */}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14.5px] font-bold leading-tight text-neutral-950 dark:text-foreground">
                          {movement.productName}
                          {movement.variantName
                            ? ` (${movement.variantName})`
                            : ""}
                        </p>
                        <p className="mt-1 truncate text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                          <span
                            className={cn(
                              "font-bold",
                              cat === "sale"
                                ? "text-orange-500"
                                : cat === "in"
                                  ? "text-emerald-600"
                                  : "text-rose-500"
                            )}
                          >
                            {cat === "sale"
                              ? t("Penjualan", "Sales")
                              : cat === "in"
                                ? t("Stok Masuk", "Stock In")
                                : t("Stok Keluar", "Stock Out")}
                          </span>
                          <span className="mx-1.5 text-neutral-300">&bull;</span>
                          <span className="tabular-nums">
                            {movement.timestamp}
                          </span>
                          <span className="mx-1.5 text-neutral-300">&bull;</span>
                          <span>{movementSourceLabel(movement, t)}</span>
                        </p>
                      </div>

                      {/* Delta & Before/After */}
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span
                          className={cn(
                            "rounded-[9px] border px-2 py-0.5 text-[13px] font-extrabold leading-tight tabular-nums",
                            isPositive
                              ? "border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                              : "border-rose-200 bg-rose-50 text-rose-500 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                          )}
                        >
                          {isPositive ? `+${movement.delta}` : movement.delta}
                        </span>
                        <span className="text-[11px] font-semibold text-neutral-500 tabular-nums dark:text-muted-foreground">
                          {movement.beforeStock} &rarr; {movement.afterStock} pcs
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}

          {/* Bar Pagination */}
          <div className="mt-2 flex flex-nowrap items-center justify-between gap-2 rounded-[14px] border border-neutral-100 bg-white px-3 py-2 text-[12px] text-neutral-600 shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card dark:text-muted-foreground">
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <span className="truncate font-medium tabular-nums">
                {startItem}–{endItem}
                <span className="hidden sm:inline"> {t("dari", "of")}</span>
                <span className="sm:hidden">/</span>{" "}
                {filteredMovements.length}
                <span className="hidden sm:inline"> {t("mutasi", "movements")}</span>
              </span>
              <Select
                value={String(pageSize)}
                onValueChange={(val) => {
                  if (val) setPageSize(Number(val))
                }}
              >
                <SelectTrigger className="h-7 w-[68px] shrink-0 rounded-lg px-2 text-xs font-semibold sm:w-[92px]">
                  <SelectValue>
                    <span className="sm:hidden">{pageSize}</span>
                    <span className="hidden sm:inline">
                      {pageSize} / {t("hal", "page")}
                    </span>
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">10 / {t("hal", "page")}</SelectItem>
                  <SelectItem value="20">20 / {t("hal", "page")}</SelectItem>
                  <SelectItem value="50">50 / {t("hal", "page")}</SelectItem>
                  <SelectItem value="100">100 / {t("hal", "page")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                aria-label={t("Halaman sebelumnya", "Previous page")}
                className="flex size-7 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-700 transition-colors hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-border dark:bg-card dark:text-foreground"
              >
                <ChevronLeftIcon className="size-3.5" />
              </button>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  commitPageJump()
                }}
                className="flex items-center gap-1 px-0.5 text-xs font-bold text-neutral-900 whitespace-nowrap tabular-nums dark:text-foreground"
              >
                <span className="hidden sm:inline">{t("Hal", "Page")}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label={t("Lompat ke halaman", "Jump to page")}
                  title={t(
                    "Ketik nomor halaman lalu tekan Enter",
                    "Type page number and press Enter"
                  )}
                  value={pageInputValue}
                  onChange={(e) =>
                    setPageInputValue(e.target.value.replace(/\D/g, ""))
                  }
                  onFocus={(e) => e.currentTarget.select()}
                  onBlur={commitPageJump}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setPageInputValue(String(safePage))
                      e.currentTarget.blur()
                    }
                  }}
                  className="h-7 w-9 rounded-lg border border-neutral-200 bg-neutral-50 px-1 text-center text-xs font-bold text-neutral-900 outline-none transition-colors focus:border-[#A3E60D] focus:bg-white dark:border-border dark:bg-muted/50 dark:text-foreground dark:focus:border-lime-500"
                />
                <span className="text-neutral-500 dark:text-muted-foreground">
                  / {totalPages}
                </span>
              </form>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                aria-label={t("Halaman berikutnya", "Next page")}
                className="flex size-7 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-700 transition-colors hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-border dark:bg-card dark:text-foreground"
              >
                <ChevronRightIcon className="size-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Drawer Detail Riwayat Stok */}
      <Drawer
        showSwipeHandle
        open={selectedMovement !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedMovement(null)
        }}
      >
        <DrawerContent className="sm:mx-auto sm:max-w-md sm:border-x">
          {selectedMovement && (() => {
            const { movement, dateLabel, timeLabel } = selectedMovement
            const cat = classifyMovement(movement)
            const isPositive = movement.delta >= 0
            const displaySku = movement.sku || selectedProduct?.sku || ""
            const displayCategory = selectedProduct
              ? selectedProduct.category === UNCATEGORIZED_CATEGORY
                ? t("Tanpa Kategori", "Uncategorized")
                : selectedProduct.category
              : null

            return (
              <>
                <DrawerHeader className="flex flex-row items-center justify-between border-b px-5 pt-3 pb-3">
                  <div className="min-w-0 text-left">
                    <DrawerTitle className="text-[17px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                      {t("Detail Riwayat Stok", "Stock Movement Detail")}
                    </DrawerTitle>
                    <DrawerDescription className="text-[12px] text-neutral-500 dark:text-muted-foreground">
                      {dateLabel} &bull; {timeLabel}
                    </DrawerDescription>
                  </div>
                  <DrawerClose
                    aria-label={t("Tutup", "Close")}
                    className="flex size-8 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-700 transition-colors hover:bg-neutral-200 active:scale-95 dark:bg-muted dark:text-foreground"
                  >
                    <XIcon className="size-4" />
                  </DrawerClose>
                </DrawerHeader>

                <div className="space-y-4 px-5 py-4">
                  {/* Info Ringkas Produk */}
                  <div className="flex items-center gap-3.5 rounded-[18px] border border-neutral-100 bg-neutral-50/70 p-3 dark:border-border dark:bg-muted/30">
                    <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-[14px] border border-neutral-200/60 bg-white dark:border-border dark:bg-muted">
                      {selectedProduct?.image ? (
                        <CachedImage
                          src={selectedProduct.image}
                          alt={movement.productName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <BoxIcon className="size-6 text-neutral-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="truncate text-[15px] font-extrabold leading-tight text-neutral-950 dark:text-foreground">
                        {movement.productName}
                        {movement.variantName
                          ? ` (${movement.variantName})`
                          : ""}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                        {displayCategory && <span>{displayCategory}</span>}
                        {displayCategory && displaySku && (
                          <span className="text-neutral-300">&bull;</span>
                        )}
                        {displaySku && (
                          <span className="font-mono text-[11px]">
                            {displaySku}
                          </span>
                        )}
                      </div>
                      {selectedProduct && (
                        <p className="text-[12.5px] font-bold text-neutral-800 tabular-nums dark:text-foreground">
                          {formatRupiah(selectedProduct.price)}
                          <span className="mx-1.5 font-normal text-neutral-300">
                            &bull;
                          </span>
                          <span className="text-[11.5px] font-semibold text-neutral-500 dark:text-muted-foreground">
                            {t("Stok saat ini", "Current stock")}:{" "}
                            {selectedProduct.isInfiniteStock
                              ? "∞"
                              : `${selectedProduct.stock} pcs`}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Ringkasan Perubahan Stok */}
                  <div className="rounded-[18px] border border-neutral-100 bg-white p-4 shadow-[0_1px_6px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex-1 text-center">
                        <p className="text-[11px] font-semibold text-neutral-500 uppercase dark:text-muted-foreground">
                          {t("Sebelum", "Before")}
                        </p>
                        <p className="mt-1 text-[22px] font-extrabold text-neutral-900 tabular-nums dark:text-foreground">
                          {movement.beforeStock}
                        </p>
                      </div>

                      <div className="flex flex-col items-center gap-1">
                        <span
                          className={cn(
                            "rounded-full border px-2.5 py-0.5 text-[13px] font-extrabold tabular-nums",
                            isPositive
                              ? "border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                              : "border-rose-200 bg-rose-50 text-rose-500 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                          )}
                        >
                          {isPositive ? `+${movement.delta}` : movement.delta}
                        </span>
                        <ArrowRightIcon className="size-4 text-neutral-400" />
                      </div>

                      <div className="flex-1 text-center">
                        <p className="text-[11px] font-semibold text-neutral-500 uppercase dark:text-muted-foreground">
                          {t("Sesudah", "After")}
                        </p>
                        <p className="mt-1 text-[22px] font-extrabold text-neutral-950 tabular-nums dark:text-foreground">
                          {movement.afterStock}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Metadata Mutasi */}
                  <div className="divide-y divide-neutral-100 rounded-[16px] border border-neutral-100 bg-white px-4 text-[13px] dark:divide-border dark:border-border dark:bg-card">
                    <div className="flex items-center justify-between gap-3 py-2.5">
                      <span className="font-medium text-neutral-500 dark:text-muted-foreground">
                        {t("Jenis Mutasi", "Movement Type")}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[11.5px] font-bold",
                          cat === "sale"
                            ? "bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300"
                            : cat === "in"
                              ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"
                              : "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"
                        )}
                      >
                        {cat === "sale"
                          ? t("Penjualan", "Sales")
                          : cat === "in"
                            ? t("Stok Masuk", "Stock In")
                            : t("Stok Keluar", "Stock Out")}{" "}
                        ({movement.type})
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-2.5">
                      <span className="font-medium text-neutral-500 dark:text-muted-foreground">
                        {t("Waktu", "Time")}
                      </span>
                      <span className="text-right font-semibold text-neutral-900 tabular-nums dark:text-foreground">
                        {dateLabel}, {timeLabel}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-3 py-2.5">
                      <span className="shrink-0 font-medium text-neutral-500 dark:text-muted-foreground">
                        {t("Sumber / Catatan", "Source / Note")}
                      </span>
                      <span className="text-right font-semibold text-neutral-900 dark:text-foreground">
                        {movementSourceLabel(movement, t)}
                      </span>
                    </div>
                  </div>
                </div>

                <DrawerFooter className="px-5 pt-0 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                  <DrawerClose
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        className="h-11 w-full rounded-[14px] font-bold"
                      />
                    }
                  >
                    {t("Tutup", "Close")}
                  </DrawerClose>
                </DrawerFooter>
              </>
            )
          })()}
        </DrawerContent>
      </Drawer>
    </div>
  )
}
