import * as React from "react"
import { toast } from "sonner"
import { BarcodeCameraSheet } from "@/components/barcode-camera-sheet"
import { Button } from "@/components/ui/button"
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
import { useBarcodeScanner } from "@/hooks/use-barcode-scanner"
import {
  PRODUCT_IMAGE_PRESETS,
  UNCATEGORIZED_CATEGORY,
  formatRupiah,
  type PosCategory,
  type PosProduct,
  type PosProductVariant,
} from "@/lib/pos-catalog"
import {
  ArrowUpDownIcon,
  BoxIcon,
  CameraIcon,
  CheckIcon,
  ChevronLeftIcon,
  LayoutGridIcon,
  PackageIcon,
  PencilIcon,
  PlusIcon,
  ScanBarcodeIcon,
  SearchIcon,
  SquarePenIcon,
  Trash2Icon,
  UploadIcon,
  XIcon,
} from "lucide-react"
import { cn } from "@/lib/utils"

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
  categories,
  setCategories,
  onBack,
}: {
  products: PosProduct[]
  setProducts: React.Dispatch<React.SetStateAction<PosProduct[]>>
  categories: PosCategory[]
  setCategories: React.Dispatch<React.SetStateAction<PosCategory[]>>
  onBack?: () => void
}) {
  const [searchQuery, setSearchQuery] = React.useState("")
  const [categoryFilter, setCategoryFilter] = React.useState<string>("Semua")
  const [statusFilter, setStatusFilter] = React.useState<
    "active" | "low" | "archived" | "all"
  >("active")
  const [sortOrder, setSortOrder] = React.useState<
    "name_asc" | "name_desc" | "price_asc" | "price_desc"
  >("name_asc")

  const [subPage, setSubPage] = React.useState<
    "list" | "product-form" | "categories"
  >("list")
  const [form, setForm] = React.useState<ProductFormState>(EMPTY_FORM)
  const [newCategoryName, setNewCategoryName] = React.useState("")
  const [editingCategory, setEditingCategory] = React.useState<string | null>(
    null
  )
  const [editingCategoryValue, setEditingCategoryValue] = React.useState("")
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
    const list = products.filter((p) => {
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

    if (sortOrder === "name_asc") {
      return [...list].sort((a, b) => a.name.localeCompare(b.name, "id"))
    }
    if (sortOrder === "name_desc") {
      return [...list].sort((a, b) => b.name.localeCompare(a.name, "id"))
    }
    if (sortOrder === "price_asc") {
      return [...list].sort((a, b) => a.price - b.price)
    }
    return [...list].sort((a, b) => b.price - a.price)
  }, [products, searchQuery, categoryFilter, statusFilter, sortOrder])

  const sortLabel =
    sortOrder === "name_asc"
      ? "A-Z"
      : sortOrder === "name_desc"
        ? "Z-A"
        : sortOrder === "price_asc"
          ? "Murah"
          : "Mahal"

  const cycleSortOrder = () => {
    const next: Record<typeof sortOrder, typeof sortOrder> = {
      name_asc: "name_desc",
      name_desc: "price_asc",
      price_asc: "price_desc",
      price_desc: "name_asc",
    }
    setSortOrder(next[sortOrder])
  }

  useBarcodeScanner({
    enabled: subPage === "list" && cameraMode === null,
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
    setSubPage("product-form")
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
    setSubPage("product-form")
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

    setSubPage("list")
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

  const handleAddCategory = () => {
    const trimmed = newCategoryName.trim()
    if (!trimmed) {
      toast.error("Nama kategori tidak boleh kosong")
      return
    }
    if (categories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      toast.error(`Kategori "${trimmed}" sudah ada`)
      return
    }
    setCategories((prev) => [...prev, trimmed])
    setNewCategoryName("")
    toast.success(`Kategori "${trimmed}" ditambahkan`)
  }

  return (
    <>
      {subPage === "list" && (
    <div className="flex flex-col gap-3.5 px-4 lg:px-6">
      {/* Header Katalog Produk */}
      <div className="flex items-center justify-between gap-3 pt-1">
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
              Katalog Produk
            </h1>
            <p className="truncate text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
              Kelola produk, harga &amp; stok
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setSubPage("categories")}
            aria-label="Kelola kategori"
            title="Kelola Kategori"
            className="flex size-10 items-center justify-center rounded-full bg-neutral-100 text-neutral-800 transition-colors hover:bg-neutral-200 active:scale-95 dark:bg-muted dark:text-foreground"
          >
            <LayoutGridIcon className="size-5 stroke-[1.9]" />
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            className="flex h-10 items-center gap-1.5 rounded-[13px] bg-[#A3E60D] px-4 text-[13.5px] font-bold text-neutral-950 shadow-[0_3px_10px_rgba(163,230,13,0.28)] transition-colors hover:bg-[#95D60A] active:scale-95"
          >
            <PlusIcon className="size-4 stroke-[2.4]" />
            <span>Tambah</span>
          </button>
        </div>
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
          onClick={cycleSortOrder}
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-[14px] border border-neutral-200/80 bg-white px-3.5 text-[13px] font-bold text-neutral-800 transition-colors hover:bg-neutral-50 active:scale-95 dark:border-border dark:bg-card dark:text-foreground"
        >
          <ArrowUpDownIcon className="size-3.5 text-neutral-500 stroke-[2.2]" />
          <span>{sortLabel}</span>
        </button>
      </div>

      {/* Chip Kategori */}
      <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0">
        {["Semua", ...categories].map((cat) => {
          const isActive = categoryFilter === cat
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={cn(
                "h-9 shrink-0 rounded-[11px] px-4 text-[13px] font-semibold whitespace-nowrap transition-all active:scale-95",
                isActive
                  ? "bg-[#0F172A] text-white dark:bg-foreground dark:text-background"
                  : "border border-neutral-200/80 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-muted-foreground"
              )}
            >
              {cat}
            </button>
          )
        })}
        {stats.archivedCount > 0 && (
          <button
            type="button"
            onClick={() =>
              setStatusFilter((prev) =>
                prev === "archived" ? "active" : "archived"
              )
            }
            className={cn(
              "h-9 shrink-0 rounded-[11px] px-4 text-[13px] font-semibold whitespace-nowrap transition-all active:scale-95",
              statusFilter === "archived"
                ? "bg-amber-600 text-white"
                : "border border-neutral-200/80 bg-white text-neutral-600 dark:border-border dark:bg-card dark:text-muted-foreground"
            )}
          >
            Arsip ({stats.archivedCount})
          </button>
        )}
      </div>

      {/* Daftar Kartu Produk */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-[18px] border border-dashed py-12 text-center text-sm text-muted-foreground">
          Produk tidak ditemukan.
        </div>
      ) : (
        <div className="flex flex-col gap-2.5 pb-2">
          {filteredProducts.map((product) => {
            const isOut = product.stock <= 0
            const isLow =
              product.stock > 0 && product.stock <= product.minStock
            return (
              <div
                key={product.id}
                className="flex items-center gap-3.5 rounded-[18px] border border-neutral-100 bg-white px-3.5 py-3 shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card"
              >
                <div className="flex size-[58px] shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-[#F5F7F9] dark:bg-muted">
                  {product.image ? (
                    <img
                      src={product.image}
                      alt={product.name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <BoxIcon className="size-6 text-neutral-400" />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <p className="truncate text-[14.5px] font-bold leading-tight text-neutral-950 dark:text-foreground">
                    {product.name}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                      {product.category}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums",
                        isOut
                          ? "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400"
                          : isLow
                            ? "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                            : "bg-[#E7F8EE] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300"
                      )}
                    >
                      Stok: {product.stock}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span className="text-[14.5px] font-extrabold tracking-tight text-neutral-950 tabular-nums dark:text-foreground">
                      {formatRupiah(product.price)}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-neutral-600 dark:bg-muted dark:text-muted-foreground">
                      <ScanBarcodeIcon className="size-3 text-neutral-400" />
                      {product.sku}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditForm(product)}
                    aria-label={`Edit ${product.name}`}
                    className="flex size-9 items-center justify-center rounded-xl text-neutral-600 transition-colors hover:bg-neutral-100 active:scale-95 dark:text-muted-foreground dark:hover:bg-accent"
                  >
                    <SquarePenIcon className="size-[18px] stroke-[1.9]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleArchive(product)}
                    aria-label={
                      product.archived
                        ? `Aktifkan ${product.name}`
                        : `Hapus ${product.name}`
                    }
                    className="flex size-9 items-center justify-center rounded-xl text-[#EF4444] transition-colors hover:bg-red-50 active:scale-95 dark:hover:bg-red-500/10"
                  >
                    <Trash2Icon className="size-[18px] stroke-[1.9]" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
      )}

      {/* Halaman Tambah / Edit Produk */}
      {subPage === "product-form" && (
        <div className="flex flex-col gap-4 px-4 pb-6 lg:px-6">
          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setSubPage("list")}
                aria-label="Kembali ke katalog"
                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-800 transition-colors hover:bg-neutral-200 active:scale-95 dark:bg-muted dark:text-foreground"
              >
                <ChevronLeftIcon className="size-5 stroke-[2.2]" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-[18px] font-extrabold leading-tight tracking-tight text-neutral-950 dark:text-foreground">
                  {form.id ? "Edit Produk" : "Tambah Produk"}
                </h1>
                <p className="truncate text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                  {form.id
                    ? "Perbarui informasi produk, harga & stok"
                    : "Isi detail produk baru untuk katalog & kasir"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSaveProduct}
              className="flex h-10 shrink-0 items-center gap-1.5 rounded-[13px] bg-[#A3E60D] px-4 text-[13.5px] font-bold text-neutral-950 shadow-[0_3px_10px_rgba(163,230,13,0.28)] transition-colors hover:bg-[#95D60A] active:scale-95"
            >
              <CheckIcon className="size-4 stroke-[2.5]" />
              <span>Simpan</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Informasi Dasar */}
            <div className="space-y-4 rounded-[22px] border border-neutral-100 bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.025)] sm:p-5 lg:col-span-7 dark:border-border dark:bg-card">
              <h2 className="text-[11.5px] font-bold tracking-[0.14em] text-neutral-500 uppercase dark:text-muted-foreground">
                Informasi Produk
              </h2>

              <div className="flex flex-wrap items-center gap-3.5 rounded-[16px] border border-neutral-100 bg-[#F8FAF6] p-3 dark:border-border dark:bg-muted/40">
                <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-white shadow-xs dark:bg-muted">
                  {form.image ? (
                    <img
                      src={form.image}
                      alt={form.name || "Preview produk"}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <PackageIcon className="size-6 text-neutral-400" />
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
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
                      className="rounded-xl bg-white dark:bg-card"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <UploadIcon className="size-3.5" />
                      Upload Foto
                    </Button>
                    {form.image && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="rounded-xl text-red-500 hover:bg-red-50 hover:text-red-600"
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
                      PRODUCT_IMAGE_PRESETS.some((p) => p.path === form.image)
                        ? form.image
                        : ""
                    }
                    onValueChange={(val) => {
                      if (val) setForm((prev) => ({ ...prev, image: val }))
                    }}
                  >
                    <SelectTrigger className="h-8 rounded-xl bg-white text-xs dark:bg-card">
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

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="prod-name">Nama Produk</Label>
                  <Input
                    id="prod-name"
                    value={form.name}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder="Contoh: Kopi Susu Gula Aren"
                    className="h-11 rounded-[14px]"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Kategori</Label>
                  <Select
                    value={form.category}
                    onValueChange={(val) => {
                      if (val) setForm((prev) => ({ ...prev, category: val }))
                    }}
                  >
                    <SelectTrigger className="h-11 rounded-[14px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prod-sku">SKU</Label>
                  <Input
                    id="prod-sku"
                    value={form.sku}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, sku: e.target.value }))
                    }
                    className="h-11 rounded-[14px] font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prod-barcode">Barcode</Label>
                  <div className="flex gap-2">
                    <Input
                      id="prod-barcode"
                      value={form.barcode}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, barcode: e.target.value }))
                      }
                      className="h-11 rounded-[14px] font-mono"
                      placeholder="899..."
                    />
                    <button
                      type="button"
                      title="Scan barcode dengan kamera"
                      aria-label="Scan barcode dengan kamera"
                      onClick={() => setCameraMode("form-barcode")}
                      className="flex size-11 shrink-0 items-center justify-center rounded-[14px] border border-[#CBEF78] bg-[#F6FDEA] text-neutral-900 transition-colors hover:bg-[#ECFACF] active:scale-95 dark:border-lime-500/40 dark:bg-lime-500/15 dark:text-foreground"
                    >
                      <CameraIcon className="size-4.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Harga & Stok */}
            <div className="space-y-4 rounded-[22px] border border-neutral-100 bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.025)] sm:p-5 lg:col-span-5 dark:border-border dark:bg-card">
              <h2 className="text-[11.5px] font-bold tracking-[0.14em] text-neutral-500 uppercase dark:text-muted-foreground">
                Harga &amp; Stok
              </h2>

              <div className="grid grid-cols-2 gap-3.5">
                <div className="col-span-2 space-y-1.5">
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
                    className="h-11 rounded-[14px] text-base font-bold tabular-nums"
                  />
                </div>

                <div className="col-span-2 space-y-1.5">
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
                    className="h-11 rounded-[14px] tabular-nums"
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
                    className="h-11 rounded-[14px] tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prod-min-stock">Stok Minimum</Label>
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
                    className="h-11 rounded-[14px] tabular-nums"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Varian Produk */}
          <div className="space-y-3 rounded-[22px] border border-neutral-100 bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.025)] sm:p-5 dark:border-border dark:bg-card">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[14px] font-bold text-neutral-950 dark:text-foreground">
                  Varian Produk
                </h2>
                <p className="text-[12px] text-neutral-500 dark:text-muted-foreground">
                  Opsional (mis. Hot/Ice, Regular/Large)
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="rounded-xl"
                onClick={addVariantRow}
              >
                <PlusIcon className="size-3.5" />
                Tambah Varian
              </Button>
            </div>

            {form.variants.length > 0 && (
              <div className="space-y-2.5 pt-1">
                {form.variants.map((variant) => (
                  <div
                    key={variant.id}
                    className="grid grid-cols-12 gap-2.5 rounded-[16px] border border-neutral-100 bg-neutral-50/60 p-3 dark:border-border dark:bg-muted/30"
                  >
                    <div className="col-span-6 space-y-1">
                      <Label className="text-[11px]">Nama Varian</Label>
                      <Input
                        value={variant.name}
                        onChange={(e) =>
                          updateVariantRow(variant.id, { name: e.target.value })
                        }
                        className="h-9 rounded-xl bg-white text-xs dark:bg-card"
                      />
                    </div>
                    <div className="col-span-5 space-y-1">
                      <Label className="text-[11px]">SKU Varian</Label>
                      <Input
                        value={variant.sku}
                        onChange={(e) =>
                          updateVariantRow(variant.id, { sku: e.target.value })
                        }
                        className="h-9 rounded-xl bg-white font-mono text-xs dark:bg-card"
                      />
                    </div>
                    <div className="col-span-1 flex items-end justify-end">
                      <button
                        type="button"
                        aria-label="Hapus varian"
                        onClick={() => removeVariantRow(variant.id)}
                        className="flex size-9 items-center justify-center rounded-xl text-[#EF4444] hover:bg-red-50 active:scale-95"
                      >
                        <Trash2Icon className="size-4" />
                      </button>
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
                        className="h-9 rounded-xl bg-white font-mono text-xs dark:bg-card"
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
                        className="h-9 rounded-xl bg-white text-xs tabular-nums dark:bg-card"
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
                        className="h-9 rounded-xl bg-white text-xs tabular-nums dark:bg-card"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex gap-2.5 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSubPage("list")}
              className="h-12 flex-1 rounded-[14px] font-bold"
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={handleSaveProduct}
              className="h-12 flex-[2] rounded-[14px] bg-[#A3E60D] font-bold text-neutral-950 hover:bg-[#95D60A]"
            >
              {form.id ? "Simpan Perubahan" : "Simpan Produk"}
            </Button>
          </div>
        </div>
      )}

      {/* Halaman Kelola Kategori Produk */}
      {subPage === "categories" && (
        <div className="flex flex-col gap-4 px-4 pb-6 lg:px-6">
          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setSubPage("list")}
              aria-label="Kembali ke katalog"
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-800 transition-colors hover:bg-neutral-200 active:scale-95 dark:bg-muted dark:text-foreground"
            >
              <ChevronLeftIcon className="size-5 stroke-[2.2]" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-[18px] font-extrabold leading-tight tracking-tight text-neutral-950 dark:text-foreground">
                Kelola Kategori
              </h1>
              <p className="truncate text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                Tambah, ubah, atau hapus kategori produk
              </p>
            </div>
          </div>

          {/* Tambah Kategori Baru */}
          <div className="rounded-[22px] border border-neutral-100 bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
            <Label
              htmlFor="new-category-input"
              className="mb-2 block text-[11.5px] font-bold tracking-[0.14em] text-neutral-500 uppercase dark:text-muted-foreground"
            >
              Tambah Kategori Baru
            </Label>
            <div className="flex gap-2">
              <Input
                id="new-category-input"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAddCategory()
                }}
                placeholder="Contoh: Dessert / Merchandise"
                className="h-11 rounded-[14px]"
              />
              <button
                type="button"
                onClick={handleAddCategory}
                className="flex h-11 shrink-0 items-center gap-1.5 rounded-[14px] bg-[#A3E60D] px-4 text-[13.5px] font-bold text-neutral-950 shadow-[0_3px_10px_rgba(163,230,13,0.28)] transition-colors hover:bg-[#95D60A] active:scale-95"
              >
                <PlusIcon className="size-4 stroke-[2.4]" />
                <span>Tambah</span>
              </button>
            </div>
          </div>

          <Separator />

          {/* Daftar Kategori */}
          <div className="space-y-2.5">
            <h2 className="px-1 text-[11.5px] font-bold tracking-[0.14em] text-neutral-500 uppercase dark:text-muted-foreground">
              Daftar Kategori ({categories.length})
            </h2>
            <div className="flex flex-col gap-2">
              {categories.map((cat) => {
                const usedCount = products.filter(
                  (p) => p.category === cat
                ).length
                const isEditing = editingCategory === cat
                const isDefault = cat === UNCATEGORIZED_CATEGORY

                return (
                  <div
                    key={cat}
                    className="flex items-center justify-between gap-2 rounded-[18px] border border-neutral-100 bg-white px-4 py-3 shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card"
                  >
                    {isEditing ? (
                      <div className="flex flex-1 items-center gap-2">
                        <Input
                          value={editingCategoryValue}
                          onChange={(e) =>
                            setEditingCategoryValue(e.target.value)
                          }
                          className="h-9 rounded-xl text-sm"
                        />
                        <button
                          type="button"
                          aria-label="Simpan nama kategori"
                          onClick={() => {
                            const nextName = editingCategoryValue.trim()
                            if (!nextName) {
                              toast.error("Nama kategori wajib diisi")
                              return
                            }
                            if (
                              nextName.toLowerCase() !== cat.toLowerCase() &&
                              categories.some(
                                (c) => c.toLowerCase() === nextName.toLowerCase()
                              )
                            ) {
                              toast.error(`Kategori "${nextName}" sudah ada`)
                              return
                            }
                            setCategories((prev) =>
                              prev.map((c) => (c === cat ? nextName : c))
                            )
                            setProducts((prev) =>
                              prev.map((p) =>
                                p.category === cat
                                  ? { ...p, category: nextName }
                                  : p
                              )
                            )
                            if (categoryFilter === cat) {
                              setCategoryFilter(nextName)
                            }
                            setEditingCategory(null)
                            toast.success(
                              `Kategori "${cat}" diubah menjadi "${nextName}"`
                            )
                          }}
                          className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#A3E60D] text-neutral-950 active:scale-95"
                        >
                          <CheckIcon className="size-4 stroke-[2.5]" />
                        </button>
                        <button
                          type="button"
                          aria-label="Batal edit kategori"
                          onClick={() => setEditingCategory(null)}
                          className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-700 active:scale-95 dark:bg-muted dark:text-foreground"
                        >
                          <XIcon className="size-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-[15px] font-bold text-neutral-950 dark:text-foreground">
                              {cat}
                            </span>
                            {isDefault && (
                              <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold text-neutral-600 dark:bg-muted dark:text-muted-foreground">
                                Default
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                            {usedCount} produk
                          </p>
                        </div>
                        {!isDefault && (
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Edit kategori ${cat}`}
                              onClick={() => {
                                setEditingCategory(cat)
                                setEditingCategoryValue(cat)
                              }}
                              className="flex size-9 items-center justify-center rounded-xl text-neutral-600 hover:bg-neutral-100 active:scale-95 dark:text-muted-foreground dark:hover:bg-accent"
                            >
                              <PencilIcon className="size-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Hapus kategori ${cat}`}
                              onClick={() => {
                                setCategories((prev) => {
                                  const filtered = prev.filter((c) => c !== cat)
                                  return filtered.includes(
                                    UNCATEGORIZED_CATEGORY
                                  )
                                    ? filtered
                                    : [...filtered, UNCATEGORIZED_CATEGORY]
                                })
                                if (usedCount > 0) {
                                  setProducts((prev) =>
                                    prev.map((p) =>
                                      p.category === cat
                                        ? {
                                            ...p,
                                            category: UNCATEGORIZED_CATEGORY,
                                          }
                                        : p
                                    )
                                  )
                                }
                                if (categoryFilter === cat) {
                                  setCategoryFilter("Semua")
                                }
                                toast.info(
                                  usedCount > 0
                                    ? `Kategori "${cat}" dihapus. ${usedCount} produk dipindahkan ke "${UNCATEGORIZED_CATEGORY}".`
                                    : `Kategori "${cat}" dihapus`
                                )
                              }}
                              className="flex size-9 items-center justify-center rounded-xl text-[#EF4444] hover:bg-red-50 active:scale-95 dark:hover:bg-red-500/10"
                            >
                              <Trash2Icon className="size-4" />
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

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
    </>
  )
}
