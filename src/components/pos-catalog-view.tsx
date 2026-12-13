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
import { Separator } from "@/components/ui/separator"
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useBarcodeScanner } from "@/hooks/use-barcode-scanner"
import {
  POS_CATEGORIES,
  PRODUCT_IMAGE_PRESETS,
  formatRupiah,
  type PosCategory,
  type PosProduct,
  type PosProductVariant,
} from "@/lib/pos-catalog"
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  CameraIcon,
  PackageIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  UploadIcon,
  XIcon,
} from "lucide-react"

interface ProductFormState {
  id?: string
  name: string
  category: PosCategory
  sku: string
  barcode: string
  price: number
  costPrice: number
  stock: number
  minStock: number
  image: string
  variants: PosProductVariant[]
}

const EMPTY_FORM: ProductFormState = {
  name: "",
  category: "Minuman",
  sku: "",
  barcode: "",
  price: 0,
  costPrice: 0,
  stock: 0,
  minStock: 5,
  image: "/products/kopi-susu.svg",
  variants: [],
}

export function PosCatalogView({
  products,
  setProducts,
}: {
  products: PosProduct[]
  setProducts: React.Dispatch<React.SetStateAction<PosProduct[]>>
}) {
  const [searchQuery, setSearchQuery] = React.useState("")
  const [categoryFilter, setCategoryFilter] = React.useState<string>("Semua")
  const [statusFilter, setStatusFilter] = React.useState<
    "active" | "low" | "archived" | "all"
  >("active")

  const [formOpen, setFormOpen] = React.useState(false)
  const [form, setForm] = React.useState<ProductFormState>(EMPTY_FORM)
  const [cameraMode, setCameraMode] = React.useState<
    "search" | "form-barcode" | null
  >(null)
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return

    if (!file.type.startsWith("image/")) {
      toast.error("File harus berupa gambar (PNG, JPG, WEBP, atau SVG)")
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Ukuran gambar maksimal 2 MB")
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setForm((prev) => ({ ...prev, image: reader.result as string }))
        toast.success(`Gambar "${file.name}" berhasil dimuat`)
      }
    }
    reader.readAsDataURL(file)
  }

  const stats = React.useMemo(() => {
    const active = products.filter((p) => !p.archived)
    const archived = products.filter((p) => p.archived)
    const lowStock = active.filter((p) => p.stock <= p.minStock)
    const totalSku = active.reduce(
      (sum, p) => sum + (p.variants?.length ? p.variants.length : 1),
      0
    )
    return {
      activeCount: active.length,
      archivedCount: archived.length,
      lowStockCount: lowStock.length,
      totalSku,
    }
  }, [products])

  const filteredProducts = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return products.filter((p) => {
      if (statusFilter === "active" && p.archived) return false
      if (statusFilter === "archived" && !p.archived) return false
      if (statusFilter === "low" && (p.archived || p.stock > p.minStock)) {
        return false
      }
      if (categoryFilter !== "Semua" && p.category !== categoryFilter) {
        return false
      }
      if (!q) return true
      const matchMain =
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
      const matchVar = p.variants?.some(
        (v) =>
          v.name.toLowerCase().includes(q) ||
          v.sku.toLowerCase().includes(q) ||
          v.barcode.toLowerCase().includes(q)
      )
      return matchMain || Boolean(matchVar)
    })
  }, [products, searchQuery, categoryFilter, statusFilter])

  useBarcodeScanner({
    enabled: !formOpen && cameraMode === null,
    onScan: (code) => {
      setSearchQuery(code)
      toast.info(`Mencari barcode: ${code}`)
    },
  })

  const openCreateForm = () => {
    setForm({
      ...EMPTY_FORM,
      sku: `PRD-${String(products.length + 1).padStart(3, "0")}`,
    })
    setFormOpen(true)
  }

  const openEditForm = (product: PosProduct) => {
    setForm({
      id: product.id,
      name: product.name,
      category: product.category,
      sku: product.sku,
      barcode: product.barcode,
      price: product.price,
      costPrice: product.costPrice ?? 0,
      stock: product.stock,
      minStock: product.minStock,
      image: product.image ?? "/products/kopi-susu.svg",
      variants: product.variants ? product.variants.map((v) => ({ ...v })) : [],
    })
    setFormOpen(true)
  }

  const addVariantRow = () => {
    const idx = form.variants.length + 1
    setForm((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        {
          id: `var-${Date.now()}-${idx}`,
          name: `Varian ${idx}`,
          sku: prev.sku ? `${prev.sku}-V${idx}` : `VAR-${idx}`,
          barcode: prev.barcode ? `${prev.barcode}${idx}` : "",
          price: prev.price || 0,
          stock: 0,
        },
      ],
    }))
  }

  const updateVariantRow = (
    id: string,
    patch: Partial<PosProductVariant>
  ) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((v) => (v.id === id ? { ...v, ...patch } : v)),
    }))
  }

  const removeVariantRow = (id: string) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.filter((v) => v.id !== id),
    }))
  }

  const handleSaveProduct = () => {
    if (!form.name.trim()) {
      toast.error("Nama produk wajib diisi")
      return
    }
    if (!form.sku.trim()) {
      toast.error("SKU produk wajib diisi")
      return
    }

    const hasVariants = form.variants.length > 0
    const computedPrice = hasVariants
      ? Math.min(...form.variants.map((v) => v.price || 0))
      : form.price
    const computedStock = hasVariants
      ? form.variants.reduce((sum, v) => sum + (v.stock || 0), 0)
      : form.stock

    if (form.id) {
      setProducts((prev) =>
        prev.map((p) =>
          p.id === form.id
            ? {
                ...p,
                name: form.name.trim(),
                category: form.category,
                sku: form.sku.trim(),
                barcode: form.barcode.trim(),
                price: computedPrice,
                costPrice: form.costPrice > 0 ? form.costPrice : undefined,
                stock: computedStock,
                minStock: form.minStock,
                image: form.image || undefined,
                variants: hasVariants ? form.variants : undefined,
              }
            : p
        )
      )
      toast.success(`Produk "${form.name.trim()}" diperbarui`)
    } else {
      const newProduct: PosProduct = {
        id: `prod-${Date.now()}`,
        name: form.name.trim(),
        category: form.category,
        sku: form.sku.trim(),
        barcode: form.barcode.trim(),
        price: computedPrice,
        costPrice: form.costPrice > 0 ? form.costPrice : undefined,
        stock: computedStock,
        minStock: form.minStock,
        image: form.image || undefined,
        archived: false,
        variants: hasVariants ? form.variants : undefined,
      }
      setProducts((prev) => [newProduct, ...prev])
      toast.success(`Produk "${newProduct.name}" ditambahkan ke katalog`)
    }

    setFormOpen(false)
  }

  const toggleArchive = (product: PosProduct) => {
    const nextArchived = !product.archived
    setProducts((prev) =>
      prev.map((p) =>
        p.id === product.id ? { ...p, archived: nextArchived } : p
      )
    )
    toast.info(
      nextArchived
        ? `"${product.name}" diarsipkan dari kasir`
        : `"${product.name}" diaktifkan kembali`
    )
  }

  return (
    <div className="space-y-4 px-4 lg:px-6">
      {/* Ringkasan Katalog */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Produk Aktif</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {stats.activeCount}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total SKU (Termasuk Varian)</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {stats.totalSku}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Stok Menipis / Minus</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-amber-600 dark:text-amber-400">
              {stats.lowStockCount}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Produk Diarsipkan</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-muted-foreground">
              {stats.archivedCount}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Tabel Katalog Produk */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Daftar Katalog Produk</CardTitle>
            <CardDescription>
              Kelola produk, varian, harga jual, HPP, SKU, dan barcode
            </CardDescription>
          </div>
          <Button onClick={openCreateForm}>
            <PlusIcon className="size-4" />
            Tambah Produk
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-1 items-center gap-2">
              <div className="relative flex-1 md:max-w-sm">
                <SearchIcon className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama, SKU, atau barcode..."
                  className="pl-9"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCameraMode("search")}
                className="shrink-0 gap-1.5"
              >
                <CameraIcon className="size-4" />
                <span className="hidden sm:inline">Scan Kamera</span>
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={statusFilter}
                onValueChange={(val) => {
                  if (
                    val === "active" ||
                    val === "low" ||
                    val === "archived" ||
                    val === "all"
                  ) {
                    setStatusFilter(val)
                  }
                }}
              >
                <SelectTrigger className="w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Produk Aktif</SelectItem>
                  <SelectItem value="low">Stok Menipis / Minus</SelectItem>
                  <SelectItem value="archived">Diarsipkan</SelectItem>
                  <SelectItem value="all">Semua Status</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Tabs value={categoryFilter} onValueChange={setCategoryFilter}>
            <TabsList className="flex-wrap">
              <TabsTrigger value="Semua">Semua</TabsTrigger>
              {POS_CATEGORIES.map((cat) => (
                <TabsTrigger key={cat} value={cat}>
                  {cat}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Produk</TableHead>
                  <TableHead>Kategori</TableHead>
                  <TableHead>SKU / Barcode</TableHead>
                  <TableHead className="text-right">Harga Jual</TableHead>
                  <TableHead className="text-right">Stok</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="h-24 text-center text-muted-foreground"
                    >
                      Tidak ada produk yang cocok dengan filter saat ini.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredProducts.map((product) => {
                    const isOut = product.stock <= 0
                    const isLow =
                      product.stock > 0 && product.stock <= product.minStock
                    const variantCount = product.variants?.length ?? 0

                    return (
                      <TableRow key={product.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="size-10 shrink-0 overflow-hidden rounded-md border bg-muted/40">
                              {product.image ? (
                                <img
                                  src={product.image}
                                  alt={product.name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                                  <PackageIcon className="size-4" />
                                </div>
                              )}
                            </div>
                            <div>
                              <div className="font-medium">{product.name}</div>
                              {variantCount > 0 && (
                                <Badge
                                  variant="outline"
                                  className="mt-0.5 text-[10px]"
                                >
                                  {variantCount} varian
                                </Badge>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{product.category}</Badge>
                        </TableCell>
                        <TableCell>
                          <div className="font-mono text-xs">{product.sku}</div>
                          <div className="font-mono text-[11px] text-muted-foreground">
                            {product.barcode || "-"}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="font-medium tabular-nums">
                            {formatRupiah(product.price)}
                            {variantCount > 0 ? "+" : ""}
                          </div>
                          {product.costPrice ? (
                            <div className="text-[11px] text-muted-foreground tabular-nums">
                              HPP {formatRupiah(product.costPrice)}
                            </div>
                          ) : null}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge
                            variant={
                              isOut
                                ? "destructive"
                                : isLow
                                  ? "outline"
                                  : "secondary"
                            }
                            className="tabular-nums"
                          >
                            {product.stock}
                          </Badge>
                          <div className="mt-0.5 text-[11px] text-muted-foreground">
                            Min. {product.minStock}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={product.archived ? "outline" : "secondary"}
                          >
                            {product.archived ? "Diarsipkan" : "Aktif"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8"
                              title="Edit produk"
                              onClick={() => openEditForm(product)}
                            >
                              <PencilIcon className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8"
                              title={
                                product.archived
                                  ? "Aktifkan produk"
                                  : "Arsipkan produk"
                              }
                              onClick={() => toggleArchive(product)}
                            >
                              {product.archived ? (
                                <ArchiveRestoreIcon className="size-4" />
                              ) : (
                                <ArchiveIcon className="size-4" />
                              )}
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
        </CardContent>
      </Card>

      {/* Sheet Tambah / Edit Produk */}
      <Sheet open={formOpen} onOpenChange={setFormOpen}>
        <SheetContent className="sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle>
              {form.id ? "Edit Produk" : "Tambah Produk Baru"}
            </SheetTitle>
            <SheetDescription>
              Perubahan langsung tersinkron ke tampilan Kasir (POS).
            </SheetDescription>
          </SheetHeader>

          <div className="space-y-4 px-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="prod-name">Nama Produk</Label>
                <Input
                  id="prod-name"
                  value={form.name}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="Contoh: Kopi Susu Gula Aren"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Kategori</Label>
                <Select
                  value={form.category}
                  onValueChange={(val) => {
                    if (POS_CATEGORIES.includes(val as PosCategory)) {
                      setForm((prev) => ({
                        ...prev,
                        category: val as PosCategory,
                      }))
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {POS_CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2 sm:col-span-2">
                <Label>Gambar Produk</Label>
                <div className="flex flex-wrap items-center gap-3 rounded-lg border p-3">
                  <div className="size-16 shrink-0 overflow-hidden rounded-lg border bg-muted/40">
                    {form.image ? (
                      <img
                        src={form.image}
                        alt={form.name || "Preview produk"}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                        <PackageIcon className="size-6" />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <UploadIcon className="size-3.5" />
                        Upload Gambar
                      </Button>
                      {form.image && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setForm((prev) => ({ ...prev, image: "" }))
                          }
                        >
                          <XIcon className="size-3.5" />
                          Hapus
                        </Button>
                      )}
                    </div>
                    <Select
                      value={
                        PRODUCT_IMAGE_PRESETS.some(
                          (p) => p.path === form.image
                        )
                          ? form.image
                          : ""
                      }
                      onValueChange={(val) => {
                        if (val) setForm((prev) => ({ ...prev, image: val }))
                      }}
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="Atau pilih ikon preset..." />
                      </SelectTrigger>
                      <SelectContent>
                        {PRODUCT_IMAGE_PRESETS.map((img) => (
                          <SelectItem key={img.path} value={img.path}>
                            {img.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prod-sku">SKU</Label>
                <Input
                  id="prod-sku"
                  value={form.sku}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, sku: e.target.value }))
                  }
                  className="font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prod-barcode">Barcode</Label>
                <div className="flex gap-1.5">
                  <Input
                    id="prod-barcode"
                    value={form.barcode}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, barcode: e.target.value }))
                    }
                    className="font-mono"
                    placeholder="899..."
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    title="Scan barcode dengan kamera"
                    onClick={() => setCameraMode("form-barcode")}
                  >
                    <CameraIcon className="size-4" />
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prod-price">Harga Jual (Rp)</Label>
                <Input
                  id="prod-price"
                  type="number"
                  min={0}
                  disabled={form.variants.length > 0}
                  value={
                    form.variants.length > 0
                      ? Math.min(...form.variants.map((v) => v.price || 0))
                      : form.price
                  }
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      price: Number(e.target.value) || 0,
                    }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prod-cost">Harga Modal / HPP (Rp)</Label>
                <Input
                  id="prod-cost"
                  type="number"
                  min={0}
                  value={form.costPrice || ""}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      costPrice: Number(e.target.value) || 0,
                    }))
                  }
                  placeholder="Opsional"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prod-stock">Stok Saat Ini</Label>
                <Input
                  id="prod-stock"
                  type="number"
                  disabled={form.variants.length > 0}
                  value={
                    form.variants.length > 0
                      ? form.variants.reduce(
                          (sum, v) => sum + (v.stock || 0),
                          0
                        )
                      : form.stock
                  }
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      stock: Number(e.target.value) || 0,
                    }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prod-min-stock">Batas Stok Minimum</Label>
                <Input
                  id="prod-min-stock"
                  type="number"
                  min={0}
                  value={form.minStock}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      minStock: Number(e.target.value) || 0,
                    }))
                  }
                />
              </div>
            </div>

            <Separator />

            {/* Varian Produk */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium">Varian Produk</div>
                  <div className="text-xs text-muted-foreground">
                    Opsional (mis. Hot/Ice, Regular/Large)
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={addVariantRow}
                >
                  <PlusIcon className="size-3.5" />
                  Tambah Varian
                </Button>
              </div>

              {form.variants.map((variant) => (
                <div
                  key={variant.id}
                  className="grid grid-cols-12 gap-2 rounded-lg border p-2.5"
                >
                  <div className="col-span-6 space-y-1">
                    <Label className="text-[11px]">Nama Varian</Label>
                    <Input
                      value={variant.name}
                      onChange={(e) =>
                        updateVariantRow(variant.id, { name: e.target.value })
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="col-span-5 space-y-1">
                    <Label className="text-[11px]">SKU Varian</Label>
                    <Input
                      value={variant.sku}
                      onChange={(e) =>
                        updateVariantRow(variant.id, { sku: e.target.value })
                      }
                      className="h-8 font-mono text-xs"
                    />
                  </div>
                  <div className="col-span-1 flex items-end justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 text-destructive"
                      onClick={() => removeVariantRow(variant.id)}
                    >
                      <Trash2Icon className="size-3.5" />
                    </Button>
                  </div>
                  <div className="col-span-5 space-y-1">
                    <Label className="text-[11px]">Barcode</Label>
                    <Input
                      value={variant.barcode}
                      onChange={(e) =>
                        updateVariantRow(variant.id, {
                          barcode: e.target.value,
                        })
                      }
                      className="h-8 font-mono text-xs"
                    />
                  </div>
                  <div className="col-span-4 space-y-1">
                    <Label className="text-[11px]">Harga (Rp)</Label>
                    <Input
                      type="number"
                      min={0}
                      value={variant.price}
                      onChange={(e) =>
                        updateVariantRow(variant.id, {
                          price: Number(e.target.value) || 0,
                        })
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="col-span-3 space-y-1">
                    <Label className="text-[11px]">Stok</Label>
                    <Input
                      type="number"
                      value={variant.stock}
                      onChange={(e) =>
                        updateVariantRow(variant.id, {
                          stock: Number(e.target.value) || 0,
                        })
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <SheetFooter className="pt-2">
            <Button className="w-full" onClick={handleSaveProduct}>
              {form.id ? "Simpan Perubahan" : "Simpan Produk"}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <BarcodeCameraSheet
        open={cameraMode !== null}
        onOpenChange={(open) => {
          if (!open) setCameraMode(null)
        }}
        onDetected={(code) => {
          if (cameraMode === "form-barcode") {
            setForm((prev) => ({ ...prev, barcode: code }))
            setCameraMode(null)
            toast.success(`Barcode diisi: ${code}`)
          } else {
            setSearchQuery(code)
            setCameraMode(null)
          }
        }}
      />
    </div>
  )
}
