import * as React from "react"
import { toast } from "sonner"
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
  HistoryIcon,
  MinusIcon,
  PackageSearchIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
} from "lucide-react"

type StockStatusFilter = "all" | "safe" | "low" | "empty"
type StockSortMode = "stock_asc" | "stock_desc" | "name_asc" | "name_desc"

export function PosStockView({
  products,
  setProducts,
  setStockMovements,
  onBack,
  onOpenHistory,
}: {
  products: PosProduct[]
  setProducts: React.Dispatch<React.SetStateAction<PosProduct[]>>
  stockMovements: PosStockMovement[]
  setStockMovements: React.Dispatch<React.SetStateAction<PosStockMovement[]>>
  onBack?: () => void
  onOpenHistory?: () => void
}) {
  const [searchQuery, setSearchQuery] = React.useState("")
  const [statusFilter, setStatusFilter] =
    React.useState<StockStatusFilter>("all")
  const [categoryFilter, setCategoryFilter] = React.useState<string>("Semua")
  const [sortMode, setSortMode] = React.useState<StockSortMode>("stock_asc")

  // Drawer set stok manual (opname cepat)
  const [editTarget, setEditTarget] = React.useState<PosProduct | null>(null)
  const [editStockValue, setEditStockValue] = React.useState<string>("0")
  const [editNote, setEditNote] = React.useState<string>("")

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
      if (p.stock <= 0) empty += 1
      else if (p.stock <= p.minStock) low += 1
      else safe += 1
    }
    return { all: activeProducts.length, safe, low, empty }
  }, [activeProducts])

  const filteredProducts = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = activeProducts.filter((p) => {
      if (statusFilter === "safe" && p.stock <= p.minStock) return false
      if (statusFilter === "low" && (p.stock <= 0 || p.stock > p.minStock)) {
        return false
      }
      if (statusFilter === "empty" && p.stock > 0) return false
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
      if (sortMode === "name_asc") return a.name.localeCompare(b.name, "id")
      return b.name.localeCompare(a.name, "id")
    })
  }, [activeProducts, searchQuery, statusFilter, categoryFilter, sortMode])

  const sortLabel =
    sortMode === "stock_asc"
      ? "Stok Terendah"
      : sortMode === "stock_desc"
        ? "Stok Tertinggi"
        : sortMode === "name_asc"
          ? "Nama A-Z"
          : "Nama Z-A"

  const cycleSort = () => {
    const next: Record<StockSortMode, StockSortMode> = {
      stock_asc: "stock_desc",
      stock_desc: "name_asc",
      name_asc: "name_desc",
      name_desc: "stock_asc",
    }
    setSortMode(next[sortMode])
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

    const now = new Date()
    const timestamp = now.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    })
    const movement: PosStockMovement = {
      id: `MOV-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp,
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      type: delta > 0 ? "Restock" : "Opname",
      delta,
      beforeStock: product.stock,
      afterStock: safeNext,
      note,
    }
    setStockMovements((prev) => [movement, ...prev])
  }

  const openQuickAdjust = (product: PosProduct) => {
    setEditTarget(product)
    setEditStockValue(String(product.stock))
    setEditNote("")
  }

  const handleSaveQuickAdjust = () => {
    if (!editTarget) return
    const parsed = Number(editStockValue)
    if (!Number.isFinite(parsed) || parsed < 0) {
      toast.error("Masukkan jumlah stok yang valid (≥ 0)")
      return
    }
    updateProductStock(
      editTarget,
      parsed,
      editNote.trim() || "Penyesuaian stok manual"
    )
    toast.success(`Stok "${editTarget.name}" diperbarui menjadi ${Math.round(parsed)}`)
    setEditTarget(null)
  }

  return (
    <div className="flex flex-col gap-3.5 px-4 lg:px-6">
      {/* Sticky Header Kelola Stok */}
      <div className="sticky top-0 z-20 -mx-4 flex items-center justify-between gap-3 border-b border-neutral-100/80 bg-background/90 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 backdrop-blur-md supports-[backdrop-filter]:bg-background/80 lg:-mx-6 lg:px-6 dark:border-border/60">
        <div className="flex min-w-0 items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Kembali"
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-800 transition-colors hover:bg-neutral-200 active:scale-95 dark:bg-muted dark:text-foreground"
            >
              <ChevronLeftIcon className="size-5 stroke-[2.2]" />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-[18px] font-extrabold leading-tight tracking-tight text-neutral-950 dark:text-foreground">
              Kelola Stok
            </h1>
            <p className="truncate text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
              Pantau dan perbarui stok produk Anda
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenHistory}
          aria-label="Riwayat stok"
          title="Riwayat Stok"
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-800 transition-colors hover:bg-neutral-200 active:scale-95 dark:bg-muted dark:text-foreground"
        >
          <HistoryIcon className="size-5 stroke-[1.9]" />
        </button>
      </div>

      {/* Baris Cari + Sortir */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-neutral-400" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama atau SKU..."
            className="h-11 rounded-[14px] border-neutral-200/80 bg-white pl-10 text-sm dark:border-border dark:bg-card"
          />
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
          { id: "all", label: `Semua (${counts.all})` },
          { id: "safe", label: `Aman (${counts.safe})` },
          ...(counts.low > 0
            ? [{ id: "low", label: `Menipis (${counts.low})` }]
            : []),
          ...(counts.empty > 0
            ? [{ id: "empty", label: `Habis (${counts.empty})` }]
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
              {cat}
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
            Tidak ada produk ditemukan
          </p>
          <p className="mt-1 max-w-[260px] text-[12.5px] font-medium text-neutral-500 dark:text-muted-foreground">
            Coba ubah kata kunci pencarian atau reset filter yang sedang aktif.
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
              <span>Reset Filter</span>
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2.5 pb-4">
          {filteredProducts.map((product) => {
            const isEmpty = product.stock <= 0
            const isLow =
              product.stock > 0 && product.stock <= product.minStock

            return (
              <div
                key={product.id}
                className="flex items-center gap-3 rounded-[18px] border border-neutral-100 bg-white px-3.5 py-3 shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card"
              >
                {/* Thumbnail */}
                <div className="flex size-[52px] shrink-0 items-center justify-center overflow-hidden rounded-[13px] bg-[#F5F7F9] dark:bg-muted">
                  {product.image ? (
                    <img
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
                  <p className="mt-1 truncate text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                    <span className="tabular-nums">
                      {formatRupiah(product.price)}
                    </span>
                    <span className="mx-1.5 text-neutral-300">&bull;</span>
                    <span className="font-mono text-[11px]">{product.sku}</span>
                  </p>
                </div>

                {/* Inline Stock Stepper */}
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={product.stock <= 0}
                    aria-label={`Kurangi stok ${product.name}`}
                    onClick={() =>
                      updateProductStock(
                        product,
                        product.stock - 1,
                        "Pengurangan stok cepat"
                      )
                    }
                    className="flex size-9 items-center justify-center rounded-[11px] bg-[#F4F6F8] text-neutral-700 transition-colors hover:bg-neutral-200/70 active:scale-95 disabled:opacity-40 dark:bg-muted dark:text-foreground"
                  >
                    <MinusIcon className="size-4 stroke-[2]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => openQuickAdjust(product)}
                    title="Tap untuk ubah stok manual"
                    className={cn(
                      "flex h-9 min-w-[46px] items-center justify-center rounded-[11px] border px-2 text-[14px] font-extrabold tabular-nums transition-transform active:scale-95",
                      isEmpty
                        ? "border-red-200 bg-red-50 text-red-600 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-400"
                        : isLow
                          ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
                          : "border-[#A7F3D0] bg-[#ECFDF5] text-[#059669] dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300"
                    )}
                  >
                    {product.stock}
                  </button>

                  <button
                    type="button"
                    aria-label={`Tambah stok ${product.name}`}
                    onClick={() =>
                      updateProductStock(
                        product,
                        product.stock + 1,
                        "Penambahan stok cepat"
                      )
                    }
                    className="flex size-9 items-center justify-center rounded-[11px] bg-[#F4F6F8] text-neutral-700 transition-colors hover:bg-neutral-200/70 active:scale-95 dark:bg-muted dark:text-foreground"
                  >
                    <PlusIcon className="size-4 stroke-[2]" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Drawer Atur Stok Manual */}
      <Drawer
        open={editTarget !== null}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null)
        }}
      >
        <DrawerContent className="sm:mx-auto sm:max-w-md sm:border-x">
          {editTarget && (
            <>
              <DrawerHeader className="px-5 pt-4 pb-2 text-left">
                <DrawerTitle className="text-[17px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                  Atur Stok Manual
                </DrawerTitle>
                <DrawerDescription className="text-[12.5px] text-neutral-500 dark:text-muted-foreground">
                  {editTarget.name} &bull; {editTarget.sku}
                </DrawerDescription>
              </DrawerHeader>

              <div className="space-y-3.5 px-5 py-2">
                <div className="space-y-1.5">
                  <Label htmlFor="quick-stock-value">Jumlah Stok Baru</Label>
                  <Input
                    id="quick-stock-value"
                    type="number"
                    min={0}
                    value={editStockValue}
                    onChange={(e) => setEditStockValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSaveQuickAdjust()
                    }}
                    className="h-11 rounded-[14px] text-base font-bold tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="quick-stock-note">Catatan (Opsional)</Label>
                  <Input
                    id="quick-stock-note"
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    placeholder="Contoh: Restock supplier / opname"
                    className="h-11 rounded-[14px]"
                  />
                </div>
              </div>

              <DrawerFooter className="flex-row gap-2.5 px-5 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                <DrawerClose
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11 flex-1 rounded-[14px] font-bold"
                    />
                  }
                >
                  Batal
                </DrawerClose>
                <Button
                  type="button"
                  onClick={handleSaveQuickAdjust}
                  className="h-11 flex-[1.4] rounded-[14px] bg-[#A3E60D] font-bold text-neutral-950 hover:bg-[#95D60A]"
                >
                  <CheckIcon className="size-4 stroke-[2.5]" />
                  Simpan Stok
                </Button>
              </DrawerFooter>
            </>
          )}
        </DrawerContent>
      </Drawer>
    </div>
  )
}
