import * as React from "react"
import { toast } from "sonner"
import { BarcodeCameraSheet } from "@/components/barcode-camera-sheet"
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useBarcodeScanner } from "@/hooks/use-barcode-scanner"
import {
  type PosProduct,
  type PosStockMovement,
  type StockMovementType,
} from "@/lib/pos-catalog"
import {
  ArrowDownUpIcon,
  CameraIcon,
  ClipboardCheckIcon,
  PackageIcon,
  PackagePlusIcon,
  SearchIcon,
} from "lucide-react"

interface StockRow {
  key: string
  productId: string
  variantId?: string
  name: string
  variantName?: string
  category: string
  sku: string
  barcode: string
  image?: string
  stock: number
  minStock: number
}

type AdjustmentMode = "Restock" | "Opname"

export function PosStockView({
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
  const [activeTab, setActiveTab] = React.useState<"stok" | "mutasi">("stok")
  const [searchQuery, setSearchQuery] = React.useState("")
  const [stockFilter, setStockFilter] = React.useState<
    "all" | "low" | "negative" | "safe"
  >("all")
  const [movementFilter, setMovementFilter] = React.useState<string>("Semua")
  const [cameraOpen, setCameraOpen] = React.useState(false)

  // Sheet Restock / Opname
  const [adjustTarget, setAdjustTarget] = React.useState<StockRow | null>(null)
  const [adjustMode, setAdjustMode] = React.useState<AdjustmentMode>("Restock")
  const [adjustValue, setAdjustValue] = React.useState<number>(0)
  const [adjustNote, setAdjustNote] = React.useState("")

  const stockRows = React.useMemo<StockRow[]>(() => {
    const rows: StockRow[] = []
    for (const p of products) {
      if (p.archived) continue
      if (p.variants && p.variants.length > 0) {
        for (const v of p.variants) {
          rows.push({
            key: `${p.id}:${v.id}`,
            productId: p.id,
            variantId: v.id,
            name: p.name,
            variantName: v.name,
            category: p.category,
            sku: v.sku,
            barcode: v.barcode,
            image: p.image,
            stock: v.stock,
            minStock: p.minStock,
          })
        }
      } else {
        rows.push({
          key: p.id,
          productId: p.id,
          name: p.name,
          category: p.category,
          sku: p.sku,
          barcode: p.barcode,
          image: p.image,
          stock: p.stock,
          minStock: p.minStock,
        })
      }
    }
    return rows
  }, [products])

  const stats = React.useMemo(() => {
    const totalUnits = stockRows.reduce((sum, r) => sum + r.stock, 0)
    const lowCount = stockRows.filter((r) => r.stock <= r.minStock).length
    const emptyOrNegativeCount = stockRows.filter((r) => r.stock <= 0).length
    return {
      totalUnits,
      lowCount,
      emptyOrNegativeCount,
      movementCount: stockMovements.length,
    }
  }, [stockRows, stockMovements.length])

  const filteredRows = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return stockRows.filter((row) => {
      if (stockFilter === "low" && row.stock > row.minStock) return false
      if (stockFilter === "negative" && row.stock >= 0) return false
      if (stockFilter === "safe" && row.stock <= row.minStock) return false
      if (!q) return true
      return (
        row.name.toLowerCase().includes(q) ||
        (row.variantName?.toLowerCase().includes(q) ?? false) ||
        row.sku.toLowerCase().includes(q) ||
        row.barcode.toLowerCase().includes(q)
      )
    })
  }, [stockRows, searchQuery, stockFilter])

  const filteredMovements = React.useMemo(() => {
    if (movementFilter === "Semua") return stockMovements
    return stockMovements.filter((m) => m.type === movementFilter)
  }, [stockMovements, movementFilter])

  useBarcodeScanner({
    enabled: !adjustTarget && !cameraOpen,
    onScan: (code) => {
      setSearchQuery(code)
      setActiveTab("stok")
      toast.info(`Filter stok untuk barcode: ${code}`)
    },
  })

  const openAdjustSheet = (row: StockRow, mode: AdjustmentMode) => {
    setAdjustTarget(row)
    setAdjustMode(mode)
    setAdjustValue(mode === "Restock" ? 10 : row.stock)
    setAdjustNote(
      mode === "Restock" ? "Restock barang masuk" : "Penyesuaian stock opname"
    )
  }

  const submitAdjustment = () => {
    if (!adjustTarget) return

    const beforeStock = adjustTarget.stock
    let afterStock = beforeStock
    let delta = 0

    if (adjustMode === "Restock") {
      if (adjustValue <= 0) {
        toast.error("Jumlah restock harus lebih dari 0")
        return
      }
      delta = adjustValue
      afterStock = beforeStock + delta
    } else {
      afterStock = adjustValue
      delta = afterStock - beforeStock
      if (delta === 0) {
        toast.info("Tidak ada perubahan stok pada opname ini")
        setAdjustTarget(null)
        return
      }
    }

    setProducts((prev) =>
      prev.map((product) => {
        if (product.id !== adjustTarget.productId) return product

        if (
          adjustTarget.variantId &&
          product.variants &&
          product.variants.length > 0
        ) {
          const updatedVariants = product.variants.map((v) =>
            v.id === adjustTarget.variantId ? { ...v, stock: afterStock } : v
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
      productId: adjustTarget.productId,
      variantId: adjustTarget.variantId,
      productName: adjustTarget.name,
      variantName: adjustTarget.variantName,
      sku: adjustTarget.sku,
      type: adjustMode,
      delta,
      beforeStock,
      afterStock,
      note: adjustNote.trim() || adjustMode,
    }
    setStockMovements((prev) => [newMovement, ...prev])

    toast.success(
      `${adjustMode} ${adjustTarget.name}${
        adjustTarget.variantName ? ` (${adjustTarget.variantName})` : ""
      } berhasil (${beforeStock} → ${afterStock})`
    )
    setAdjustTarget(null)
  }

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

  return (
    <div className="space-y-4 px-4 lg:px-6">
      {/* KPI Stok Lokal */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Unit Stok</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {stats.totalUnits}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Perlu Restock (≤ Min)</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-amber-600 dark:text-amber-400">
              {stats.lowCount}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Stok Habis / Minus</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-destructive">
              {stats.emptyOrNegativeCount}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Mutasi Tercatat</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {stats.movementCount}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Konten Utama Stok & Kartu Stok */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Manajemen Stok Lokal</CardTitle>
          <CardDescription>
            Pantau stok real-time, catat barang masuk (restock), dan lakukan
            stock opname
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as "stok" | "mutasi")}
          >
            <TabsList>
              <TabsTrigger value="stok">Stok Produk & Varian</TabsTrigger>
              <TabsTrigger value="mutasi">
                Kartu Stok ({stockMovements.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="stok" className="space-y-4 pt-2">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="flex flex-1 items-center gap-2">
                  <div className="relative flex-1 md:max-w-sm">
                    <SearchIcon className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
                    <Input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari produk, SKU, atau scan barcode..."
                      className="pl-9"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setCameraOpen(true)}
                    className="shrink-0 gap-1.5"
                  >
                    <CameraIcon className="size-4" />
                    <span className="hidden sm:inline">Scan Kamera</span>
                  </Button>
                </div>

                <Select
                  value={stockFilter}
                  onValueChange={(val) => {
                    if (
                      val === "all" ||
                      val === "low" ||
                      val === "negative" ||
                      val === "safe"
                    ) {
                      setStockFilter(val)
                    }
                  }}
                >
                  <SelectTrigger className="w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Stok</SelectItem>
                    <SelectItem value="low">Stok Menipis / Minus</SelectItem>
                    <SelectItem value="negative">Stok Minus (&lt; 0)</SelectItem>
                    <SelectItem value="safe">Stok Aman</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="overflow-hidden rounded-lg border">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      <TableHead>Produk / Varian</TableHead>
                      <TableHead>SKU / Barcode</TableHead>
                      <TableHead className="text-right">Stok Sistem</TableHead>
                      <TableHead className="text-right">Batas Min.</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRows.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={6}
                          className="h-24 text-center text-muted-foreground"
                        >
                          Tidak ada item stok yang cocok.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredRows.map((row) => {
                        const statusLabel =
                          row.stock < 0
                            ? "Minus (Overstock)"
                            : row.stock === 0
                              ? "Habis"
                              : row.stock <= row.minStock
                                ? "Menipis"
                                : "Aman"
                        const badgeVariant =
                          row.stock <= 0
                            ? "destructive"
                            : row.stock <= row.minStock
                              ? "outline"
                              : "secondary"

                        return (
                          <TableRow key={row.key}>
                            <TableCell>
                              <div className="flex items-center gap-3">
                                <div className="size-9 shrink-0 overflow-hidden rounded-md border bg-muted/40">
                                  {row.image ? (
                                    <img
                                      src={row.image}
                                      alt={row.name}
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                                      <PackageIcon className="size-4" />
                                    </div>
                                  )}
                                </div>
                                <div>
                                  <div className="font-medium">{row.name}</div>
                                  {row.variantName && (
                                    <div className="text-xs text-muted-foreground">
                                      Varian: {row.variantName}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="font-mono text-xs">{row.sku}</div>
                              <div className="font-mono text-[11px] text-muted-foreground">
                                {row.barcode || "-"}
                              </div>
                            </TableCell>
                            <TableCell className="text-right font-semibold tabular-nums">
                              {row.stock}
                            </TableCell>
                            <TableCell className="text-right tabular-nums text-muted-foreground">
                              {row.minStock}
                            </TableCell>
                            <TableCell>
                              <Badge variant={badgeVariant}>
                                {statusLabel}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => openAdjustSheet(row, "Restock")}
                                >
                                  <PackagePlusIcon className="size-3.5" />
                                  Restock
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => openAdjustSheet(row, "Opname")}
                                >
                                  <ClipboardCheckIcon className="size-3.5" />
                                  Opname
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        )
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>

            <TabsContent value="mutasi" className="space-y-4 pt-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <ArrowDownUpIcon className="size-4" />
                  <span>Riwayat perubahan stok lokal</span>
                </div>
                <Select
                  value={movementFilter}
                  onValueChange={(v) => {
                    if (v) setMovementFilter(v)
                  }}
                >
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Semua">Semua Jenis</SelectItem>
                    <SelectItem value="Restock">Restock</SelectItem>
                    <SelectItem value="Opname">Opname</SelectItem>
                    <SelectItem value="Penjualan">Penjualan</SelectItem>
                    <SelectItem value="Retur">Retur</SelectItem>
                    <SelectItem value="Rusak / Hilang">Rusak / Hilang</SelectItem>
                    <SelectItem value="Transfer">Transfer</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="overflow-hidden rounded-lg border">
                <Table>
                  <TableHeader className="bg-muted/50">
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
                    {filteredMovements.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className="h-24 text-center text-muted-foreground"
                        >
                          Belum ada riwayat mutasi stok.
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
                          <TableCell className="font-mono text-xs">
                            {m.sku}
                          </TableCell>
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
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Sheet Restock / Stock Opname */}
      <Sheet
        open={Boolean(adjustTarget)}
        onOpenChange={(open) => {
          if (!open) setAdjustTarget(null)
        }}
      >
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              {adjustMode === "Restock"
                ? "Catat Restock (Barang Masuk)"
                : "Stock Opname (Penyesuaian)"}
            </SheetTitle>
            <SheetDescription>
              {adjustTarget?.name}
              {adjustTarget?.variantName
                ? ` (${adjustTarget.variantName})`
                : ""}{" "}
              • {adjustTarget?.sku}
            </SheetDescription>
          </SheetHeader>

          {adjustTarget && (
            <div className="space-y-4 px-4">
              <div className="flex items-center justify-between rounded-lg bg-muted p-3 text-sm">
                <span>Stok Sistem Saat Ini</span>
                <span className="text-base font-bold tabular-nums">
                  {adjustTarget.stock} unit
                </span>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="adjust-value">
                  {adjustMode === "Restock"
                    ? "Jumlah Barang Masuk (+)"
                    : "Stok Fisik Aktual"}
                </Label>
                <Input
                  id="adjust-value"
                  type="number"
                  value={adjustValue}
                  onChange={(e) => setAdjustValue(Number(e.target.value) || 0)}
                  className="text-lg font-semibold tabular-nums"
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border p-3 text-sm">
                <span>
                  {adjustMode === "Restock"
                    ? "Estimasi Stok Setelah Restock"
                    : "Selisih Penyesuaian"}
                </span>
                <span className="font-bold tabular-nums">
                  {adjustMode === "Restock"
                    ? `${adjustTarget.stock + adjustValue} unit`
                    : `${
                        adjustValue - adjustTarget.stock >= 0 ? "+" : ""
                      }${adjustValue - adjustTarget.stock} unit`}
                </span>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="adjust-note">Catatan</Label>
                <Input
                  id="adjust-note"
                  value={adjustNote}
                  onChange={(e) => setAdjustNote(e.target.value)}
                  placeholder="Alasan / sumber perubahan stok..."
                />
              </div>
            </div>
          )}

          <SheetFooter className="pt-2">
            <Button className="w-full" onClick={submitAdjustment}>
              Simpan {adjustMode}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <BarcodeCameraSheet
        open={cameraOpen}
        onOpenChange={setCameraOpen}
        onDetected={(code) => {
          setSearchQuery(code)
          setActiveTab("stok")
          setCameraOpen(false)
        }}
      />
    </div>
  )
}
