import * as React from "react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  type PosProduct,
  type PosStockMovement,
  type StockMovementType,
} from "@/lib/pos-catalog"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  DownloadIcon,
  PlusIcon,
  SearchIcon,
} from "lucide-react"

interface SkuOption {
  key: string
  productId: string
  variantId?: string
  productName: string
  variantName?: string
  sku: string
  stock: number
}

const MUTATION_TYPES: StockMovementType[] = [
  "Restock",
  "Opname",
  "Penjualan",
  "Retur",
  "Rusak / Hilang",
  "Transfer",
]

const MANUAL_MUTATION_TYPES: StockMovementType[] = [
  "Restock",
  "Retur",
  "Opname",
  "Rusak / Hilang",
  "Transfer",
]

function movementBadgeVariant(
  type: StockMovementType
): "default" | "secondary" | "destructive" | "outline" {
  switch (type) {
    case "Restock":
    case "Retur":
      return "secondary"
    case "Opname":
      return "outline"
    case "Penjualan":
    case "Rusak / Hilang":
    case "Transfer":
      return "destructive"
  }
}

export function PosStockMutationView({
  products,
  setProducts,
  stockMovements,
  setStockMovements,
}: {
  products: PosProduct[]
  setProducts: React.Dispatch<React.SetStateAction<PosProduct[]>>
  stockMovements: PosStockMovement[]
  setStockMovements: React.Dispatch<React.SetStateAction<PosStockMovement[]>>
}) {
  const [searchQuery, setSearchQuery] = React.useState("")
  const [typeFilter, setTypeFilter] = React.useState<string>("Semua")
  const [directionFilter, setDirectionFilter] = React.useState<
    "all" | "in" | "out"
  >("all")

  // Sheet Catat Mutasi Manual
  const [sheetOpen, setSheetOpen] = React.useState(false)
  const [selectedSkuKey, setSelectedSkuKey] = React.useState<string>("")
  const [mutationType, setMutationType] =
    React.useState<StockMovementType>("Restock")
  const [qtyInput, setQtyInput] = React.useState<number>(1)
  const [noteInput, setNoteInput] = React.useState("")

  const skuOptions = React.useMemo<SkuOption[]>(() => {
    const list: SkuOption[] = []
    for (const p of products) {
      if (p.archived) continue
      if (p.variants && p.variants.length > 0) {
        for (const v of p.variants) {
          list.push({
            key: `${p.id}:${v.id}`,
            productId: p.id,
            variantId: v.id,
            productName: p.name,
            variantName: v.name,
            sku: v.sku,
            stock: v.stock,
          })
        }
      } else {
        list.push({
          key: p.id,
          productId: p.id,
          productName: p.name,
          sku: p.sku,
          stock: p.stock,
        })
      }
    }
    return list
  }, [products])

  const filteredMovements = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return stockMovements.filter((m) => {
      if (typeFilter !== "Semua" && m.type !== typeFilter) return false
      if (directionFilter === "in" && m.delta <= 0) return false
      if (directionFilter === "out" && m.delta >= 0) return false
      if (!q) return true
      return (
        m.productName.toLowerCase().includes(q) ||
        (m.variantName?.toLowerCase().includes(q) ?? false) ||
        m.sku.toLowerCase().includes(q) ||
        m.note.toLowerCase().includes(q)
      )
    })
  }, [stockMovements, searchQuery, typeFilter, directionFilter])

  const stats = React.useMemo(() => {
    let totalIn = 0
    let totalOut = 0
    for (const m of filteredMovements) {
      if (m.delta > 0) totalIn += m.delta
      else if (m.delta < 0) totalOut += Math.abs(m.delta)
    }
    return {
      count: filteredMovements.length,
      totalIn,
      totalOut,
      net: totalIn - totalOut,
    }
  }, [filteredMovements])

  const selectedOption = React.useMemo(
    () => skuOptions.find((o) => o.key === selectedSkuKey) ?? skuOptions[0],
    [skuOptions, selectedSkuKey]
  )

  const computedDelta = React.useMemo(() => {
    if (mutationType === "Restock" || mutationType === "Retur") {
      return Math.abs(qtyInput)
    }
    if (mutationType === "Rusak / Hilang" || mutationType === "Transfer") {
      return -Math.abs(qtyInput)
    }
    // Opname: langsung pakai angka +/- dari input
    return qtyInput
  }, [mutationType, qtyInput])

  const openCreateSheet = () => {
    if (skuOptions.length > 0 && !selectedSkuKey) {
      setSelectedSkuKey(skuOptions[0].key)
    }
    setMutationType("Restock")
    setQtyInput(5)
    setNoteInput("")
    setSheetOpen(true)
  }

  const handleSaveMutation = () => {
    if (!selectedOption) {
      toast.error("Pilih produk / SKU terlebih dahulu")
      return
    }
    if (computedDelta === 0) {
      toast.error("Jumlah perubahan stok tidak boleh 0")
      return
    }

    const beforeStock = selectedOption.stock
    const afterStock = beforeStock + computedDelta

    setProducts((prev) =>
      prev.map((product) => {
        if (product.id !== selectedOption.productId) return product
        if (
          selectedOption.variantId &&
          product.variants &&
          product.variants.length > 0
        ) {
          const updatedVariants = product.variants.map((v) =>
            v.id === selectedOption.variantId ? { ...v, stock: afterStock } : v
          )
          const totalStock = updatedVariants.reduce(
            (sum, v) => sum + v.stock,
            0
          )
          return { ...product, variants: updatedVariants, stock: totalStock }
        }
        return { ...product, stock: afterStock }
      })
    )

    const now = new Date()
    const timestamp = now.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    })
    const newMovement: PosStockMovement = {
      id: `MOV-${Date.now()}`,
      timestamp,
      productId: selectedOption.productId,
      variantId: selectedOption.variantId,
      productName: selectedOption.productName,
      variantName: selectedOption.variantName,
      sku: selectedOption.sku,
      type: mutationType,
      delta: computedDelta,
      beforeStock,
      afterStock,
      note: noteInput.trim() || mutationType,
    }
    setStockMovements((prev) => [newMovement, ...prev])
    setSheetOpen(false)
    toast.success(
      `Mutasi ${mutationType} dicatat: ${selectedOption.productName} (${
        computedDelta > 0 ? `+${computedDelta}` : computedDelta
      })`
    )
  }

  const handleExportCsv = () => {
    if (filteredMovements.length === 0) {
      toast.error("Tidak ada data mutasi untuk diekspor")
      return
    }
    const headers = [
      "ID",
      "Waktu",
      "Produk",
      "Varian",
      "SKU",
      "Jenis Mutasi",
      "Perubahan",
      "Stok Sebelum",
      "Stok Sesudah",
      "Catatan",
    ]
    const escapeCsv = (val: string | number | undefined) => {
      const str = String(val ?? "")
      return `"${str.replace(/"/g, '""')}"`
    }
    const rows = filteredMovements.map((m) =>
      [
        m.id,
        m.timestamp,
        m.productName,
        m.variantName ?? "",
        m.sku,
        m.type,
        m.delta,
        m.beforeStock,
        m.afterStock,
        m.note,
      ]
        .map(escapeCsv)
        .join(",")
    )
    const csvContent = [headers.join(","), ...rows].join("\n")
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `mutasi-stok-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
    toast.success("Riwayat mutasi stok berhasil diekspor ke CSV")
  }

  return (
    <div className="space-y-4 px-4 lg:px-6">
      {/* KPI Mutasi Stok */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Mutasi</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{stats.count}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1">
              <ArrowUpIcon className="size-3.5 text-emerald-500" />
              Barang Masuk (+)
            </CardDescription>
            <CardTitle className="text-2xl tabular-nums text-emerald-600 dark:text-emerald-400">
              +{stats.totalIn}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1">
              <ArrowDownIcon className="size-3.5 text-destructive" />
              Barang Keluar (-)
            </CardDescription>
            <CardTitle className="text-2xl tabular-nums text-destructive">
              -{stats.totalOut}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Selisih Bersih (Net)</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {stats.net > 0 ? `+${stats.net}` : stats.net}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Tabel Mutasi Stok */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Riwayat Mutasi Stok</CardTitle>
            <CardDescription>
              Log lengkap keluar-masuk stok dari penjualan kasir, restock,
              opname, retur, hingga barang rusak/transfer
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleExportCsv}>
              <DownloadIcon className="size-4" />
              Ekspor CSV
            </Button>
            <Button size="sm" onClick={openCreateSheet}>
              <PlusIcon className="size-4" />
              Catat Mutasi
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1 md:max-w-sm">
              <SearchIcon className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari produk, SKU, atau catatan..."
                className="pl-9"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={typeFilter}
                onValueChange={(v) => {
                  if (v) setTypeFilter(v)
                }}
              >
                <SelectTrigger className="w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Semua">Semua Jenis</SelectItem>
                  {MUTATION_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={directionFilter}
                onValueChange={(v) => {
                  if (v === "all" || v === "in" || v === "out") {
                    setDirectionFilter(v)
                  }
                }}
              >
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Masuk & Keluar</SelectItem>
                  <SelectItem value="in">Masuk (+)</SelectItem>
                  <SelectItem value="out">Keluar (-)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Waktu</TableHead>
                  <TableHead>Produk / Varian</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead>Jenis Mutasi</TableHead>
                  <TableHead className="text-right">Perubahan</TableHead>
                  <TableHead className="text-right">Stok (Awal → Akhir)</TableHead>
                  <TableHead>Catatan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMovements.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="h-24 text-center text-muted-foreground"
                    >
                      Tidak ada catatan mutasi stok yang cocok.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredMovements.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell className="tabular-nums text-muted-foreground">
                        {m.timestamp}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{m.productName}</div>
                        {m.variantName && (
                          <div className="text-xs text-muted-foreground">
                            {m.variantName}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{m.sku}</TableCell>
                      <TableCell>
                        <Badge variant={movementBadgeVariant(m.type)}>
                          {m.type}
                        </Badge>
                      </TableCell>
                      <TableCell
                        className={`text-right font-semibold tabular-nums ${
                          m.delta > 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-destructive"
                        }`}
                      >
                        {m.delta > 0 ? `+${m.delta}` : m.delta}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <span className="text-xs text-muted-foreground">
                          {m.beforeStock} →{" "}
                        </span>
                        <span className="font-medium">{m.afterStock}</span>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {m.note}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Sheet Catat Mutasi Manual */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Catat Mutasi Stok</SheetTitle>
            <SheetDescription>
              Tambahkan mutasi stok manual dan perbarui stok produk secara
              otomatis.
            </SheetDescription>
          </SheetHeader>

          <div className="space-y-4 px-4">
            <div className="space-y-1.5">
              <Label>Produk / SKU</Label>
              <Select
                value={selectedOption?.key ?? ""}
                onValueChange={(val) => {
                  if (val) setSelectedSkuKey(val)
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih produk..." />
                </SelectTrigger>
                <SelectContent>
                  {skuOptions.map((opt) => (
                    <SelectItem key={opt.key} value={opt.key}>
                      {opt.productName}
                      {opt.variantName ? ` (${opt.variantName})` : ""} — Stok{" "}
                      {opt.stock}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Jenis Mutasi</Label>
              <Select
                value={mutationType}
                onValueChange={(val) => {
                  if (val) setMutationType(val as StockMovementType)
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MANUAL_MUTATION_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mutation-qty">
                {mutationType === "Opname"
                  ? "Selisih Penyesuaian (+/-)"
                  : mutationType === "Restock" || mutationType === "Retur"
                    ? "Jumlah Masuk (+)"
                    : "Jumlah Keluar (-)"}
              </Label>
              <Input
                id="mutation-qty"
                type="number"
                value={qtyInput}
                onChange={(e) => setQtyInput(Number(e.target.value) || 0)}
                className="text-lg font-semibold tabular-nums"
              />
            </div>

            {selectedOption && (
              <div className="flex items-center justify-between rounded-lg bg-muted p-3 text-sm">
                <span>Estimasi Stok</span>
                <span className="font-bold tabular-nums">
                  {selectedOption.stock} →{" "}
                  {selectedOption.stock + computedDelta} unit
                </span>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="mutation-note">Catatan / Alasan</Label>
              <Input
                id="mutation-note"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Contoh: Kirim ke cabang B / Kemasan bocor"
              />
            </div>
          </div>

          <SheetFooter className="pt-2">
            <Button className="w-full" onClick={handleSaveMutation}>
              Simpan Mutasi Stok
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}
