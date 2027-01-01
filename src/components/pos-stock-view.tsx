import * as React from "react"
import { toast } from "sonner"
import { CachedImage } from "@/components/cached-image"
import { PageAppBar } from "@/components/page-app-bar"
import { adjustProductStockWithSync } from "@/lib/stock-service"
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
import { Label } from "@/components/ui/label"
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
  ArrowUpDownIcon,
  BoxIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HistoryIcon,
  MinusIcon,
  PackageSearchIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  XIcon,
} from "lucide-react"

type StockStatusFilter = "all" | "safe" | "low" | "empty"
type StockSortMode = "stock_asc" | "stock_desc" | "name_asc" | "name_desc"

export function PosStockView({
  products,
  setProducts,
  setStockMovements,
  storeId = "default",
  currentUserId = null,
  onBack,
  onOpenHistory,
}: {
  products: PosProduct[]
  setProducts: React.Dispatch<React.SetStateAction<PosProduct[]>>
  stockMovements: PosStockMovement[]
  setStockMovements: React.Dispatch<React.SetStateAction<PosStockMovement[]>>
  storeId?: string
  currentUserId?: string | null
  onBack?: () => void
  onOpenHistory?: () => void
}) {
  const { t, isEn } = useI18n()
  const [searchQuery, setSearchQuery] = React.useState("")
  const [statusFilter, setStatusFilter] =
    React.useState<StockStatusFilter>("all")
  const [categoryFilter, setCategoryFilter] = React.useState<string>("Semua")
  const [sortMode, setSortMode] = React.useState<StockSortMode>("stock_asc")
  const [pageSize, setPageSize] = React.useState<number>(50)
  const [currentPage, setCurrentPage] = React.useState<number>(1)
  const [pageInputValue, setPageInputValue] = React.useState<string>("1")

  // Pending perubahan stok dari tombol + / - agar tidak spam request ke server
  const [pendingStocks, setPendingStocks] = React.useState<
    Record<string, number>
  >({})
  const [isSavingBatch, setIsSavingBatch] = React.useState(false)

  // Drawer set stok manual (opname cepat)
  const [editTarget, setEditTarget] = React.useState<PosProduct | null>(null)
  const [editStockValue, setEditStockValue] = React.useState<string>("0")
  const [editNote, setEditNote] = React.useState<string>("")

  React.useEffect(() => {
    return registerBackHandler(() => {
      if (editTarget) {
        setEditTarget(null)
        return true
      }
      return false
    })
  }, [editTarget])

  const activeProducts = React.useMemo(
    () => products.filter((p) => !p.archived),
    [products]
  )

  const categories = React.useMemo(() => {
    const unique = Array.from(new Set(activeProducts.map((p) => p.category)))
    return unique.filter(Boolean)
  }, [activeProducts])

  const counts = React.useMemo(() => {
    let safe = 0
    let low = 0
    let empty = 0
    for (const p of activeProducts) {
      if (p.isInfiniteStock) safe += 1
      else if (p.stock <= 0) empty += 1
      else if (p.stock <= p.minStock) low += 1
      else safe += 1
    }
    return { all: activeProducts.length, safe, low, empty }
  }, [activeProducts])

  const filteredProducts = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = activeProducts.filter((p) => {
      if (statusFilter === "safe" && !p.isInfiniteStock && p.stock <= p.minStock) return false
      if (statusFilter === "low" && (p.isInfiniteStock || p.stock <= 0 || p.stock > p.minStock)) {
        return false
      }
      if (statusFilter === "empty" && (p.isInfiniteStock || p.stock > 0)) return false
      if (categoryFilter !== "Semua" && p.category !== categoryFilter) {
        return false
      }
      if (!q) return true
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
      )
    })

    return [...list].sort((a, b) => {
      if (sortMode === "stock_asc") return a.stock - b.stock
      if (sortMode === "stock_desc") return b.stock - a.stock
      if (sortMode === "name_asc") return a.name.localeCompare(b.name, isEn ? "en" : "id")
      return b.name.localeCompare(a.name, isEn ? "en" : "id")
    })
  }, [activeProducts, searchQuery, statusFilter, categoryFilter, sortMode, isEn])

  React.useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery, statusFilter, categoryFilter, sortMode, pageSize])

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize))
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

  const paginatedProducts = React.useMemo(() => {
    const start = (safePage - 1) * pageSize
    return filteredProducts.slice(start, start + pageSize)
  }, [filteredProducts, safePage, pageSize])

  const startItem =
    filteredProducts.length === 0 ? 0 : (safePage - 1) * pageSize + 1
  const endItem = Math.min(safePage * pageSize, filteredProducts.length)

  const sortLabel =
    sortMode === "stock_asc"
      ? t("Stok Terendah", "Lowest Stock")
      : sortMode === "stock_desc"
        ? t("Stok Tertinggi", "Highest Stock")
        : sortMode === "name_asc"
          ? t("Nama A-Z", "Name A-Z")
          : t("Nama Z-A", "Name Z-A")

  const cycleSort = () => {
    const next: Record<StockSortMode, StockSortMode> = {
      stock_asc: "stock_desc",
      stock_desc: "name_asc",
      name_asc: "name_desc",
      name_desc: "stock_asc",
    }
    setSortMode(next[sortMode])
  }

  const pendingEntries = React.useMemo(() => {
    const entries: Array<{
      product: PosProduct
      nextStock: number
      delta: number
    }> = []
    for (const [id, nextStock] of Object.entries(pendingStocks)) {
      const product = products.find((p) => p.id === id)
      if (!product) continue
      const delta = nextStock - product.stock
      if (delta !== 0) {
        entries.push({ product, nextStock, delta })
      }
    }
    return entries
  }, [pendingStocks, products])

  const hasPendingChanges = pendingEntries.length > 0

  const stageProductStock = (product: PosProduct, nextStock: number) => {
    const safeNext = Math.max(0, Math.round(nextStock))
    setPendingStocks((prev) => {
      if (safeNext === product.stock) {
        if (!(product.id in prev)) return prev
        const next = { ...prev }
        delete next[product.id]
        return next
      }
      return { ...prev, [product.id]: safeNext }
    })
  }

  const clearPendingChanges = () => {
    setPendingStocks({})
  }

  const updateProductStock = (
    product: PosProduct,
    nextStock: number,
    note: string
  ) => {
    const safeNext = Math.max(0, Math.round(nextStock))
    const delta = safeNext - product.stock
    if (delta === 0) return

    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, stock: safeNext } : p))
    )
    setPendingStocks((prev) => {
      if (!(product.id in prev)) return prev
      const next = { ...prev }
      delete next[product.id]
      return next
    })

    void adjustProductStockWithSync({
      storeId,
      product,
      nextStock: safeNext,
      note,
      cashierId: currentUserId,
    }).then((res) => {
      setStockMovements((prev) => [res.movement, ...prev])
      if (res.error) {
        toast.info(
          t(
            `Stok tersimpan lokal (antre sync): ${res.error}`,
            `Stock saved locally (sync queued): ${res.error}`
          )
        )
      }
    })
  }

  const handleSaveBatchChanges = async () => {
    if (isSavingBatch || pendingEntries.length === 0) return
    setIsSavingBatch(true)
    const snapshot = [...pendingEntries]
    let offlineCount = 0
    const newMovements: PosStockMovement[] = []

    try {
      // Optimistic update sekali untuk semua produk yang berubah
      const nextStockMap = new Map(
        snapshot.map((e) => [e.product.id, e.nextStock])
      )
      setProducts((prev) =>
        prev.map((p) => {
          const updated = nextStockMap.get(p.id)
          return updated !== undefined ? { ...p, stock: updated } : p
        })
      )
      setPendingStocks({})

      const results = await Promise.all(
        snapshot.map(({ product, nextStock, delta }) =>
          adjustProductStockWithSync({
            storeId,
            product,
            nextStock,
            note:
              delta > 0
                ? `Penambahan stok (+${delta})`
                : `Pengurangan stok (${delta})`,
            cashierId: currentUserId,
          })
        )
      )

      for (const res of results) {
        newMovements.push(res.movement)
        if (res.error) offlineCount += 1
      }

      if (newMovements.length > 0) {
        setStockMovements((prev) => [...newMovements, ...prev])
      }

      if (offlineCount > 0) {
        toast.info(
          t(
            `${snapshot.length} stok disimpan lokal (${offlineCount} antre sync)`,
            `${snapshot.length} stock changes saved locally (${offlineCount} queued for sync)`
          )
        )
      } else {
        toast.success(
          t(
            `${snapshot.length} perubahan stok berhasil disimpan`,
            `${snapshot.length} stock changes saved`
          )
        )
      }
    } finally {
      setIsSavingBatch(false)
    }
  }

  const openQuickAdjust = (product: PosProduct) => {
    setEditTarget(product)
    const current = pendingStocks[product.id] ?? product.stock
    setEditStockValue(String(current))
    setEditNote("")
  }

  const handleSaveQuickAdjust = () => {
    if (!editTarget) return
    const parsed = Number(editStockValue)
    if (!Number.isFinite(parsed) || parsed < 0) {
      toast.error(
        t(
          "Masukkan jumlah stok yang valid (≥ 0)",
          "Enter a valid stock quantity (≥ 0)"
        )
      )
      return
    }
    updateProductStock(
      editTarget,
      parsed,
      editNote.trim() || "Penyesuaian stok manual"
    )
    toast.success(
      t(
        `Stok "${editTarget.name}" diperbarui menjadi ${Math.round(parsed)}`,
        `Stock for "${editTarget.name}" updated to ${Math.round(parsed)}`
      )
    )
    setEditTarget(null)
  }

  return (
    <div className="flex flex-col gap-3.5 px-4 lg:px-6">
      {/* Sticky Header Kelola Stok */}
      <PageAppBar
        title={t("Kelola Stok", "Manage Stock")}
        centerTitle
        backIcon="arrow"
        onBack={onBack}
        backAriaLabel={t("Kembali", "Back")}
        right={
          <button
            type="button"
            onClick={onOpenHistory}
            aria-label={t("Riwayat stok", "Stock history")}
            title={t("Riwayat Stok", "Stock History")}
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-800 transition-colors hover:bg-neutral-200 active:scale-95 dark:bg-muted dark:text-foreground"
          >
            <HistoryIcon className="size-5 stroke-[1.9]" />
          </button>
        }
      />

      {/* Baris Cari + Sortir */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-neutral-400" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("Cari nama atau SKU...", "Search name or SKU...")}
            className="h-11 rounded-[14px] border-neutral-200/80 bg-white pr-9 pl-10 text-sm dark:border-border dark:bg-card"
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
        <button
          type="button"
          onClick={cycleSort}
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-[14px] border border-neutral-200/80 bg-white px-3.5 text-[13px] font-bold text-neutral-800 whitespace-nowrap transition-colors hover:bg-neutral-50 active:scale-95 dark:border-border dark:bg-card dark:text-foreground"
        >
          <ArrowUpDownIcon className="size-3.5 shrink-0 text-neutral-500 stroke-[2.2]" />
          <span>{sortLabel}</span>
        </button>
      </div>

      {/* Chip Status + Kategori */}
      <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0">
        {[
          { id: "all", label: `${t("Semua", "All")} (${counts.all})` },
          { id: "safe", label: `${t("Aman", "In Stock")} (${counts.safe})` },
          ...(counts.low > 0
            ? [{ id: "low", label: `${t("Menipis", "Low")} (${counts.low})` }]
            : []),
          ...(counts.empty > 0
            ? [{ id: "empty", label: `${t("Habis", "Out")} (${counts.empty})` }]
            : []),
        ].map((item) => {
          const isActive = statusFilter === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setStatusFilter(item.id as StockStatusFilter)}
              className={cn(
                "h-9 shrink-0 rounded-full border px-3.5 text-[13px] whitespace-nowrap transition-all active:scale-95",
                isActive
                  ? "border-[#B5E354] bg-[#F2FBE0] font-bold text-neutral-950 dark:border-lime-500/50 dark:bg-lime-500/20 dark:text-lime-200"
                  : "border-neutral-200/80 bg-white font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-muted-foreground"
              )}
            >
              {item.label}
            </button>
          )
        })}

        {categories.length > 0 && (
          <span
            aria-hidden="true"
            className="mx-0.5 h-5 w-px shrink-0 bg-neutral-200 dark:bg-border"
          />
        )}

        {["Semua", ...categories].map((cat) => {
          const isActive = categoryFilter === cat
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={cn(
                "h-9 shrink-0 rounded-full border px-3.5 text-[13px] whitespace-nowrap transition-all active:scale-95",
                isActive
                  ? "border-[#B5E354] bg-[#F2FBE0] font-bold text-neutral-950 dark:border-lime-500/50 dark:bg-lime-500/20 dark:text-lime-200"
                  : cat === "Semua"
                    ? "border-[#B5E354] bg-white font-semibold text-neutral-800 hover:bg-[#F6FDEA] dark:border-lime-500/40 dark:bg-card dark:text-lime-300"
                    : "border-neutral-200/80 bg-white font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-muted-foreground"
              )}
            >
              {cat === "Semua"
                ? t("Semua", "All")
                : cat === UNCATEGORIZED_CATEGORY
                  ? t("Tanpa Kategori", "Uncategorized")
                  : cat}
            </button>
          )
        })}
      </div>

      {/* Daftar Kartu Stok */}
      {filteredProducts.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[22px] border border-dashed border-neutral-200 bg-white px-6 py-12 text-center shadow-[0_2px_10px_rgba(0,0,0,0.015)] dark:border-border dark:bg-card">
          <div className="mb-3.5 flex size-16 items-center justify-center rounded-[20px] bg-[#F3FAE6] text-[#7BC100] dark:bg-lime-500/15 dark:text-lime-400">
            <PackageSearchIcon className="size-8 stroke-[1.75]" />
          </div>
          <p className="text-[15.5px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
            {t("Tidak ada produk ditemukan", "No products found")}
          </p>
          <p className="mt-1 max-w-[260px] text-[12.5px] font-medium text-neutral-500 dark:text-muted-foreground">
            {t(
              "Coba ubah kata kunci pencarian atau reset filter yang sedang aktif.",
              "Try changing your search keyword or reset the active filters."
            )}
          </p>
          {(searchQuery.trim() !== "" ||
            statusFilter !== "all" ||
            categoryFilter !== "Semua") && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("")
                setStatusFilter("all")
                setCategoryFilter("Semua")
              }}
              className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-full border border-[#B5E354] bg-[#F2FBE0] px-4 text-[12.5px] font-bold text-neutral-950 transition-colors hover:bg-[#E7F6C8] active:scale-95 dark:border-lime-500/40 dark:bg-lime-500/15 dark:text-lime-200"
            >
              <RotateCcwIcon className="size-3.5 stroke-[2.2]" />
              <span>{t("Reset Filter", "Reset Filters")}</span>
            </button>
          )}
        </div>
      ) : (
        <div
          className={cn(
            "flex flex-col gap-3",
            hasPendingChanges
              ? "pb-[calc(5.75rem+env(safe-area-inset-bottom))] md:pb-2"
              : "pb-4"
          )}
        >
        <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2 2xl:grid-cols-3">
          {paginatedProducts.map((product) => {
            const displayStock = pendingStocks[product.id] ?? product.stock
            const delta = displayStock - product.stock
            const isChanged = delta !== 0
            const isEmpty = displayStock <= 0
            const isLow = displayStock > 0 && displayStock <= product.minStock

            return (
              <div
                key={product.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (!isSavingBatch) openQuickAdjust(product)
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    if (!isSavingBatch) openQuickAdjust(product)
                  }
                }}
                aria-label={t(
                  `Atur stok manual ${product.name}`,
                  `Manually adjust stock for ${product.name}`
                )}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-[18px] border bg-white px-3.5 py-3 shadow-[0_2px_10px_rgba(0,0,0,0.02)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(163,230,13,0.12)] focus-visible:ring-2 focus-visible:ring-[#A3E60D] focus-visible:outline-none active:scale-[0.99] dark:bg-card dark:hover:shadow-[0_6px_20px_rgba(0,0,0,0.28)]",
                  isChanged
                    ? "border-[#A3E60D] bg-[#FAFEF0] dark:border-lime-500/60 dark:bg-lime-500/10"
                    : "border-neutral-100 hover:border-[#B5E354]/80 dark:border-border dark:hover:border-lime-500/40"
                )}
              >
                {/* Thumbnail */}
                <div className="flex size-[52px] shrink-0 items-center justify-center overflow-hidden rounded-[13px] bg-[#F5F7F9] dark:bg-muted">
                  {product.image ? (
                    <CachedImage
                      src={product.image}
                      alt={product.name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <BoxIcon className="size-5 text-neutral-400" />
                  )}
                </div>

                {/* Info */}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14.5px] font-bold leading-tight text-neutral-950 dark:text-foreground">
                    {product.name}
                  </p>
                  <div className="mt-1 flex items-center gap-1.5 truncate text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                    <span className="tabular-nums">
                      {formatRupiah(product.price)}
                    </span>
                    <span className="text-neutral-300">&bull;</span>
                    <span className="truncate font-mono text-[11px]">
                      {product.sku}
                    </span>
                  </div>
                  {isChanged && (
                    <p className="mt-1 flex items-center gap-1.5 text-[11px] font-bold tabular-nums">
                      <span className="text-neutral-400 line-through">
                        {product.stock}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.5 leading-none",
                          delta > 0
                            ? "bg-[#E7F8EE] text-[#15803D] dark:bg-emerald-500/20 dark:text-emerald-300"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                        )}
                      >
                        {delta > 0 ? `+${delta}` : delta}
                      </span>
                    </p>
                  )}
                </div>

                {/* Inline Stock Stepper */}
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={displayStock <= 0 || isSavingBatch}
                    aria-label={t(
                      `Kurangi stok ${product.name}`,
                      `Decrease stock for ${product.name}`
                    )}
                    onClick={(e) => {
                      e.stopPropagation()
                      stageProductStock(product, displayStock - 1)
                    }}
                    className="flex size-9 items-center justify-center rounded-[11px] bg-[#F4F6F8] text-neutral-700 transition-colors hover:bg-neutral-200/70 active:scale-95 disabled:opacity-40 dark:bg-muted dark:text-foreground"
                  >
                    <MinusIcon className="size-4 stroke-[2]" />
                  </button>

                  <button
                    type="button"
                    disabled={isSavingBatch}
                    onClick={(e) => {
                      e.stopPropagation()
                      openQuickAdjust(product)
                    }}
                    title={t(
                      "Tap untuk ubah stok manual",
                      "Tap to adjust stock manually"
                    )}
                    className={cn(
                      "flex h-9 min-w-[46px] items-center justify-center rounded-[11px] border px-2 text-[14px] font-extrabold tabular-nums transition-transform active:scale-95",
                      isEmpty
                        ? "border-red-200 bg-red-50 text-red-600 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-400"
                        : isLow
                          ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
                          : "border-[#A7F3D0] bg-[#ECFDF5] text-[#059669] dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300"
                    )}
                  >
                    {displayStock}
                  </button>

                  <button
                    type="button"
                    disabled={isSavingBatch}
                    aria-label={t(
                      `Tambah stok ${product.name}`,
                      `Increase stock for ${product.name}`
                    )}
                    onClick={(e) => {
                      e.stopPropagation()
                      stageProductStock(product, displayStock + 1)
                    }}
                    className="flex size-9 items-center justify-center rounded-[11px] bg-[#F4F6F8] text-neutral-700 transition-colors hover:bg-neutral-200/70 active:scale-95 disabled:opacity-40 dark:bg-muted dark:text-foreground"
                  >
                    <PlusIcon className="size-4 stroke-[2]" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>

        {/* Bar Pagination */}
        <div className="mt-1 flex flex-nowrap items-center justify-between gap-2 rounded-[14px] border border-neutral-100 bg-white px-3 py-2 text-[12px] text-neutral-600 shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card dark:text-muted-foreground">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <span className="truncate font-medium tabular-nums">
              {startItem}–{endItem}
              <span className="hidden sm:inline"> {t("dari", "of")}</span>
              <span className="sm:hidden">/</span> {filteredProducts.length}
              <span className="hidden sm:inline"> {t("produk", "products")}</span>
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

      {/* Sticky Bar Simpan Perubahan Stok */}
      {hasPendingChanges && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-neutral-100/90 bg-background px-4 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(0,0,0,0.05)] md:sticky md:inset-x-auto md:bottom-0 md:-mx-4 md:-mb-6 md:bg-background/90 md:px-4 md:pb-4 md:backdrop-blur-md lg:-mx-6 lg:px-6 dark:border-border/70 dark:shadow-[0_-4px_16px_rgba(0,0,0,0.22)]">
          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              disabled={isSavingBatch}
              onClick={clearPendingChanges}
              className="h-12 flex-1 rounded-[14px] font-bold"
            >
              {t("Batal", "Cancel")}
            </Button>
            <Button
              type="button"
              disabled={isSavingBatch}
              onClick={() => void handleSaveBatchChanges()}
              className="h-12 flex-[2] rounded-[14px] bg-[#A3E60D] font-bold text-neutral-950 hover:bg-[#95D60A]"
            >
              <CheckIcon className="size-4 stroke-[2.5]" />
              {isSavingBatch
                ? t("Menyimpan...", "Saving...")
                : t(
                    `Simpan Perubahan (${pendingEntries.length})`,
                    `Save Changes (${pendingEntries.length})`
                  )}
            </Button>
          </div>
        </div>
      )}

      {/* Drawer Atur Stok Manual */}
      <Drawer
        showSwipeHandle
        open={editTarget !== null}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null)
        }}
      >
        <DrawerContent className="sm:mx-auto sm:max-w-md sm:border-x">
          {editTarget && (() => {
            const parsedNext = Math.max(0, Math.round(Number(editStockValue) || 0))
            const diff = parsedNext - editTarget.stock
            const categoryLabel =
              editTarget.category === UNCATEGORIZED_CATEGORY
                ? t("Tanpa Kategori", "Uncategorized")
                : editTarget.category
            const isTargetEmpty = editTarget.stock <= 0
            const isTargetLow =
              editTarget.stock > 0 && editTarget.stock <= editTarget.minStock

            return (
              <>
                <DrawerHeader className="flex flex-row items-center justify-between border-b px-5 pt-3 pb-3">
                  <div className="min-w-0 text-left">
                    <DrawerTitle className="text-[17px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                      {t("Atur Stok Manual", "Manual Stock Adjustment")}
                    </DrawerTitle>
                    <DrawerDescription className="text-[12px] text-neutral-500 dark:text-muted-foreground">
                      {t(
                        "Sesuaikan jumlah stok produk secara langsung",
                        "Adjust the product stock quantity directly"
                      )}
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
                  {/* Preview Ringkas Produk */}
                  <div className="flex items-center gap-3.5 rounded-[18px] border border-neutral-100 bg-neutral-50/70 p-3 dark:border-border dark:bg-muted/30">
                    <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-[14px] border border-neutral-200/60 bg-white dark:border-border dark:bg-muted">
                      {editTarget.image ? (
                        <CachedImage
                          src={editTarget.image}
                          alt={editTarget.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <BoxIcon className="size-6 text-neutral-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="truncate text-[15px] font-extrabold leading-tight text-neutral-950 dark:text-foreground">
                        {editTarget.name}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                        <span>{categoryLabel}</span>
                        <span className="text-neutral-300">&bull;</span>
                        <span className="font-mono text-[11px]">
                          {editTarget.sku}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[13px] font-extrabold text-neutral-900 tabular-nums dark:text-foreground">
                          {formatRupiah(editTarget.price)}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10.5px] font-bold tabular-nums",
                            isTargetEmpty
                              ? "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400"
                              : isTargetLow
                                ? "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                                : "bg-[#E7F8EE] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300"
                          )}
                        >
                          {t("Stok awal", "Current stock")}: {editTarget.stock} pcs
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Input & Stepper Stok Baru */}
                  <div className="space-y-2.5 rounded-[18px] border border-neutral-100 bg-white p-3.5 shadow-[0_1px_6px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="quick-stock-value">
                        {t("Jumlah Stok Baru", "New Stock Quantity")}
                      </Label>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums",
                          diff === 0
                            ? "bg-neutral-100 text-neutral-500 dark:bg-muted dark:text-muted-foreground"
                            : diff > 0
                              ? "bg-[#E7F8EE] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300"
                              : "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                        )}
                      >
                        {diff === 0
                          ? t("Tidak berubah", "Unchanged")
                          : diff > 0
                            ? t(`Selisih +${diff} pcs`, `Change +${diff} pcs`)
                            : t(`Selisih ${diff} pcs`, `Change ${diff} pcs`)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={parsedNext <= 0}
                        aria-label={t("Kurangi stok", "Decrease stock")}
                        onClick={() =>
                          setEditStockValue(String(Math.max(0, parsedNext - 1)))
                        }
                        className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-[#F4F6F8] text-neutral-800 transition-colors hover:bg-neutral-200/80 active:scale-95 disabled:opacity-40 dark:bg-muted dark:text-foreground"
                      >
                        <MinusIcon className="size-5 stroke-[2.2]" />
                      </button>

                      <Input
                        id="quick-stock-value"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        placeholder="0"
                        value={editStockValue === "0" ? "" : editStockValue}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/^0+(?=\d)/, "")
                          if (e.target.value !== raw) e.target.value = raw
                          setEditStockValue(raw === "" ? "0" : raw)
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleSaveQuickAdjust()
                        }}
                        className="h-12 flex-1 rounded-[14px] text-center text-[20px] font-extrabold tabular-nums"
                      />

                      <button
                        type="button"
                        aria-label={t("Tambah stok", "Increase stock")}
                        onClick={() =>
                          setEditStockValue(String(parsedNext + 1))
                        }
                        className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-[#F4F6F8] text-neutral-800 transition-colors hover:bg-neutral-200/80 active:scale-95 dark:bg-muted dark:text-foreground"
                      >
                        <PlusIcon className="size-5 stroke-[2.2]" />
                      </button>
                    </div>

                    <div className="grid grid-cols-4 gap-2 pt-0.5">
                      {[5, 10, 25, 50].map((step) => (
                        <button
                          key={step}
                          type="button"
                          onClick={() =>
                            setEditStockValue(String(parsedNext + step))
                          }
                          className="h-8 rounded-[10px] border border-neutral-200/80 bg-neutral-50 text-[12px] font-bold text-neutral-700 tabular-nums transition-colors hover:border-[#B5E354] hover:bg-[#F2FBE0] hover:text-neutral-950 active:scale-95 dark:border-border dark:bg-muted/50 dark:text-foreground"
                        >
                          +{step}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Catatan */}
                  <div className="space-y-1.5">
                    <Label htmlFor="quick-stock-note">
                      {t("Catatan (Opsional)", "Note (Optional)")}
                    </Label>
                    <Input
                      id="quick-stock-note"
                      value={editNote}
                      onChange={(e) => setEditNote(e.target.value)}
                      placeholder={t(
                        "Contoh: Restock supplier / opname",
                        "e.g. Supplier restock / stocktake"
                      )}
                      className="h-11 rounded-[14px]"
                    />
                  </div>
                </div>

                <DrawerFooter className="flex-row gap-2.5 border-t px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                  <DrawerClose
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        className="h-11 flex-1 rounded-[14px] font-bold"
                      />
                    }
                  >
                    {t("Batal", "Cancel")}
                  </DrawerClose>
                  <Button
                    type="button"
                    onClick={handleSaveQuickAdjust}
                    className="h-11 flex-[1.5] rounded-[14px] bg-[#A3E60D] font-bold text-neutral-950 hover:bg-[#95D60A]"
                  >
                    <CheckIcon className="size-4 stroke-[2.5]" />
                    {t("Simpan Stok", "Save Stock")}
                  </Button>
                </DrawerFooter>
              </>
            )
          })()}
        </DrawerContent>
      </Drawer>
    </div>
  )
}
