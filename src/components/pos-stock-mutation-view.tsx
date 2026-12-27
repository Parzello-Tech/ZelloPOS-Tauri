import * as React from "react"
import { PageAppBar } from "@/components/page-app-bar"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  type PosProduct,
  type PosStockMovement,
} from "@/lib/pos-catalog"
import { cn } from "@/lib/utils"
import {
  ArrowDownLeftIcon,
  ArrowUpDownIcon,
  ArrowUpRightIcon,
  CalendarIcon,
  PackageSearchIcon,
  RotateCcwIcon,
  SearchIcon,
  ShoppingBagIcon,
  XIcon,
} from "lucide-react"

type MutationFilter = "all" | "sale" | "in" | "out"
type PeriodFilter = "all" | "today" | "yesterday" | "7d" | "30d" | "range"
type MutationSortMode = "newest" | "oldest" | "largest" | "smallest"

function classifyMovement(movement: PosStockMovement): "sale" | "in" | "out" {
  if (movement.type === "Penjualan") return "sale"
  if (movement.delta >= 0) return "in"
  return "out"
}

function movementSourceLabel(movement: PosStockMovement): string {
  if (movement.type === "Penjualan") return "Kasir"
  if (movement.note?.trim()) return movement.note.trim()
  return movement.type
}

function parseMovementMeta(rawTimestamp: string): {
  dateKey: string
  dateLabel: string
  timeLabel: string
  epochMs: number
} {
  const parsed = new Date(rawTimestamp)
  if (Number.isNaN(parsed.getTime())) {
    const now = new Date()
    const todayKey = now.toISOString().slice(0, 10)
    return {
      dateKey: todayKey,
      dateLabel: "Tanggal Tidak Tercatat",
      timeLabel: rawTimestamp || "--:--",
      epochMs: 0,
    }
  }
  const today = new Date()
  const todayKey = today.toISOString().slice(0, 10)
  const yesterdayKey = new Date(today.getTime() - 86400000)
    .toISOString()
    .slice(0, 10)
  const dateKey = parsed.toISOString().slice(0, 10)
  const formattedDate = parsed.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  })
  const dateLabel =
    dateKey === todayKey
      ? `Hari Ini, ${parsed.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}`
      : dateKey === yesterdayKey
        ? `Kemarin, ${parsed.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}`
        : formattedDate
  const timeLabel = parsed.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  })
  return { dateKey, dateLabel, timeLabel, epochMs: parsed.getTime() }
}

export function PosStockMutationView({
  stockMovements,
  onBack,
}: {
  products: PosProduct[]
  setProducts: React.Dispatch<React.SetStateAction<PosProduct[]>>
  stockMovements: PosStockMovement[]
  setStockMovements: React.Dispatch<React.SetStateAction<PosStockMovement[]>>
  onBack?: () => void
}) {
  const [searchQuery, setSearchQuery] = React.useState("")
  const [typeFilter, setTypeFilter] = React.useState<MutationFilter>("all")
  const [periodFilter, setPeriodFilter] = React.useState<PeriodFilter>("all")
  const [rangeStart, setRangeStart] = React.useState("")
  const [rangeEnd, setRangeEnd] = React.useState("")
  const [sortMode, setSortMode] = React.useState<MutationSortMode>("newest")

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
    const todayKey = now.toISOString().slice(0, 10)
    const yesterdayKey = new Date(now.getTime() - 86400000)
      .toISOString()
      .slice(0, 10)
    const sevenDaysAgoKey = new Date(now.getTime() - 6 * 86400000)
      .toISOString()
      .slice(0, 10)
    const thirtyDaysAgoKey = new Date(now.getTime() - 29 * 86400000)
      .toISOString()
      .slice(0, 10)

    const indexed = stockMovements.map((m, idx) => {
      const meta = parseMovementMeta(m.timestamp)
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
  ])

  const sortLabel =
    sortMode === "newest"
      ? "Terbaru"
      : sortMode === "oldest"
        ? "Terlama"
        : sortMode === "largest"
          ? "Terbesar"
          : "Terkecil"

  const groupedMovements = React.useMemo(() => {
    const groups: {
      dateLabel: string
      items: PosStockMovement[]
    }[] = []
    for (const entry of filteredMovements) {
      const last = groups[groups.length - 1]
      if (last && last.dateLabel === entry.dateLabel) {
        last.items.push(entry.movement)
      } else {
        groups.push({ dateLabel: entry.dateLabel, items: [entry.movement] })
      }
    }
    return groups
  }, [filteredMovements])

  const periodLabel =
    periodFilter === "all"
      ? "Semua Waktu"
      : periodFilter === "today"
        ? "Hari Ini"
        : periodFilter === "yesterday"
          ? "Kemarin"
          : periodFilter === "7d"
            ? "7 Hari"
            : periodFilter === "30d"
              ? "30 Hari"
              : "Rentang Waktu"

  return (
    <div className="flex flex-col gap-3.5 px-4 lg:px-6">
      {/* Sticky Header Riwayat Stok */}
      <PageAppBar
        title="Riwayat Stok"
        centerTitle
        backIcon="arrow"
        onBack={onBack}
        right={
          <Select
            value={sortMode}
            onValueChange={(val) => {
              if (
                val === "newest" ||
                val === "oldest" ||
                val === "largest" ||
                val === "smallest"
              ) {
                setSortMode(val)
              }
            }}
          >
            <SelectTrigger
              className={cn(
                "w-[116px] shrink-0 rounded-full border px-3 text-[12.5px] font-bold data-[size=default]:h-10",
                sortMode !== "newest"
                  ? "border-[#B5E354] bg-[#F2FBE0] text-neutral-950 dark:border-lime-500/50 dark:bg-lime-500/20 dark:text-lime-200"
                  : "border-neutral-200/80 bg-neutral-100/80 text-neutral-800 dark:border-border dark:bg-muted dark:text-foreground"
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
              <SelectItem value="newest">Terbaru</SelectItem>
              <SelectItem value="oldest">Terlama</SelectItem>
              <SelectItem value="largest">Mutasi Terbesar</SelectItem>
              <SelectItem value="smallest">Mutasi Terkecil</SelectItem>
            </SelectContent>
          </Select>
        }
      />

      {/* Baris Cari + Periode */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-neutral-400" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari riwayat produk..."
            className="h-11 rounded-[14px] border-neutral-200/80 bg-white pr-9 pl-10 text-sm dark:border-border dark:bg-card"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Hapus pencarian"
              className="absolute top-1/2 right-2.5 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 active:scale-95 dark:hover:bg-muted dark:hover:text-foreground"
            >
              <XIcon className="size-3.5 stroke-[2.2]" />
            </button>
          )}
        </div>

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
          <SelectTrigger className="w-[152px] shrink-0 rounded-[14px] border-neutral-200/80 bg-white px-3 text-[13px] font-semibold text-neutral-800 data-[size=default]:h-11 dark:border-border dark:bg-card dark:text-foreground">
            <CalendarIcon className="size-3.5 shrink-0 text-neutral-500" />
            <SelectValue>{periodLabel}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Waktu</SelectItem>
            <SelectItem value="today">Hari Ini</SelectItem>
            <SelectItem value="yesterday">Kemarin</SelectItem>
            <SelectItem value="7d">7 Hari</SelectItem>
            <SelectItem value="30d">30 Hari</SelectItem>
            <SelectItem value="range">Pilih Rentang...</SelectItem>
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
              Dari Tanggal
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
              Sampai Tanggal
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
            label: "Semua",
            count: counts.all,
            badgeClass: "bg-neutral-100 text-neutral-600 dark:bg-muted",
          },
          {
            id: "sale" as MutationFilter,
            label: "Penjualan",
            count: counts.sale,
            badgeClass:
              "bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300",
          },
          {
            id: "in" as MutationFilter,
            label: "Stok Masuk",
            count: counts.in,
            badgeClass:
              "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
          },
          {
            id: "out" as MutationFilter,
            label: "Stok Keluar",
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
            Tidak ada riwayat mutasi
          </p>
          <p className="mt-1 max-w-[260px] text-[12.5px] font-medium text-neutral-500 dark:text-muted-foreground">
            Coba ubah kata kunci pencarian atau reset filter yang sedang aktif.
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
              <span>Reset Filter</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4 pb-4">
          {groupedMovements.map((group) => (
            <div key={group.dateLabel} className="space-y-2">
              <div className="flex items-center gap-2 px-0.5">
                <span className="text-[12px] font-bold text-neutral-600 dark:text-muted-foreground">
                  {group.dateLabel}
                </span>
                <span className="text-[11.5px] font-semibold text-neutral-400 tabular-nums">
                  ({group.items.length})
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2 2xl:grid-cols-3">
                {group.items.map((movement) => {
                  const cat = classifyMovement(movement)
                  const isPositive = movement.delta >= 0

                  return (
                    <div
                      key={movement.id}
                      className="flex cursor-pointer items-center gap-3 rounded-[18px] border border-neutral-100 bg-white px-3.5 py-3 shadow-[0_2px_10px_rgba(0,0,0,0.02)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#B5E354]/80 hover:shadow-[0_6px_20px_rgba(163,230,13,0.12)] dark:border-border dark:bg-card dark:hover:border-lime-500/40 dark:hover:shadow-[0_6px_20px_rgba(0,0,0,0.28)]"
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
                              ? "Penjualan"
                              : cat === "in"
                                ? "Stok Masuk"
                                : "Stok Keluar"}
                          </span>
                          <span className="mx-1.5 text-neutral-300">&bull;</span>
                          <span className="tabular-nums">
                            {movement.timestamp}
                          </span>
                          <span className="mx-1.5 text-neutral-300">&bull;</span>
                          <span>{movementSourceLabel(movement)}</span>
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
        </div>
      )}
    </div>
  )
}
