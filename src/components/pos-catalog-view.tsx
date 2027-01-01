import * as React from "react"
import { toast } from "sonner"
import { CachedImage } from "@/components/cached-image"
import { BarcodeCameraSheet } from "@/components/barcode-camera-sheet"
import { BarcodeSvg, saveBarcodeAsImage } from "@/components/barcode-svg"
import { CameraCaptureSheet } from "@/components/camera-capture-sheet"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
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
import { useBarcodeScanner } from "@/hooks/use-barcode-scanner"
import { DEFAULT_FREE_LIMITS } from "@/lib/pos-subscription"
import { ProBadge, ProUsageBar } from "@/components/pos-pro-gate"
import { LockIcon } from "lucide-react"
import { useI18n } from "@/hooks/use-app-lang"
import { ensureAndroidPermission } from "@/lib/android-permissions"
import { registerBackHandler } from "@/lib/back-handler"
import { generateUuid } from "@/lib/local-db"
import {
  archiveProductWithSync,
  deleteProductWithSync,
  saveProductWithSync,
} from "@/lib/product-service"
import {
  compressImageToDataUrl,
  uploadImageAsset,
} from "@/lib/supabase-storage"
import {
  createCategoryInSupabase,
  deleteCategoryInSupabase,
  updateCategoryInSupabase,
} from "@/lib/category-service"
import {
  PRODUCT_IMAGE_PRESETS,
  UNCATEGORIZED_CATEGORY,
  formatRupiah,
  type PosCategory,
  type PosProduct,
  type PosProductVariant,
} from "@/lib/pos-catalog"
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  ArrowDownWideNarrowIcon,
  ArrowUpNarrowWideIcon,
  BoxIcon,
  CakeSliceIcon,
  CameraIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CoffeeIcon,
  CopyIcon,
  CupSodaIcon,
  DownloadIcon,
  FolderIcon,
  LayersIcon,
  LayoutGridIcon,
  PackageIcon,
  PackageSearchIcon,
  PlusIcon,
  QrCodeIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  ScanBarcodeIcon,
  SearchIcon,
  ShirtIcon,
  SmartphoneIcon,
  SparklesIcon,
  SquarePenIcon,
  TagIcon,
  Trash2Icon,
  UploadIcon,
  UtensilsIcon,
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
  category: UNCATEGORIZED_CATEGORY,
  sku: "",
  barcode: "",
  price: 0,
  costPrice: 0,
  stock: 0,
  minStock: 5,
  image: "",
  variants: [],
}

function formatPriceInput(value: number): string {
  if (!value) return ""
  return Math.round(value).toLocaleString("id-ID")
}

function parsePriceInput(raw: string): number {
  const digits = raw.replace(/\D/g, "")
  if (!digits) return 0
  return Number(digits)
}

const QUICK_CATEGORY_SUGGESTIONS = [
  { id: "Makanan", en: "Food" },
  { id: "Minuman", en: "Drinks" },
  { id: "Kopi & Teh", en: "Coffee & Tea" },
  { id: "Snack & Camilan", en: "Snacks" },
  { id: "Paket Hemat", en: "Value Bundles" },
  { id: "Pakaian", en: "Apparel" },
  { id: "Aksesoris", en: "Accessories" },
  { id: "Jasa", en: "Services" },
] as const

function getCategoryVisual(rawName: string): {
  Icon: React.ComponentType<{ className?: string }>
  bgClass: string
  iconClass: string
} {
  const name = rawName.trim().toLowerCase()
  if (name === UNCATEGORIZED_CATEGORY || name === "tanpa kategori") {
    return {
      Icon: FolderIcon,
      bgClass: "bg-neutral-100 dark:bg-muted",
      iconClass: "text-neutral-500 dark:text-muted-foreground",
    }
  }
  if (/(kopi|coffee|espresso|latte|teh|tea|matcha)/.test(name)) {
    return {
      Icon: CoffeeIcon,
      bgClass: "bg-amber-50 dark:bg-amber-500/15",
      iconClass: "text-amber-600 dark:text-amber-400",
    }
  }
  if (/(minum|drink|beverage|juice|jus|boba|soda|es\b)/.test(name)) {
    return {
      Icon: CupSodaIcon,
      bgClass: "bg-sky-50 dark:bg-sky-500/15",
      iconClass: "text-sky-600 dark:text-sky-400",
    }
  }
  if (/(snack|camil|cemil|kue|cake|roti|bakery|dessert|pastry)/.test(name)) {
    return {
      Icon: CakeSliceIcon,
      bgClass: "bg-pink-50 dark:bg-pink-500/15",
      iconClass: "text-pink-600 dark:text-pink-400",
    }
  }
  if (/(makan|food|nasi|mie|burger|kebab|ayam|sate|lauk|rice)/.test(name)) {
    return {
      Icon: UtensilsIcon,
      bgClass: "bg-orange-50 dark:bg-orange-500/15",
      iconClass: "text-orange-600 dark:text-orange-400",
    }
  }
  if (/(paket|bundle|combo|hemat|promo)/.test(name)) {
    return {
      Icon: PackageIcon,
      bgClass: "bg-violet-50 dark:bg-violet-500/15",
      iconClass: "text-violet-600 dark:text-violet-400",
    }
  }
  if (/(pakai|baju|fashion|apparel|kaos|kemeja|celana)/.test(name)) {
    return {
      Icon: ShirtIcon,
      bgClass: "bg-indigo-50 dark:bg-indigo-500/15",
      iconClass: "text-indigo-600 dark:text-indigo-400",
    }
  }
  if (/(aksesor|aksesori|gadget|hp|elektronik|casing)/.test(name)) {
    return {
      Icon: SmartphoneIcon,
      bgClass: "bg-teal-50 dark:bg-teal-500/15",
      iconClass: "text-teal-600 dark:text-teal-400",
    }
  }
  if (/(jasa|layanan|service|servis)/.test(name)) {
    return {
      Icon: SparklesIcon,
      bgClass: "bg-amber-50 dark:bg-amber-500/15",
      iconClass: "text-amber-500 dark:text-amber-400",
    }
  }
  return {
    Icon: TagIcon,
    bgClass: "bg-[#F1FBE0] dark:bg-lime-500/15",
    iconClass: "text-[#6BA400] dark:text-lime-400",
  }
}

export function PosCatalogView({
  storeId,
  products,
  setProducts,
  categories,
  setCategories,
  hasUnlimitedProducts = true,
  onOpenSubscription,
  onBack,
  onCategoriesBack,
  initialSubPage = "list",
  subPageKey = 0,
  onSubPageChange,
}: {
  storeId?: string | null
  products: PosProduct[]
  setProducts: React.Dispatch<React.SetStateAction<PosProduct[]>>
  categories: PosCategory[]
  setCategories: React.Dispatch<React.SetStateAction<PosCategory[]>>
  hasUnlimitedProducts?: boolean
  onOpenSubscription?: () => void
  onBack?: () => void
  onCategoriesBack?: () => void
  initialSubPage?: "list" | "categories"
  subPageKey?: number
  onSubPageChange?: (subPage: "list" | "product-form" | "categories") => void
}) {
  const { t, locale, isEn } = useI18n()
  const [searchQuery, setSearchQuery] = React.useState("")
  const [categoryFilter, setCategoryFilter] = React.useState<string>("Semua")
  const [statusFilter, setStatusFilter] = React.useState<
    "active" | "low" | "archived" | "all"
  >("active")
  const [sortField, setSortField] = React.useState<"name" | "price" | "stock">(
    "name"
  )
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("asc")
  const [pageSize, setPageSize] = React.useState<number>(50)
  const [currentPage, setCurrentPage] = React.useState<number>(1)
  const [pageInputValue, setPageInputValue] = React.useState<string>("1")

  const [subPage, setSubPage] = React.useState<
    "list" | "product-form" | "categories"
  >(initialSubPage)

  React.useEffect(() => {
    setSubPage(initialSubPage)
  }, [initialSubPage, subPageKey])

  React.useEffect(() => {
    onSubPageChange?.(subPage)
  }, [subPage, onSubPageChange])
  const [form, setForm] = React.useState<ProductFormState>(EMPTY_FORM)
  const [initialFormSnapshot, setInitialFormSnapshot] = React.useState<string>(
    () => JSON.stringify(EMPTY_FORM)
  )
  const [confirmDiscardOpen, setConfirmDiscardOpen] = React.useState(false)
  const [categoryDrawerMode, setCategoryDrawerMode] = React.useState<
    "create" | "edit" | null
  >(null)
  const [editingCategory, setEditingCategory] = React.useState<string | null>(
    null
  )
  const [editingCategoryValue, setEditingCategoryValue] = React.useState("")
  const [assignedProductIds, setAssignedProductIds] = React.useState<string[]>(
    []
  )
  const [assignSearchQuery, setAssignSearchQuery] = React.useState("")
  const [categorySearchQuery, setCategorySearchQuery] = React.useState("")
  const [confirmDeleteProduct, setConfirmDeleteProduct] =
    React.useState<PosProduct | null>(null)
  const [confirmDeleteCategory, setConfirmDeleteCategory] = React.useState<{
    name: string
    usedCount: number
  } | null>(null)
  const [isSavingCategory, setIsSavingCategory] = React.useState(false)
  const [barcodeProduct, setBarcodeProduct] =
    React.useState<PosProduct | null>(null)
  const [previewProduct, setPreviewProduct] =
    React.useState<PosProduct | null>(null)
  const [showBarcodePreview, setShowBarcodePreview] = React.useState(true)
  const [cameraMode, setCameraMode] = React.useState<
    "search" | "form-barcode" | null
  >(null)
  const [productCameraOpen, setProductCameraOpen] = React.useState(false)
  const [isSavingProduct, setIsSavingProduct] = React.useState(false)
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)
  const pendingImageFileRef = React.useRef<File | null>(null)

  React.useEffect(() => {
    return registerBackHandler(() => {
      if (productCameraOpen) {
        setProductCameraOpen(false)
        return true
      }
      if (cameraMode) {
        setCameraMode(null)
        return true
      }
      if (barcodeProduct) {
        setBarcodeProduct(null)
        return true
      }
      if (confirmDeleteProduct) {
        setConfirmDeleteProduct(null)
        return true
      }
      if (previewProduct) {
        setPreviewProduct(null)
        return true
      }
      if (confirmDeleteCategory) {
        setConfirmDeleteCategory(null)
        return true
      }
      if (confirmDiscardOpen) {
        setConfirmDiscardOpen(false)
        return true
      }
      if (categoryDrawerMode) {
        setCategoryDrawerMode(null)
        return true
      }
      if (subPage === "product-form") {
        if (JSON.stringify(form) !== initialFormSnapshot) {
          setConfirmDiscardOpen(true)
        } else {
          setSubPage("list")
        }
        return true
      }
      if (subPage === "categories") {
        if (onCategoriesBack) {
          onCategoriesBack()
        } else {
          setSubPage("list")
        }
        return true
      }
      return false
    })
  }, [
    productCameraOpen,
    cameraMode,
    barcodeProduct,
    previewProduct,
    confirmDeleteProduct,
    confirmDeleteCategory,
    confirmDiscardOpen,
    categoryDrawerMode,
    subPage,
    form,
    initialFormSnapshot,
    onCategoriesBack,
  ])

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return

    if (!file.type.startsWith("image/")) {
      toast.error(
        t(
          "File harus berupa gambar (PNG, JPG, WEBP, atau SVG)",
          "File must be an image (PNG, JPG, WEBP, or SVG)"
        )
      )
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error(
        t("Ukuran gambar maksimal 2 MB", "Maximum image size is 2 MB")
      )
      return
    }

    try {
      const previewUrl =
        file.type === "image/svg+xml"
          ? await new Promise<string>((resolve, reject) => {
              const reader = new FileReader()
              reader.onload = () => {
                if (typeof reader.result === "string") resolve(reader.result)
                else
                  reject(
                    new Error(
                      t("Gagal membaca file gambar", "Failed to read image file")
                    )
                  )
              }
              reader.onerror = () =>
                reject(
                  new Error(
                    t("Gagal membaca file gambar", "Failed to read image file")
                  )
                )
              reader.readAsDataURL(file)
            })
          : await compressImageToDataUrl(file)

      pendingImageFileRef.current = file
      setForm((prev) => ({ ...prev, image: previewUrl }))
      toast.success(
        t(
          `Foto "${file.name}" siap diunggah saat produk disimpan`,
          `Photo "${file.name}" is ready to upload when saved`
        )
      )
    } catch {
      toast.error(t("Gagal memuat gambar", "Failed to load image"))
    }
  }

  const handleCapturedProductPhoto = async (dataUrl: string) => {
    try {
      const response = await fetch(dataUrl)
      const blob = await response.blob()
      const file = new File([blob], `produk-${Date.now()}.jpg`, {
        type: blob.type || "image/jpeg",
      })
      pendingImageFileRef.current = file
    } catch {
      pendingImageFileRef.current = null
    }
    setForm((prev) => ({ ...prev, image: dataUrl }))
    toast.success(
      t(
        "Foto produk siap diunggah saat produk disimpan",
        "Product photo is ready to upload when saved"
      )
    )
  }

  const stats = React.useMemo(() => {
    const active = products.filter((p) => !p.archived)
    const archived = products.filter((p) => p.archived)
    const lowStock = active.filter(
      (p) => !p.isInfiniteStock && p.stock <= p.minStock
    )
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
      if (
        statusFilter === "low" &&
        (p.archived || p.isInfiniteStock || p.stock > p.minStock)
      ) {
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

    const factor = sortDir === "asc" ? 1 : -1
    return [...list].sort((a, b) => {
      if (sortField === "name") {
        return a.name.localeCompare(b.name, locale) * factor
      }
      if (sortField === "price") {
        return (a.price - b.price) * factor
      }
      return (a.stock - b.stock) * factor
    })
  }, [products, searchQuery, categoryFilter, statusFilter, sortField, sortDir])

  const categoryCounts = React.useMemo(() => {
    const counts: Record<string, number> = {}
    let total = 0
    for (const p of products) {
      if (statusFilter === "active" && p.archived) continue
      if (statusFilter === "archived" && !p.archived) continue
      if (
        statusFilter === "low" &&
        (p.archived || p.isInfiniteStock || p.stock > p.minStock)
      ) {
        continue
      }
      total += 1
      counts[p.category] = (counts[p.category] ?? 0) + 1
    }
    counts.Semua = total
    return counts
  }, [products, statusFilter])

  React.useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery, categoryFilter, statusFilter, sortField, sortDir, pageSize])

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

  const handleToggleSortDir = () => {
    setSortDir((prev) => (prev === "asc" ? "desc" : "asc"))
  }

  useBarcodeScanner({
    enabled: subPage === "list" && cameraMode === null,
    onScan: (code) => {
      setSearchQuery(code)
      toast.info(
        t(`Mencari barcode: ${code}`, `Searching barcode: ${code}`)
      )
    },
  })

  const generateSkuCode = () =>
    `SKU-${Math.floor(10000000 + Math.random() * 90000000)}`

  const isFormDirty = React.useMemo(
    () => JSON.stringify(form) !== initialFormSnapshot,
    [form, initialFormSnapshot]
  )

  const handleAttemptBack = () => {
    if (isFormDirty) {
      setConfirmDiscardOpen(true)
      return
    }
    setSubPage("list")
  }

  const openCreateForm = () => {
    const activeCount = products.filter((p) => !p.archived).length
    if (
      !hasUnlimitedProducts &&
      activeCount >= DEFAULT_FREE_LIMITS.maxActiveProducts
    ) {
      toast.info(
        t(
          `Paket Gratis maksimal ${DEFAULT_FREE_LIMITS.maxActiveProducts} produk aktif. Upgrade ke Pro untuk produk tanpa batas.`,
          `Free plan allows up to ${DEFAULT_FREE_LIMITS.maxActiveProducts} active products. Upgrade to Pro for unlimited products.`
        )
      )
      onOpenSubscription?.()
      return
    }
    const generated = generateSkuCode()
    const nextForm: ProductFormState = {
      ...EMPTY_FORM,
      sku: generated,
      barcode: generated,
    }
    pendingImageFileRef.current = null
    setForm(nextForm)
    setInitialFormSnapshot(JSON.stringify(nextForm))
    setSubPage("product-form")
  }

  const openEditForm = (product: PosProduct) => {
    const nextForm: ProductFormState = {
      id: product.id,
      name: product.name,
      category: product.category,
      sku: product.sku,
      barcode: product.barcode,
      price: product.price,
      costPrice: product.costPrice ?? 0,
      stock: product.stock,
      minStock: product.minStock,
      image: product.image ?? "",
      variants: product.variants ? product.variants.map((v) => ({ ...v })) : [],
    }
    pendingImageFileRef.current = null
    setForm(nextForm)
    setInitialFormSnapshot(JSON.stringify(nextForm))
    setSubPage("product-form")
  }

  const addVariantRow = () => {
    const idx = form.variants.length + 1
    setForm((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        {
          id: generateUuid(),
          name: t(`Varian ${idx}`, `Variant ${idx}`),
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

  const handleSaveProduct = async () => {
    if (isSavingProduct) return
    if (!form.name.trim()) {
      toast.error(t("Nama produk wajib diisi", "Product name is required"))
      return
    }
    if (!form.sku.trim()) {
      toast.error(t("SKU produk wajib diisi", "Product SKU is required"))
      return
    }

    setIsSavingProduct(true)
    try {
      let finalImage = form.image || undefined
      const pendingFile = pendingImageFileRef.current
      if (pendingFile && form.image.startsWith("data:")) {
        const uploadToastId = toast.loading(
          t("Mengunggah foto produk...", "Uploading product photo...")
        )
        try {
          const uploaded = await uploadImageAsset({
            bucket: "product-images",
            file: pendingFile,
            folder: storeId ?? undefined,
          })
          finalImage = uploaded.url
          if (uploaded.uploadedToCloud) {
            toast.success(
              t(
                "Foto produk diunggah ke cloud",
                "Product photo uploaded to cloud"
              ),
              {
                id: uploadToastId,
              }
            )
          } else {
            toast.dismiss(uploadToastId)
          }
        } catch {
          toast.dismiss(uploadToastId)
        }
      }
      pendingImageFileRef.current = null

      const hasVariants = form.variants.length > 0
      const computedPrice = hasVariants
        ? Math.min(...form.variants.map((v) => v.price || 0))
        : form.price
      const computedStock = hasVariants
        ? form.variants.reduce((sum, v) => sum + (v.stock || 0), 0)
        : form.stock

      if (form.id) {
        const existing = products.find((p) => p.id === form.id)
        const updatedProduct: PosProduct = {
          ...existing,
          id: form.id,
          name: form.name.trim(),
          category: form.category,
          sku: form.sku.trim(),
          barcode: form.barcode.trim(),
          price: computedPrice,
          costPrice: form.costPrice > 0 ? form.costPrice : undefined,
          stock: computedStock,
          minStock: form.minStock,
          image: finalImage,
          variants: hasVariants ? form.variants : undefined,
        }
        setProducts((prev) =>
          prev.map((p) => (p.id === form.id ? updatedProduct : p))
        )
        if (storeId) {
          void saveProductWithSync({
            storeId,
            product: updatedProduct,
            isNew: false,
          }).then((res) => {
            if (res.error) {
              toast.info(
                t(
                  `Disimpan lokal (antre sync): ${res.error}`,
                  `Saved locally (queued for sync): ${res.error}`
                )
              )
            }
          })
        }
        toast.success(
          t(
            `Produk "${updatedProduct.name}" diperbarui`,
            `Product "${updatedProduct.name}" updated`
          )
        )
      } else {
        const newProduct: PosProduct = {
          id: generateUuid(),
          name: form.name.trim(),
          category: form.category,
          sku: form.sku.trim(),
          barcode: form.barcode.trim(),
          price: computedPrice,
          costPrice: form.costPrice > 0 ? form.costPrice : undefined,
          stock: computedStock,
          minStock: form.minStock,
          image: finalImage,
          archived: false,
          variants: hasVariants ? form.variants : undefined,
        }
        setProducts((prev) => [newProduct, ...prev])
        if (storeId) {
          void saveProductWithSync({
            storeId,
            product: newProduct,
            isNew: true,
          }).then((res) => {
            if (res.error) {
              toast.info(
                t(
                  `Disimpan lokal (antre sync): ${res.error}`,
                  `Saved locally (queued for sync): ${res.error}`
                )
              )
            }
          })
        }
        toast.success(
          t(
            `Produk "${newProduct.name}" ditambahkan ke katalog`,
            `Product "${newProduct.name}" added to catalog`
          )
        )
      }

      setSubPage("list")
    } finally {
      setIsSavingProduct(false)
    }
  }

  const toggleArchive = (product: PosProduct) => {
    const nextArchived = !product.archived
    setProducts((prev) =>
      prev.map((p) =>
        p.id === product.id ? { ...p, archived: nextArchived } : p
      )
    )
    if (storeId) {
      void archiveProductWithSync({
        storeId,
        product,
        archived: nextArchived,
      })
    }
    toast.info(
      nextArchived
        ? t(
            `"${product.name}" diarsipkan dari kasir`,
            `"${product.name}" archived from POS`
          )
        : t(
            `"${product.name}" diaktifkan kembali`,
            `"${product.name}" restored`
          )
    )
  }

  const openCreateCategoryDrawer = () => {
    setCategoryDrawerMode("create")
    setEditingCategory(null)
    setEditingCategoryValue("")
    setAssignSearchQuery("")
    setAssignedProductIds([])
  }

  const openEditCategoryDrawer = (cat: string) => {
    setCategoryDrawerMode("edit")
    setEditingCategory(cat)
    setEditingCategoryValue(cat)
    setAssignSearchQuery("")
    setAssignedProductIds(
      products.filter((p) => p.category === cat).map((p) => p.id)
    )
  }

  const handleSaveCategory = async () => {
    if (isSavingCategory) return
    if (categoryDrawerMode === "create") {
      const nextName = editingCategoryValue.trim()
      if (!nextName) {
        toast.error(
          t("Nama kategori tidak boleh kosong", "Category name cannot be empty")
        )
        return
      }
      if (categories.some((c) => c.toLowerCase() === nextName.toLowerCase())) {
        toast.error(
          t(
            `Kategori "${nextName}" sudah ada`,
            `Category "${nextName}" already exists`
          )
        )
        return
      }
      setIsSavingCategory(true)
      try {
        const res = await createCategoryInSupabase({
          storeId,
          name: nextName,
          assignedProductIds,
        })
        if (res.error) {
          toast.error(
            t(
              `Gagal menyimpan kategori ke Supabase: ${res.error}`,
              `Failed to save category to Supabase: ${res.error}`
            )
          )
          return
        }
        setCategories((prev) => [...prev, nextName])
        if (assignedProductIds.length > 0) {
          setProducts((prev) =>
            prev.map((p) =>
              assignedProductIds.includes(p.id)
                ? { ...p, category: nextName, categoryId: res.categoryId }
                : p
            )
          )
        }
        toast.success(
          assignedProductIds.length > 0
            ? t(
                `Kategori "${nextName}" ditambahkan (${assignedProductIds.length} produk)`,
                `Category "${nextName}" added (${assignedProductIds.length} products)`
              )
            : t(
                `Kategori "${nextName}" ditambahkan`,
                `Category "${nextName}" added`
              )
        )
        setCategoryDrawerMode(null)
      } finally {
        setIsSavingCategory(false)
      }
      return
    }

    if (!editingCategory) return
    const isDefault = editingCategory === UNCATEGORIZED_CATEGORY
    const nextName = isDefault
      ? UNCATEGORIZED_CATEGORY
      : editingCategoryValue.trim()

    if (!nextName) {
      toast.error(
        t("Nama kategori wajib diisi", "Category name is required")
      )
      return
    }
    if (
      !isDefault &&
      nextName.toLowerCase() !== editingCategory.toLowerCase() &&
      categories.some((c) => c.toLowerCase() === nextName.toLowerCase())
    ) {
      toast.error(
        t(
          `Kategori "${nextName}" sudah ada`,
          `Category "${nextName}" already exists`
        )
      )
      return
    }

    const unassignedProductIds = isDefault
      ? []
      : products
          .filter(
            (p) =>
              p.category === editingCategory &&
              !assignedProductIds.includes(p.id)
          )
          .map((p) => p.id)

    setIsSavingCategory(true)
    try {
      const res = await updateCategoryInSupabase({
        storeId,
        oldName: editingCategory,
        newName: nextName,
        assignedProductIds,
        unassignedProductIds,
      })
      if (res.error) {
        toast.error(
          t(
            `Gagal memperbarui kategori di Supabase: ${res.error}`,
            `Failed to update category in Supabase: ${res.error}`
          )
        )
        return
      }

      if (!isDefault && nextName !== editingCategory) {
        setCategories((prev) =>
          prev.map((c) => (c === editingCategory ? nextName : c))
        )
        if (categoryFilter === editingCategory) {
          setCategoryFilter(nextName)
        }
      }

      setProducts((prev) =>
        prev.map((p) => {
          const shouldAssign = assignedProductIds.includes(p.id)
          if (shouldAssign) {
            return {
              ...p,
              category: nextName,
              categoryId: isDefault ? undefined : (res.categoryId ?? p.categoryId),
            }
          }
          if (p.category === editingCategory && !isDefault) {
            return { ...p, category: UNCATEGORIZED_CATEGORY, categoryId: undefined }
          }
          return p
        })
      )

      toast.success(
        isDefault
          ? t(
              `${assignedProductIds.length} produk diperbarui di "Tanpa Kategori"`,
              `${assignedProductIds.length} products updated in "Uncategorized"`
            )
          : t(
              `Kategori "${nextName}" disimpan (${assignedProductIds.length} produk)`,
              `Category "${nextName}" saved (${assignedProductIds.length} products)`
            )
      )
      setCategoryDrawerMode(null)
      setEditingCategory(null)
    } finally {
      setIsSavingCategory(false)
    }
  }

  const assignableProducts = React.useMemo(() => {
    const q = assignSearchQuery.trim().toLowerCase()
    const filtered = !q
      ? products
      : products.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q)
        )
    const assignedSet = new Set(assignedProductIds)
    const selected: PosProduct[] = []
    const unselected: PosProduct[] = []
    for (const p of filtered) {
      if (assignedSet.has(p.id)) {
        selected.push(p)
      } else {
        unselected.push(p)
      }
    }
    return [...selected, ...unselected]
  }, [products, assignSearchQuery, assignedProductIds])

  const handleDeleteCategory = async (cat: string, usedCount: number) => {
    if (isSavingCategory) return
    setIsSavingCategory(true)
    try {
      const res = await deleteCategoryInSupabase({ storeId, name: cat })
      if (res.error) {
        toast.error(
          t(
            `Gagal menghapus kategori di Supabase: ${res.error}`,
            `Failed to delete category in Supabase: ${res.error}`
          )
        )
        return
      }
      setCategories((prev) => {
        const filtered = prev.filter((c) => c !== cat)
        return filtered.includes(UNCATEGORIZED_CATEGORY)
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
                  categoryId: undefined,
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
          ? t(
              `Kategori "${cat}" dihapus. ${usedCount} produk dipindahkan ke "Tanpa Kategori".`,
              `Category "${cat}" deleted. ${usedCount} products moved to "Uncategorized".`
            )
          : t(`Kategori "${cat}" dihapus`, `Category "${cat}" deleted`)
      )
    } finally {
      setIsSavingCategory(false)
    }
  }

  const handleDeleteProduct = (product: PosProduct) => {
    setProducts((prev) => prev.filter((p) => p.id !== product.id))
    if (storeId) {
      void deleteProductWithSync({
        storeId,
        productId: product.id,
      }).then((res) => {
        if (res.error) {
          toast.info(
            t(
              `Dihapus lokal (antre sync): ${res.error}`,
              `Deleted locally (queued for sync): ${res.error}`
            )
          )
        }
      })
    }
    toast.success(
      t(
        `Produk "${product.name}" dihapus`,
        `Product "${product.name}" deleted`
      )
    )
  }

  return (
    <>
      {subPage === "list" && (
    <div className="flex flex-col gap-3.5 px-4 lg:px-6">
      {/* Header Katalog Produk */}
      <div className="sticky top-0 z-20 -mx-4 flex items-center justify-between gap-3 border-b border-neutral-100/80 bg-background px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 md:bg-background/85 md:backdrop-blur-md lg:-mx-6 lg:px-6 dark:border-border/60">
        <div className="flex min-w-0 items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label={t("Kembali", "Back")}
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-800 transition-colors hover:bg-neutral-200 active:scale-95 dark:bg-muted dark:text-foreground"
            >
              <ChevronLeftIcon className="size-5 stroke-[2.2]" />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-[18px] font-extrabold leading-tight tracking-tight text-neutral-950 dark:text-foreground">
              {t("Katalog Produk", "Product Catalog")}
            </h1>
            <p className="truncate text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
              {t("Kelola produk, harga & stok", "Manage products, prices & stock")}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setStatusFilter((prev) =>
                prev === "archived" ? "active" : "archived"
              )
            }
            aria-label={
              statusFilter === "archived"
                ? t("Kembali ke produk aktif", "Back to active products")
                : t("Lihat produk diarsipkan", "View archived products")
            }
            title={
              statusFilter === "archived"
                ? t("Kembali ke produk aktif", "Back to active products")
                : t(
                    `Produk diarsipkan (${stats.archivedCount})`,
                    `Archived products (${stats.archivedCount})`
                  )
            }
            className={cn(
              "relative flex size-10 shrink-0 items-center justify-center rounded-full transition-colors active:scale-95",
              statusFilter === "archived"
                ? "bg-amber-500 text-white shadow-sm hover:bg-amber-600"
                : "bg-neutral-100 text-neutral-800 hover:bg-neutral-200 dark:bg-muted dark:text-foreground"
            )}
          >
            <ArchiveIcon className="size-5 stroke-[1.9]" />
            {stats.archivedCount > 0 && statusFilter !== "archived" && (
              <span className="absolute -top-0.5 -right-0.5 flex min-w-4.5 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold leading-4 text-white tabular-nums ring-2 ring-background">
                {stats.archivedCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSubPage("categories")}
            aria-label={t("Kelola kategori", "Manage categories")}
            title={t("Kelola Kategori", "Manage Categories")}
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-800 transition-colors hover:bg-neutral-200 active:scale-95 dark:bg-muted dark:text-foreground"
          >
            <LayoutGridIcon className="size-5 stroke-[1.9]" />
          </button>
        </div>
      </div>

      {!hasUnlimitedProducts && (
        <ProUsageBar
          label={t("Kuota Produk Aktif", "Active Product Quota")}
          current={products.filter((p) => !p.archived).length}
          max={DEFAULT_FREE_LIMITS.maxActiveProducts}
          onUpgrade={onOpenSubscription}
        />
      )}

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
        <div className="flex shrink-0 items-center gap-1.5">
          <Select
            value={sortField}
            onValueChange={(val) => {
              if (val === "name" || val === "price" || val === "stock") {
                setSortField(val)
              }
            }}
          >
            <SelectTrigger className="w-[92px] rounded-[14px] border-neutral-200/80 bg-white px-3 text-[13px] font-bold text-neutral-800 data-[size=default]:h-11 dark:border-border dark:bg-card dark:text-foreground">
              <SelectValue>
                {sortField === "name"
                  ? t("Nama", "Name")
                  : sortField === "price"
                    ? t("Harga", "Price")
                    : t("Stok", "Stock")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name">{t("Nama", "Name")}</SelectItem>
              <SelectItem value="price">{t("Harga", "Price")}</SelectItem>
              <SelectItem value="stock">{t("Stok", "Stock")}</SelectItem>
            </SelectContent>
          </Select>

          <button
            type="button"
            onClick={handleToggleSortDir}
            aria-label={
              sortDir === "asc"
                ? t(
                    "Urutan menaik (klik untuk menurun)",
                    "Ascending order (click for descending)"
                  )
                : t(
                    "Urutan menurun (klik untuk menaik)",
                    "Descending order (click for ascending)"
                  )
            }
            title={
              sortDir === "asc"
                ? t("Menaik (ASC)", "Ascending (ASC)")
                : t("Menurun (DESC)", "Descending (DESC)")
            }
            className="flex size-11 shrink-0 items-center justify-center rounded-[14px] border border-neutral-200/80 bg-white text-neutral-800 transition-colors hover:bg-neutral-50 active:scale-95 dark:border-border dark:bg-card dark:text-foreground"
          >
            {sortDir === "asc" ? (
              <ArrowUpNarrowWideIcon className="size-4.5 stroke-[2.1] text-[#6FA800]" />
            ) : (
              <ArrowDownWideNarrowIcon className="size-4.5 stroke-[2.1] text-[#6FA800]" />
            )}
          </button>
        </div>
      </div>

      {/* Chip Kategori */}
      <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0">
        {/* Ujung Kiri: Semua */}
        <button
          type="button"
          onClick={() => setCategoryFilter("Semua")}
          className={cn(
            "flex h-9 shrink-0 items-center gap-1.5 rounded-[11px] border px-3.5 text-[13px] whitespace-nowrap transition-all active:scale-95",
            categoryFilter === "Semua"
              ? "border-[#B5E354] bg-[#F2FBE0] font-bold text-neutral-950 dark:border-lime-500/50 dark:bg-lime-500/20 dark:text-lime-200"
              : "border-[#B5E354] bg-white font-semibold text-neutral-800 hover:bg-[#F6FDEA] dark:border-lime-500/40 dark:bg-card dark:text-lime-300"
          )}
        >
          <span>{t("Semua", "All")}</span>
          <span
            className={cn(
              "rounded-full px-1.5 py-0.5 text-[10.5px] font-bold leading-none tabular-nums",
              categoryFilter === "Semua"
                ? "bg-[#DDF5A8] text-[#3F6212] dark:bg-lime-500/30 dark:text-lime-100"
                : "bg-[#EEF9D3] text-[#4D7C0F] dark:bg-lime-500/20 dark:text-lime-200"
            )}
          >
            {categoryCounts.Semua ?? 0}
          </span>
        </button>

        {/* Tengah: Kategori Reguler */}
        {categories
          .filter((cat) => cat !== UNCATEGORIZED_CATEGORY)
          .map((cat) => {
            const isActive = categoryFilter === cat
            const count = categoryCounts[cat] ?? 0
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={cn(
                  "flex h-9 shrink-0 items-center gap-1.5 rounded-[11px] border px-3.5 text-[13px] whitespace-nowrap transition-all active:scale-95",
                  isActive
                    ? "border-[#B5E354] bg-[#F2FBE0] font-bold text-neutral-950 dark:border-lime-500/50 dark:bg-lime-500/20 dark:text-lime-200"
                    : "border-neutral-200/80 bg-white font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-muted-foreground"
                )}
              >
                <span>{cat}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10.5px] font-bold leading-none tabular-nums",
                    isActive
                      ? "bg-[#DDF5A8] text-[#3F6212] dark:bg-lime-500/30 dark:text-lime-100"
                      : "bg-neutral-100 text-neutral-600 dark:bg-muted dark:text-muted-foreground"
                  )}
                >
                  {count}
                </span>
              </button>
            )
          })}

        {/* Ujung Kanan: Uncategorized */}
        {categories.includes(UNCATEGORIZED_CATEGORY) && (
          <button
            type="button"
            onClick={() => setCategoryFilter(UNCATEGORIZED_CATEGORY)}
            className={cn(
              "flex h-9 shrink-0 items-center gap-1.5 rounded-[11px] border px-3.5 text-[13px] whitespace-nowrap transition-all active:scale-95",
              categoryFilter === UNCATEGORIZED_CATEGORY
                ? "border-solid border-[#B5E354] bg-[#F2FBE0] font-bold text-neutral-950 dark:border-lime-500/50 dark:bg-lime-500/20 dark:text-lime-200"
                : "border-dashed border-neutral-300 bg-neutral-50 font-semibold text-neutral-500 hover:bg-neutral-100 dark:border-border dark:bg-muted/50 dark:text-muted-foreground"
            )}
          >
            <span>{t("Tanpa Kategori", "Uncategorized")}</span>
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10.5px] font-bold leading-none tabular-nums",
                categoryFilter === UNCATEGORIZED_CATEGORY
                  ? "bg-[#DDF5A8] text-[#3F6212] dark:bg-lime-500/30 dark:text-lime-100"
                  : "bg-neutral-200/80 text-neutral-600 dark:bg-muted dark:text-muted-foreground"
              )}
            >
              {categoryCounts[UNCATEGORIZED_CATEGORY] ?? 0}
            </span>
          </button>
        )}
      </div>

      {/* Card Tambah Produk Baru */}
      {(() => {
        const productLocked =
          !hasUnlimitedProducts &&
          products.filter((p) => !p.archived).length >=
            DEFAULT_FREE_LIMITS.maxActiveProducts
        return (
          <button
            type="button"
            onClick={openCreateForm}
            className={cn(
              "group flex w-full items-center gap-3.5 rounded-[18px] border-[1.5px] border-dashed px-4 py-3 text-left transition-all active:scale-[0.99]",
              productLocked
                ? "border-amber-300/90 bg-amber-50/70 hover:bg-amber-100/60 dark:border-amber-500/40 dark:bg-amber-500/10 dark:hover:bg-amber-500/15"
                : "border-[#B7E358] bg-[#F6FDEA] hover:border-[#A3E60D] hover:bg-[#EFFAD9] dark:border-lime-500/40 dark:bg-lime-500/10 dark:hover:bg-lime-500/15"
            )}
          >
            <div
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-full transition-transform group-hover:scale-105",
                productLocked
                  ? "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
                  : "bg-[#A3E60D] text-neutral-950 shadow-[0_3px_10px_rgba(163,230,13,0.3)]"
              )}
            >
              {productLocked ? (
                <LockIcon className="size-4.5 stroke-[2.2]" />
              ) : (
                <PlusIcon className="size-5 stroke-[2.3]" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="truncate text-[14px] font-extrabold leading-tight text-neutral-950 dark:text-foreground">
                  {t("Tambah Produk Baru", "Add New Product")}
                </p>
                {productLocked && <ProBadge />}
              </div>
              <p className="mt-0.5 truncate text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                {t(
                  "Tambahkan menu, harga & stok ke katalog",
                  "Add items, prices & stock to catalog"
                )}
              </p>
            </div>
          </button>
        )
      })()}

      {/* Daftar Kartu Produk */}
      {filteredProducts.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[22px] border border-dashed border-neutral-200 bg-white px-6 py-12 text-center shadow-[0_2px_10px_rgba(0,0,0,0.015)] dark:border-border dark:bg-card">
          <div className="mb-3.5 flex size-16 items-center justify-center rounded-[20px] bg-[#F3FAE6] text-[#7BC100] dark:bg-lime-500/15 dark:text-lime-400">
            <PackageSearchIcon className="size-8 stroke-[1.75]" />
          </div>
          <p className="text-[15.5px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
            {statusFilter === "archived"
              ? t("Belum ada produk diarsipkan", "No archived products yet")
              : t("Tidak ada produk ditemukan", "No products found")}
          </p>
          <p className="mt-1 max-w-[260px] text-[12.5px] font-medium text-neutral-500 dark:text-muted-foreground">
            {statusFilter === "archived"
              ? t(
                  "Produk yang Anda arsipkan akan tampil di sini.",
                  "Products you archive will appear here."
                )
              : t(
                  "Coba ubah kata kunci pencarian atau reset filter kategori.",
                  "Try changing your search keywords or resetting the category filter."
                )}
          </p>
          {(searchQuery.trim() !== "" ||
            categoryFilter !== "Semua" ||
            statusFilter !== "active") && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("")
                setCategoryFilter("Semua")
                setStatusFilter("active")
              }}
              className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-full border border-[#B5E354] bg-[#F2FBE0] px-4 text-[12.5px] font-bold text-neutral-950 transition-colors hover:bg-[#E7F6C8] active:scale-95 dark:border-lime-500/40 dark:bg-lime-500/15 dark:text-lime-200"
            >
              <RotateCcwIcon className="size-3.5 stroke-[2.2]" />
              <span>{t("Reset Filter", "Reset Filter")}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2.5 pb-20 md:pb-24">
          <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2 2xl:grid-cols-3">
          {paginatedProducts.map((product) => {
            const isOut = product.stock <= 0
            const isLow =
              product.stock > 0 && product.stock <= product.minStock
            return (
              <div
                key={product.id}
                role="button"
                tabIndex={0}
                onClick={() => setPreviewProduct(product)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    setPreviewProduct(product)
                  }
                }}
                aria-label={t(
                  `Lihat detail ${product.name}`,
                  `View details for ${product.name}`
                )}
                className="flex cursor-pointer items-center gap-3.5 rounded-[18px] border border-neutral-100 bg-white px-3.5 py-3 shadow-[0_2px_10px_rgba(0,0,0,0.02)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#B5E354]/80 hover:shadow-[0_6px_20px_rgba(163,230,13,0.12)] focus-visible:ring-2 focus-visible:ring-[#A3E60D] focus-visible:outline-none active:scale-[0.99] dark:border-border dark:bg-card dark:hover:border-lime-500/40 dark:hover:shadow-[0_6px_20px_rgba(0,0,0,0.28)]"
              >
                <div className="flex size-[58px] shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-[#F5F7F9] dark:bg-muted">
                  {product.image ? (
                    <CachedImage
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
                      {product.category === UNCATEGORIZED_CATEGORY
                        ? t("Tanpa Kategori", "Uncategorized")
                        : product.category}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums",
                        product.isInfiniteStock
                          ? "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                          : isOut
                            ? "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400"
                            : isLow
                              ? "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                              : "bg-[#E7F8EE] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300"
                      )}
                    >
                      {product.isInfiniteStock
                        ? t("Stok: ∞", "Stock: ∞")
                        : t(`Stok: ${product.stock}`, `Stock: ${product.stock}`)}
                    </span>
                    {product.variants && product.variants.length > 0 && (
                      <span className="rounded-full bg-purple-50 px-2 py-0.5 text-[10.5px] font-bold text-purple-700 dark:bg-purple-500/15 dark:text-purple-300">
                        {t(
                          `${product.variants.length} varian`,
                          `${product.variants.length} variants`
                        )}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span className="text-[14.5px] font-extrabold tracking-tight text-neutral-950 tabular-nums dark:text-foreground">
                      {formatRupiah(product.price)}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setBarcodeProduct(product)
                      }}
                      title={t("Lihat barcode produk", "View product barcode")}
                      className="inline-flex items-center gap-1 rounded-md bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-neutral-600 transition-colors hover:bg-[#E7F8C8] hover:text-neutral-900 active:scale-95 dark:bg-muted dark:text-muted-foreground dark:hover:bg-lime-500/20"
                    >
                      <ScanBarcodeIcon className="size-3 text-neutral-400" />
                      {product.sku}
                    </button>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      openEditForm(product)
                    }}
                    aria-label={t(
                      `Edit ${product.name}`,
                      `Edit ${product.name}`
                    )}
                    title={t("Edit produk", "Edit product")}
                    className="flex size-8 items-center justify-center rounded-xl text-neutral-600 transition-colors hover:bg-neutral-100 active:scale-95 dark:text-muted-foreground dark:hover:bg-accent"
                  >
                    <SquarePenIcon className="size-[17px] stroke-[1.9]" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      toggleArchive(product)
                    }}
                    aria-label={
                      product.archived
                        ? t(
                            `Aktifkan ${product.name}`,
                            `Restore ${product.name}`
                          )
                        : t(
                            `Arsipkan ${product.name}`,
                            `Archive ${product.name}`
                          )
                    }
                    title={
                      product.archived
                        ? t("Aktifkan produk", "Restore product")
                        : t("Arsipkan produk", "Archive product")
                    }
                    className={cn(
                      "flex size-8 items-center justify-center rounded-xl transition-colors active:scale-95",
                      product.archived
                        ? "text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/10"
                        : "text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-500/10"
                    )}
                  >
                    {product.archived ? (
                      <ArchiveRestoreIcon className="size-[17px] stroke-[1.9]" />
                    ) : (
                      <ArchiveIcon className="size-[17px] stroke-[1.9]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setConfirmDeleteProduct(product)
                    }}
                    aria-label={t(
                      `Hapus ${product.name}`,
                      `Delete ${product.name}`
                    )}
                    title={t("Hapus permanen", "Delete permanently")}
                    className="flex size-8 items-center justify-center rounded-xl text-[#EF4444] transition-colors hover:bg-red-50 active:scale-95 dark:hover:bg-red-500/10"
                  >
                    <Trash2Icon className="size-[17px] stroke-[1.9]" />
                  </button>
                </div>
              </div>
            )
          })}
          </div>

          {/* Bar Pagination */}
          <div className="mt-2 flex flex-nowrap items-center justify-between gap-2 rounded-[14px] border border-neutral-100 bg-white px-3 py-2 text-[12px] text-neutral-600 shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card dark:text-muted-foreground">
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <span className="truncate font-medium tabular-nums">
                {startItem}–{endItem}
                <span className="hidden sm:inline"> {t("dari", "of")}</span>
                <span className="sm:hidden">/</span> {filteredProducts.length}
                <span className="hidden sm:inline">
                  {" "}
                  {t("produk", "products")}
                </span>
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
                      {t(`${pageSize} / hal`, `${pageSize} / page`)}
                    </span>
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">{t("10 / hal", "10 / page")}</SelectItem>
                  <SelectItem value="20">{t("20 / hal", "20 / page")}</SelectItem>
                  <SelectItem value="50">{t("50 / hal", "50 / page")}</SelectItem>
                  <SelectItem value="100">
                    {t("100 / hal", "100 / page")}
                  </SelectItem>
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

      {/* Floating Action Button: Tambah Produk */}
      {(() => {
        const productLocked =
          !hasUnlimitedProducts &&
          products.filter((p) => !p.archived).length >=
            DEFAULT_FREE_LIMITS.maxActiveProducts
        return (
          <button
            type="button"
            onClick={openCreateForm}
            aria-label={t("Tambah produk baru", "Add new product")}
            title={
              productLocked
                ? t("Batas produk tercapai (Pro)", "Product limit reached (Pro)")
                : t("Tambah Produk", "Add Product")
            }
            className={cn(
              "fixed right-5 bottom-[calc(1.25rem+env(safe-area-inset-bottom))] z-20 flex size-14 items-center justify-center rounded-full shadow-lg transition-all hover:scale-105 active:scale-95 md:right-8 md:bottom-8",
              productLocked
                ? "bg-[#131C26] text-[#A3E60D] ring-1 ring-[#A3E60D]/50"
                : "bg-[#A3E60D] text-neutral-950 shadow-[0_8px_24px_rgba(163,230,13,0.42)] hover:bg-[#95D60A]"
            )}
          >
            {productLocked ? (
              <LockIcon className="size-6 stroke-[2.2]" />
            ) : (
              <PlusIcon className="size-7 stroke-[2.3]" />
            )}
          </button>
        )
      })()}
    </div>
      )}

      {/* Halaman Tambah / Edit Produk */}
      {subPage === "product-form" && (
        <div className="flex flex-col gap-4 px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-0 lg:px-6">
          <div className="sticky top-0 z-20 -mx-4 flex items-center justify-between gap-3 border-b border-neutral-100/80 bg-background px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 md:bg-background/85 md:backdrop-blur-md lg:-mx-6 lg:px-6 dark:border-border/60">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={handleAttemptBack}
                aria-label={t("Kembali ke katalog", "Back to catalog")}
                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-800 transition-colors hover:bg-neutral-200 active:scale-95 dark:bg-muted dark:text-foreground"
              >
                <ChevronLeftIcon className="size-5 stroke-[2.2]" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-[18px] font-extrabold leading-tight tracking-tight text-neutral-950 dark:text-foreground">
                  {form.id
                    ? t("Edit Produk", "Edit Product")
                    : t("Tambah Produk", "Add Product")}
                </h1>
                <p className="truncate text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                  {form.id
                    ? t(
                        "Perbarui informasi produk, harga & stok",
                        "Update product info, prices & stock"
                      )
                    : t(
                        "Isi detail produk baru untuk katalog & kasir",
                        "Fill in new product details for catalog & POS"
                      )}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={!isFormDirty || isSavingProduct}
              onClick={() => void handleSaveProduct()}
              aria-label={t("Simpan produk", "Save product")}
              title={t("Simpan", "Save")}
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-full transition-all",
                isFormDirty && !isSavingProduct
                  ? "bg-[#A3E60D] text-neutral-950 shadow-[0_3px_10px_rgba(163,230,13,0.28)] hover:bg-[#95D60A] active:scale-95"
                  : "cursor-not-allowed bg-neutral-200 text-neutral-400 dark:bg-muted dark:text-muted-foreground"
              )}
            >
              <CheckIcon className="size-5 stroke-[2.5]" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Informasi Dasar */}
            <div className="space-y-4 rounded-[22px] border border-neutral-100 bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.025)] sm:p-5 lg:col-span-7 dark:border-border dark:bg-card">
              <div className="flex items-center gap-2.5">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#ECF3FF] text-[#3B82F6] dark:bg-blue-500/15 dark:text-blue-400">
                  <PackageIcon className="size-4 stroke-[2]" />
                </div>
                <h2 className="text-[12px] font-bold tracking-[0.12em] text-neutral-700 uppercase dark:text-muted-foreground">
                  {t("Informasi Produk", "Product Information")}
                </h2>
              </div>

              <div className="space-y-1.5">
                <Label>{t("Foto Produk", "Product Photo")}</Label>
                <div className="rounded-[18px] border border-dashed border-neutral-200/90 bg-[#F8FAF6] p-3.5 dark:border-border dark:bg-muted/30">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                  <div className="flex items-center gap-3.5">
                    <button
                      type="button"
                      onClick={() => {
                        void ensureAndroidPermission("storage").then((ok) => {
                          if (!ok) {
                            toast.error(
                              t(
                                "Izin akses media/penyimpanan belum diberikan.",
                                "Media/storage access permission has not been granted."
                              )
                            )
                            return
                          }
                          fileInputRef.current?.click()
                        })
                      }}
                      title={t(
                        "Klik untuk upload foto produk",
                        "Click to upload product photo"
                      )}
                      className="group relative flex size-20 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-[16px] border border-neutral-200/80 bg-white shadow-xs transition-colors hover:border-[#A3E60D] sm:size-24 dark:border-border dark:bg-muted"
                    >
                      {form.image ? (
                        <CachedImage
                          src={form.image}
                          alt={
                            form.name ||
                            t("Preview produk", "Product preview")
                          }
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-1 text-neutral-400 transition-colors group-hover:text-[#6FA800]">
                          <PackageIcon className="size-6 stroke-[1.75]" />
                          <span className="text-[10px] font-semibold">
                            {t("Foto", "Photo")}
                          </span>
                        </div>
                      )}
                    </button>

                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <p className="text-[13px] font-bold text-neutral-800 dark:text-foreground">
                        {form.image
                          ? t(
                              "Foto produk siap digunakan",
                              "Product photo is ready"
                            )
                          : t("Belum ada foto produk", "No product photo yet")}
                      </p>
                      <p className="text-[12px] leading-relaxed text-neutral-500 dark:text-muted-foreground">
                        {t(
                          "Format PNG, JPG, atau WEBP. Maksimal 2 MB.",
                          "PNG, JPG, or WEBP format. Maximum 2 MB."
                        )}
                      </p>
                      {form.image && (
                        <button
                          type="button"
                          onClick={() => {
                            pendingImageFileRef.current = null
                            setForm((prev) => ({ ...prev, image: "" }))
                          }}
                          className="mt-0.5 inline-flex w-fit items-center gap-1 text-[12px] font-semibold text-red-500 transition-colors hover:text-red-600 active:scale-95"
                        >
                          <Trash2Icon className="size-3.5" />
                          {t("Hapus Foto", "Remove Photo")}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11 w-full rounded-[13px] bg-white px-4 text-[13.5px] font-bold shadow-2xs dark:bg-card"
                      onClick={() => {
                        void ensureAndroidPermission("storage").then((ok) => {
                          if (!ok) {
                            toast.error(
                              t(
                                "Izin akses media/penyimpanan belum diberikan.",
                                "Media/storage access permission has not been granted."
                              )
                            )
                            return
                          }
                          fileInputRef.current?.click()
                        })
                      }}
                    >
                      <UploadIcon className="size-4 stroke-[2.2]" />
                      {form.image
                        ? t("Ganti Foto", "Change Photo")
                        : t("Upload Foto", "Upload Photo")}
                    </Button>
                    <Button
                      type="button"
                      className="h-11 w-full rounded-[13px] bg-[#A3E60D] px-4 text-[13.5px] font-bold text-neutral-950 shadow-[0_2px_8px_rgba(163,230,13,0.28)] hover:bg-[#95D60A]"
                      onClick={() => setProductCameraOpen(true)}
                    >
                      <CameraIcon className="size-4 stroke-[2.2]" />
                      {t("Ambil Foto", "Take Photo")}
                    </Button>
                  </div>

                  <div className="mt-3 space-y-1.5 border-t border-neutral-200/70 pt-3 dark:border-border/70">
                    <span className="block text-[11px] font-semibold text-neutral-500 dark:text-muted-foreground">
                      {t("Atau pilih ikon preset", "Or choose a preset icon")}
                    </span>
                    <Select
                      value={
                        PRODUCT_IMAGE_PRESETS.some((p) => p.path === form.image)
                          ? form.image
                          : ""
                      }
                      onValueChange={(val) => {
                        if (val) {
                          pendingImageFileRef.current = null
                          setForm((prev) => ({ ...prev, image: val }))
                        }
                      }}
                    >
                      <SelectTrigger className="w-full rounded-[12px] bg-white text-[13px] data-[size=default]:h-10 dark:bg-card">
                        <SelectValue
                          placeholder={t(
                            "Pilih ikon preset produk...",
                            "Select a preset product icon..."
                          )}
                        />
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

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="prod-name">
                    {t("Nama Produk", "Product Name")}{" "}
                    <span aria-hidden="true" className="text-red-500">
                      *
                    </span>
                  </Label>
                  <Input
                    id="prod-name"
                    value={form.name}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder={t(
                      "Contoh: Kopi Susu Gula Aren",
                      "Example: Iced Palm Sugar Latte"
                    )}
                    className="h-11 rounded-[14px]"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label>{t("Kategori", "Category")}</Label>
                  <Select
                    value={form.category}
                    onValueChange={(val) => {
                      if (val) setForm((prev) => ({ ...prev, category: val }))
                    }}
                  >
                    <SelectTrigger className="w-full rounded-[14px] data-[size=default]:h-11">
                      <SelectValue>
                        {form.category === UNCATEGORIZED_CATEGORY
                          ? t("Tanpa Kategori", "Uncategorized")
                          : form.category}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat === UNCATEGORIZED_CATEGORY
                            ? t("Tanpa Kategori", "Uncategorized")
                            : cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* Harga & Stok */}
            <div className="space-y-4 rounded-[22px] border border-neutral-100 bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.025)] sm:p-5 lg:col-span-5 dark:border-border dark:bg-card">
              <div className="flex items-center gap-2.5">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#F0FAD6] text-[#6FA800] dark:bg-lime-500/15 dark:text-lime-400">
                  <TagIcon className="size-4 stroke-[2]" />
                </div>
                <h2 className="text-[12px] font-bold tracking-[0.12em] text-neutral-700 uppercase dark:text-muted-foreground">
                  {t("Harga & Stok", "Price & Stock")}
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div className="col-span-2 space-y-1.5">
                  <Label htmlFor="prod-price">
                    {t("Harga Jual (Rp)", "Selling Price (Rp)")}
                  </Label>
                  <div className="relative">
                    <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-bold text-neutral-400">
                      Rp
                    </span>
                    <Input
                      id="prod-price"
                      type="text"
                      inputMode="numeric"
                      disabled={form.variants.length > 0}
                      placeholder="0"
                      value={
                        form.variants.length > 0
                          ? formatPriceInput(
                              Math.min(
                                ...form.variants.map((v) => v.price || 0)
                              )
                            )
                          : formatPriceInput(form.price)
                      }
                      onChange={(e) => {
                        setForm((prev) => ({
                          ...prev,
                          price: parsePriceInput(e.target.value),
                        }))
                      }}
                      className="h-11 rounded-[14px] pl-10 text-base font-bold tabular-nums"
                    />
                  </div>
                </div>

                <div className="col-span-2 space-y-1.5">
                  <Label htmlFor="prod-cost">
                    {t("Harga Modal / HPP (Rp)", "Cost Price / COGS (Rp)")}
                  </Label>
                  <div className="relative">
                    <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-semibold text-neutral-400">
                      Rp
                    </span>
                    <Input
                      id="prod-cost"
                      type="text"
                      inputMode="numeric"
                      value={formatPriceInput(form.costPrice)}
                      onChange={(e) => {
                        setForm((prev) => ({
                          ...prev,
                          costPrice: parsePriceInput(e.target.value),
                        }))
                      }}
                      placeholder={t("Opsional", "Optional")}
                      className="h-11 rounded-[14px] pl-10 tabular-nums"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prod-stock">
                    {t("Stok Saat Ini", "Current Stock")}
                  </Label>
                  <Input
                    id="prod-stock"
                    type="number"
                    inputMode="numeric"
                    disabled={form.variants.length > 0}
                    placeholder="0"
                    value={
                      form.variants.length > 0
                        ? form.variants.reduce(
                            (sum, v) => sum + (v.stock || 0),
                            0
                          ) || ""
                        : form.stock === 0
                          ? ""
                          : form.stock
                    }
                    onChange={(e) => {
                      const raw = e.target.value.replace(/^0+(?=\d)/, "")
                      if (e.target.value !== raw) e.target.value = raw
                      setForm((prev) => ({
                        ...prev,
                        stock: raw === "" ? 0 : Number(raw) || 0,
                      }))
                    }}
                    className="h-11 rounded-[14px] tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prod-min-stock">
                    {t("Stok Minimum", "Minimum Stock")}
                  </Label>
                  <Input
                    id="prod-min-stock"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    placeholder="0"
                    value={form.minStock === 0 ? "" : form.minStock}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/^0+(?=\d)/, "")
                      if (e.target.value !== raw) e.target.value = raw
                      setForm((prev) => ({
                        ...prev,
                        minStock:
                          raw === "" ? 0 : Math.max(0, Number(raw) || 0),
                      }))
                    }}
                    className="h-11 rounded-[14px] tabular-nums"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* SKU & Barcode */}
          <div className="space-y-3.5 rounded-[22px] border border-neutral-100 bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.025)] sm:p-5 dark:border-border dark:bg-card">
            <div className="flex items-center gap-2.5">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#F1F5F9] text-neutral-800 dark:bg-muted dark:text-foreground">
                <ScanBarcodeIcon className="size-4.5 stroke-[2]" />
              </div>
              <h2 className="text-[12px] font-bold tracking-[0.12em] text-neutral-700 uppercase dark:text-muted-foreground">
                SKU &amp; Barcode
              </h2>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="prod-sku-barcode"
                className="text-[13px] font-semibold text-neutral-700 dark:text-muted-foreground"
              >
                SKU / Barcode{" "}
                <span aria-hidden="true" className="text-red-500">
                  *
                </span>
              </Label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <QrCodeIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-neutral-400" />
                  <Input
                    id="prod-sku-barcode"
                    value={form.sku}
                    onChange={(e) => {
                      const val = e.target.value
                      setForm((prev) => ({
                        ...prev,
                        sku: val,
                        barcode: val,
                      }))
                    }}
                    placeholder="SKU-12345678"
                    className="h-12 rounded-[14px] pl-10 font-mono text-[14.5px] font-bold tracking-wide"
                  />
                </div>
                <button
                  type="button"
                  title={t("Generate SKU acak", "Generate random SKU")}
                  aria-label={t("Generate SKU acak", "Generate random SKU")}
                  onClick={() => {
                    const generated = generateSkuCode()
                    setForm((prev) => ({
                      ...prev,
                      sku: generated,
                      barcode: generated,
                      variants: prev.variants.map((v, i) => ({
                        ...v,
                        sku: `${generated}-V${i + 1}`,
                        barcode: `${generated}${i + 1}`,
                      })),
                    }))
                    toast.success(
                      form.variants.length > 0
                        ? t(
                            `Kode baru dibuat: ${generated} (${form.variants.length} varian disesuaikan)`,
                            `New code generated: ${generated} (${form.variants.length} variants updated)`
                          )
                        : t(
                            `Kode baru dibuat: ${generated}`,
                            `New code generated: ${generated}`
                          )
                    )
                  }}
                  className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-[#F1F5F9] text-neutral-800 transition-colors hover:bg-neutral-200 active:scale-95 dark:bg-muted dark:text-foreground"
                >
                  <RefreshCwIcon className="size-4.5 stroke-[2]" />
                </button>
                <button
                  type="button"
                  title={t(
                    "Scan barcode dengan kamera",
                    "Scan barcode with camera"
                  )}
                  aria-label={t(
                    "Scan barcode dengan kamera",
                    "Scan barcode with camera"
                  )}
                  onClick={() => setCameraMode("form-barcode")}
                  className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-[#F1F5F9] text-neutral-800 transition-colors hover:bg-neutral-200 active:scale-95 dark:bg-muted dark:text-foreground"
                >
                  <CameraIcon className="size-4.5 stroke-[2]" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowBarcodePreview((prev) => !prev)}
              className="flex items-center gap-1.5 text-[13px] font-bold text-neutral-800 transition-colors hover:text-neutral-950 dark:text-foreground"
            >
              {showBarcodePreview ? (
                <ChevronDownIcon className="size-4 stroke-[2.2]" />
              ) : (
                <ChevronUpIcon className="size-4 stroke-[2.2]" />
              )}
              <span>
                {showBarcodePreview
                  ? t("Sembunyikan Preview Barcode", "Hide Barcode Preview")
                  : t("Tampilkan Preview Barcode", "Show Barcode Preview")}
              </span>
            </button>

            {showBarcodePreview && (
              <div className="mx-auto w-full max-w-md rounded-[18px] border border-neutral-200/80 bg-white px-4 py-4 dark:border-border dark:bg-card">
                <p className="text-center text-[13.5px] font-extrabold tracking-wide text-neutral-950 uppercase dark:text-foreground">
                  {form.name.trim() || t("NAMA PRODUK", "PRODUCT NAME")}
                </p>
                <div className="mx-auto mt-3 flex w-full max-w-[320px] items-center justify-center rounded-lg bg-white px-1 py-1">
                  <BarcodeSvg
                    value={form.sku || form.barcode || "SKU-00000000"}
                    height={68}
                    className="h-[68px] w-full"
                  />
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 text-[12.5px]">
                  <span className="font-mono font-semibold text-neutral-600 dark:text-muted-foreground">
                    {form.sku || form.barcode || "SKU-00000000"}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const code = form.sku || form.barcode || "SKU-00000000"
                      try {
                        const res = await saveBarcodeAsImage({
                          value: code,
                          title:
                            form.name.trim() || t("NAMA PRODUK", "PRODUCT NAME"),
                          subtitle: form.category,
                        })
                        if (res === "saved") {
                          toast.success(
                            t(
                              "Gambar barcode berhasil disimpan",
                              "Barcode image saved successfully"
                            )
                          )
                        } else if (res === "downloaded") {
                          toast.success(
                            t(
                              "Gambar barcode diunduh",
                              "Barcode image downloaded"
                            )
                          )
                        }
                      } catch {
                        toast.error(
                          t(
                            "Gagal menyimpan gambar barcode",
                            "Failed to save barcode image"
                          )
                        )
                      }
                    }}
                    className="inline-flex items-center gap-1.5 font-bold text-neutral-900 transition-colors hover:text-[#6FA800] active:scale-95 dark:text-foreground"
                  >
                    <DownloadIcon className="size-3.5 stroke-[2.2]" />
                    <span>{t("Simpan Gambar", "Save Image")}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Varian Produk */}
          <div className="space-y-3 rounded-[22px] border border-neutral-100 bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.025)] sm:p-5 dark:border-border dark:bg-card">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#F2ECFD] text-[#8B5CF6] dark:bg-purple-500/15 dark:text-purple-400">
                  <LayersIcon className="size-4 stroke-[2]" />
                </div>
                <div>
                  <h2 className="text-[12px] font-bold tracking-[0.12em] text-neutral-700 uppercase dark:text-muted-foreground">
                    {t("Varian Produk", "Product Variants")}
                  </h2>
                  <p className="text-[11.5px] text-neutral-500 dark:text-muted-foreground">
                    {t(
                      "Opsional (mis. Hot/Ice, Regular/Large)",
                      "Optional (e.g., Hot/Iced, Regular/Large)"
                    )}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-9 shrink-0 rounded-[12px] px-3 text-[12.5px] font-semibold"
                onClick={addVariantRow}
              >
                <PlusIcon className="size-3.5" />
                {t("Tambah Varian", "Add Variant")}
              </Button>
            </div>

            {form.variants.length > 0 && (
              <div className="space-y-2.5 pt-1">
                {form.variants.map((variant) => (
                  <div
                    key={variant.id}
                    className="space-y-2.5 rounded-[16px] border border-neutral-100 bg-neutral-50/60 p-3 dark:border-border dark:bg-muted/30"
                  >
                    <div className="flex items-end gap-2">
                      <div className="min-w-0 flex-1 space-y-1">
                        <Label className="text-[11px]">
                          {t("Nama Varian", "Variant Name")}
                        </Label>
                        <Input
                          value={variant.name}
                          onChange={(e) =>
                            updateVariantRow(variant.id, {
                              name: e.target.value,
                            })
                          }
                          placeholder={t(
                            "Contoh: Large / Iced",
                            "Example: Large / Iced"
                          )}
                          className="h-9 rounded-xl bg-white text-xs dark:bg-card"
                        />
                      </div>
                      <button
                        type="button"
                        aria-label={t("Hapus varian", "Remove variant")}
                        title={t("Hapus varian", "Remove variant")}
                        onClick={() => removeVariantRow(variant.id)}
                        className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-red-200/80 bg-white text-[#EF4444] transition-colors hover:bg-red-50 active:scale-95 dark:border-red-500/30 dark:bg-card dark:hover:bg-red-500/10"
                      >
                        <Trash2Icon className="size-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      <div className="space-y-1">
                        <Label className="text-[11px]">
                          {t("SKU Varian", "Variant SKU")}
                        </Label>
                        <Input
                          value={variant.sku}
                          onChange={(e) =>
                            updateVariantRow(variant.id, {
                              sku: e.target.value,
                            })
                          }
                          className="h-9 rounded-xl bg-white font-mono text-xs dark:bg-card"
                        />
                      </div>
                      <div className="space-y-1">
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
                      <div className="space-y-1">
                        <Label className="text-[11px]">
                          {t("Harga (Rp)", "Price (Rp)")}
                        </Label>
                        <Input
                          type="text"
                          inputMode="numeric"
                          placeholder="0"
                          value={formatPriceInput(variant.price)}
                          onChange={(e) => {
                            updateVariantRow(variant.id, {
                              price: parsePriceInput(e.target.value),
                            })
                          }}
                          className="h-9 rounded-xl bg-white text-xs tabular-nums dark:bg-card"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px]">
                          {t("Stok", "Stock")}
                        </Label>
                        <Input
                          type="number"
                          inputMode="numeric"
                          placeholder="0"
                          value={variant.stock === 0 ? "" : variant.stock}
                          onChange={(e) => {
                            const raw = e.target.value.replace(/^0+(?=\d)/, "")
                            if (e.target.value !== raw) e.target.value = raw
                            updateVariantRow(variant.id, {
                              stock: raw === "" ? 0 : Number(raw) || 0,
                            })
                          }}
                          className="h-9 rounded-xl bg-white text-xs tabular-nums dark:bg-card"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-neutral-100/90 bg-background px-4 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(0,0,0,0.04)] md:sticky md:inset-x-auto md:bottom-0 md:-mx-4 md:-mb-6 md:bg-background/90 md:px-4 md:pb-4 md:backdrop-blur-md lg:-mx-6 lg:px-6 dark:border-border/70 dark:shadow-[0_-4px_16px_rgba(0,0,0,0.2)]">
            <div className="flex gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={handleAttemptBack}
                className="h-12 flex-1 rounded-[14px] font-bold"
              >
                {t("Batal", "Cancel")}
              </Button>
              <Button
                type="button"
                disabled={!isFormDirty || isSavingProduct}
                onClick={() => void handleSaveProduct()}
                className={cn(
                  "h-12 flex-[2] rounded-[14px] font-bold",
                  isFormDirty && !isSavingProduct
                    ? "bg-[#A3E60D] text-neutral-950 hover:bg-[#95D60A]"
                    : "cursor-not-allowed bg-neutral-200 text-neutral-400 hover:bg-neutral-200 dark:bg-muted dark:text-muted-foreground"
                )}
              >
                {isSavingProduct
                  ? t("Menyimpan...", "Saving...")
                  : form.id
                    ? t("Simpan Perubahan", "Save Changes")
                    : t("Simpan Produk", "Save Product")}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Halaman Kelola Kategori Produk */}
      {subPage === "categories" && (() => {
        const sortedCategories = [
          UNCATEGORIZED_CATEGORY,
          ...categories.filter((c) => c !== UNCATEGORIZED_CATEGORY),
        ]
        const nonDefaultCount = categories.filter(
          (c) => c !== UNCATEGORIZED_CATEGORY
        ).length
        const totalProductCount = products.filter((p) => !p.archived).length
        const q = categorySearchQuery.trim().toLowerCase()
        const visibleCategories = q
          ? sortedCategories.filter((cat) => {
              const displayName =
                cat === UNCATEGORIZED_CATEGORY
                  ? t("Tanpa Kategori", "Uncategorized")
                  : cat
              return (
                displayName.toLowerCase().includes(q) ||
                cat.toLowerCase().includes(q)
              )
            })
          : sortedCategories

        return (
        <div className="flex flex-col gap-4 px-4 pb-6 lg:px-6">
          <div className="sticky top-0 z-20 -mx-4 flex items-center justify-between gap-3 border-b border-neutral-100/80 bg-background px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 md:bg-background/85 md:backdrop-blur-md lg:-mx-6 lg:px-6 dark:border-border/60">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (onCategoriesBack) {
                    onCategoriesBack()
                  } else {
                    setSubPage("list")
                  }
                }}
                aria-label={
                  onCategoriesBack
                    ? t("Kembali ke Home", "Back to Home")
                    : t("Kembali ke katalog", "Back to catalog")
                }
                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-800 transition-colors hover:bg-neutral-200 active:scale-95 dark:bg-muted dark:text-foreground"
              >
                <ChevronLeftIcon className="size-5 stroke-[2.2]" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-[18px] font-extrabold leading-tight tracking-tight text-neutral-950 dark:text-foreground">
                  {t("Kelola Kategori", "Manage Categories")}
                </h1>
                <p className="truncate text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                  {t(
                    "Kelola pengelompokan produk & etalase",
                    "Manage product grouping & catalog sections"
                  )}
                </p>
              </div>
            </div>
            <Button
              type="button"
              onClick={openCreateCategoryDrawer}
              className="h-10 shrink-0 rounded-full bg-[#A3E60D] px-4 text-[13.5px] font-extrabold text-neutral-950 shadow-[0_4px_14px_rgba(163,230,13,0.3)] hover:bg-[#95D60A] active:scale-95"
            >
              <PlusIcon className="size-4 stroke-[2.5]" />
              {t("Tambah", "Add")}
            </Button>
          </div>

          {/* Pencarian Kategori */}
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-neutral-400" />
            <Input
              value={categorySearchQuery}
              onChange={(e) => setCategorySearchQuery(e.target.value)}
              placeholder={t("Cari kategori...", "Search categories...")}
              className="h-12 rounded-[16px] border-neutral-200/80 bg-white pr-10 pl-11 text-[14px] shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card"
            />
            {categorySearchQuery && (
              <button
                type="button"
                onClick={() => setCategorySearchQuery("")}
                aria-label={t(
                  "Hapus pencarian kategori",
                  "Clear category search"
                )}
                className="absolute top-1/2 right-2.5 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-muted dark:hover:text-foreground"
              >
                <XIcon className="size-4" />
              </button>
            )}
          </div>

          {/* Ringkasan Kategori & Total Produk */}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex items-center gap-3 rounded-[18px] border border-neutral-100 bg-white px-4 py-3.5 shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-neutral-100 text-neutral-700 dark:bg-muted dark:text-foreground">
                <LayoutGridIcon className="size-4.5" />
              </div>
              <div className="min-w-0">
                <p className="text-[19px] font-extrabold leading-tight tabular-nums text-neutral-950 dark:text-foreground">
                  {nonDefaultCount}
                </p>
                <p className="truncate text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                  {t("Kategori", "Categories")}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-[18px] border border-neutral-100 bg-white px-4 py-3.5 shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-neutral-100 text-neutral-700 dark:bg-muted dark:text-foreground">
                <BoxIcon className="size-4.5" />
              </div>
              <div className="min-w-0">
                <p className="text-[19px] font-extrabold leading-tight tabular-nums text-neutral-950 dark:text-foreground">
                  {totalProductCount}
                </p>
                <p className="truncate text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                  {t("Total Produk", "Total Products")}
                </p>
              </div>
            </div>
          </div>

          {/* Daftar Kategori */}
          <div className="space-y-2.5 pb-20 md:pb-24">
            <h2 className="px-1 text-[11.5px] font-bold tracking-[0.14em] text-neutral-500 uppercase dark:text-muted-foreground">
              {t(
                `Daftar Kategori (${visibleCategories.length})`,
                `Category List (${visibleCategories.length})`
              )}
            </h2>
            {visibleCategories.length === 0 ? (
              <div className="rounded-[18px] border border-dashed border-neutral-200 bg-white px-4 py-10 text-center text-sm text-neutral-500 dark:border-border dark:bg-card dark:text-muted-foreground">
                {t("Kategori tidak ditemukan.", "No categories found.")}
              </div>
            ) : (
            <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2 2xl:grid-cols-3">
              {visibleCategories.map((cat) => {
                const usedCount = products.filter(
                  (p) => p.category === cat
                ).length
                const isDefault = cat === UNCATEGORIZED_CATEGORY
                const displayName = isDefault
                  ? t("Tanpa Kategori", "Uncategorized")
                  : cat
                const visual = getCategoryVisual(cat)
                const CatIcon = visual.Icon

                return (
                  <div
                    key={cat}
                    className="flex cursor-pointer items-center justify-between gap-2.5 rounded-[18px] border border-neutral-100 bg-white px-3.5 py-3 shadow-[0_2px_10px_rgba(0,0,0,0.02)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#B5E354]/80 hover:shadow-[0_6px_20px_rgba(163,230,13,0.12)] dark:border-border dark:bg-card dark:hover:border-lime-500/40 dark:hover:shadow-[0_6px_20px_rgba(0,0,0,0.28)]"
                  >
                    <button
                      type="button"
                      onClick={() => openEditCategoryDrawer(cat)}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                    >
                      <div
                        className={cn(
                          "flex size-11 shrink-0 items-center justify-center rounded-[14px]",
                          visual.bgClass
                        )}
                      >
                        <CatIcon className={cn("size-5", visual.iconClass)} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-[15px] font-bold text-neutral-950 dark:text-foreground">
                            {displayName}
                          </span>
                          {isDefault && (
                            <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold text-neutral-600 dark:bg-muted dark:text-muted-foreground">
                              Default
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                          {isDefault
                            ? t(
                                `${usedCount} Produk · Default sistem`,
                                `${usedCount} Products · System default`
                              )
                            : t(`${usedCount} Produk`, `${usedCount} Products`)}
                        </p>
                      </div>
                      <ChevronRightIcon className="size-4 shrink-0 text-neutral-400" />
                    </button>
                    <div className="flex shrink-0 items-center gap-1">
                      {!isDefault && (
                        <>
                          <button
                            type="button"
                            aria-label={t(
                              `Edit kategori ${displayName}`,
                              `Edit category ${displayName}`
                            )}
                            title={t(
                              "Edit & assign produk",
                              "Edit & assign products"
                            )}
                            onClick={() => openEditCategoryDrawer(cat)}
                            className="flex size-9 cursor-pointer items-center justify-center rounded-xl text-neutral-600 hover:bg-neutral-100 active:scale-95 dark:text-muted-foreground dark:hover:bg-accent"
                          >
                            <SquarePenIcon className="size-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={t(
                              `Hapus kategori ${displayName}`,
                              `Delete category ${displayName}`
                            )}
                            onClick={() =>
                              setConfirmDeleteCategory({
                                name: cat,
                                usedCount,
                              })
                            }
                            className="flex size-9 cursor-pointer items-center justify-center rounded-xl text-[#EF4444] hover:bg-red-50 active:scale-95 dark:hover:bg-red-500/10"
                          >
                            <Trash2Icon className="size-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
            )}
          </div>

          {/* Floating Action Button: Tambah Kategori */}
          <button
            type="button"
            onClick={openCreateCategoryDrawer}
            aria-label={t("Tambah kategori baru", "Add new category")}
            title={t("Tambah Kategori", "Add Category")}
            className="fixed right-5 bottom-[calc(1.25rem+env(safe-area-inset-bottom))] z-20 flex size-14 items-center justify-center rounded-full bg-[#A3E60D] text-neutral-950 shadow-[0_8px_24px_rgba(163,230,13,0.42)] transition-all hover:scale-105 hover:bg-[#95D60A] active:scale-95 md:right-8 md:bottom-8"
          >
            <PlusIcon className="size-7 stroke-[2.3]" />
          </button>
        </div>
        )
      })()}

      {/* Drawer Tambah / Edit Kategori & Assign Produk */}
      <Drawer
        showSwipeHandle
        open={categoryDrawerMode !== null}
        onOpenChange={(open) => {
          if (!open) {
            setCategoryDrawerMode(null)
            setEditingCategory(null)
          }
        }}
      >
        <DrawerContent className="max-h-[88svh] sm:mx-auto sm:max-w-lg sm:border-x">
          {categoryDrawerMode && (() => {
            const previewVisual = editingCategoryValue.trim()
              ? getCategoryVisual(editingCategoryValue)
              : {
                  Icon: LayoutGridIcon,
                  bgClass: "bg-[#F1FBE0] dark:bg-lime-500/15",
                  iconClass: "text-[#6BA400] dark:text-lime-400",
                }
            const PreviewIcon = previewVisual.Icon

            return (
            <>
              <DrawerHeader className="flex flex-row items-center justify-between border-b px-5 pt-3 pb-3">
                <div className="flex min-w-0 items-center gap-3 text-left">
                  <div
                    className={cn(
                      "flex size-11 shrink-0 items-center justify-center rounded-[14px] transition-colors",
                      previewVisual.bgClass
                    )}
                  >
                    <PreviewIcon
                      className={cn("size-5", previewVisual.iconClass)}
                    />
                  </div>
                  <div className="min-w-0">
                    <DrawerTitle className="text-[17px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                      {categoryDrawerMode === "create"
                        ? t("Tambah Kategori", "Add Category")
                        : t("Edit Kategori", "Edit Category")}
                    </DrawerTitle>
                    <DrawerDescription className="text-[12px] text-neutral-500 dark:text-muted-foreground">
                      {categoryDrawerMode === "create"
                        ? t(
                            "Ikon menyesuaikan otomatis sesuai nama",
                            "Icon adjusts automatically based on name"
                          )
                        : t(
                            "Ubah nama & pilih produk untuk kategori ini",
                            "Rename & select products for this category"
                          )}
                    </DrawerDescription>
                  </div>
                </div>
                <DrawerClose
                  aria-label={t("Tutup", "Close")}
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-muted dark:text-foreground"
                >
                  <XIcon className="size-4" />
                </DrawerClose>
              </DrawerHeader>

              <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-category-name">
                    {t("Nama Kategori", "Category Name")}
                  </Label>
                  <Input
                    id="edit-category-name"
                    disabled={
                      categoryDrawerMode === "edit" &&
                      editingCategory === UNCATEGORIZED_CATEGORY
                    }
                    value={editingCategoryValue}
                    onChange={(e) => setEditingCategoryValue(e.target.value)}
                    placeholder={t(
                      "Contoh: Makanan, Minuman Dingin...",
                      "Example: Food, Cold Drinks..."
                    )}
                    className="h-11 rounded-[14px]"
                  />
                </div>

                {!(
                  categoryDrawerMode === "edit" &&
                  editingCategory === UNCATEGORIZED_CATEGORY
                ) && (
                  <div className="space-y-2">
                    <span className="text-[12px] font-semibold text-neutral-500 dark:text-muted-foreground">
                      {t("Saran Kategori Cepat:", "Quick Category Suggestions:")}
                    </span>
                    {/* Desktop: Dropdown */}
                    <div className="hidden md:block">
                      <Select
                        value={
                          QUICK_CATEGORY_SUGGESTIONS.map((s) =>
                            isEn ? s.en : s.id
                          ).find(
                            (label) =>
                              label.toLowerCase() ===
                              editingCategoryValue.trim().toLowerCase()
                          ) ?? ""
                        }
                        onValueChange={(val) => {
                          if (val) setEditingCategoryValue(val)
                        }}
                      >
                        <SelectTrigger className="w-full rounded-[14px] data-[size=default]:h-10">
                          <SelectValue
                            placeholder={t(
                              "Pilih saran kategori...",
                              "Choose a suggested category..."
                            )}
                          />
                        </SelectTrigger>
                        <SelectContent>
                          {QUICK_CATEGORY_SUGGESTIONS.map((suggestion) => {
                            const label = isEn ? suggestion.en : suggestion.id
                            const chipVisual = getCategoryVisual(suggestion.id)
                            const ChipIcon = chipVisual.Icon
                            return (
                              <SelectItem key={suggestion.id} value={label}>
                                <span className="inline-flex items-center gap-2">
                                  <ChipIcon
                                    className={cn(
                                      "size-3.5",
                                      chipVisual.iconClass
                                    )}
                                  />
                                  {label}
                                </span>
                              </SelectItem>
                            )
                          })}
                        </SelectContent>
                      </Select>
                    </div>
                    {/* Mobile: Scrollable Horizontal Chips */}
                    <div className="no-scrollbar -mx-5 flex items-center gap-2 overflow-x-auto px-5 pb-0.5 md:hidden">
                      {QUICK_CATEGORY_SUGGESTIONS.map((suggestion) => {
                        const label = isEn ? suggestion.en : suggestion.id
                        const chipVisual = getCategoryVisual(suggestion.id)
                        const ChipIcon = chipVisual.Icon
                        const isSelected =
                          editingCategoryValue.trim().toLowerCase() ===
                          label.toLowerCase()
                        return (
                          <button
                            key={suggestion.id}
                            type="button"
                            onClick={() => setEditingCategoryValue(label)}
                            className={cn(
                              "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] font-bold whitespace-nowrap transition-all active:scale-95",
                              isSelected
                                ? "border-[#A3E60D] bg-[#F5FDE6] text-neutral-950 dark:border-lime-500/60 dark:bg-lime-500/15 dark:text-foreground"
                                : "border-neutral-200/80 bg-neutral-50 text-neutral-800 hover:border-neutral-300 hover:bg-neutral-100 dark:border-border dark:bg-muted/50 dark:text-foreground dark:hover:bg-muted"
                            )}
                          >
                            <ChipIcon
                              className={cn("size-3.5", chipVisual.iconClass)}
                            />
                            {label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11.5px] font-bold tracking-[0.12em] text-neutral-500 uppercase dark:text-muted-foreground">
                      {t(
                        `Assign Produk (${assignedProductIds.length})`,
                        `Assign Products (${assignedProductIds.length})`
                      )}
                    </span>
                  </div>

                  <div className="relative">
                    <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-neutral-400" />
                    <Input
                      value={assignSearchQuery}
                      onChange={(e) => setAssignSearchQuery(e.target.value)}
                      placeholder={t("Cari produk...", "Search products...")}
                      className="h-10 rounded-[12px] pr-9 pl-9 text-sm"
                    />
                    {assignSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setAssignSearchQuery("")}
                        aria-label={t("Hapus pencarian", "Clear search")}
                        className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 active:scale-95 dark:hover:bg-muted dark:hover:text-foreground"
                      >
                        <XIcon className="size-3.5 stroke-[2.2]" />
                      </button>
                    )}
                  </div>

                  <div className="max-h-[300px] space-y-1.5 overflow-y-auto pr-0.5">
                    {assignableProducts.length === 0 ? (
                      <p className="py-6 text-center text-xs text-muted-foreground">
                        {t("Produk tidak ditemukan.", "No products found.")}
                      </p>
                    ) : (
                      assignableProducts.map((product) => {
                        const checked = assignedProductIds.includes(product.id)
                        return (
                          <label
                            key={product.id}
                            className={cn(
                              "flex cursor-pointer items-center gap-3 rounded-[14px] border px-3 py-2.5 transition-colors",
                              checked
                                ? "border-[#BBE55E] bg-[#F5FDE6] dark:border-lime-500/40 dark:bg-lime-500/10"
                                : "border-neutral-100 bg-white hover:bg-neutral-50 dark:border-border dark:bg-card"
                            )}
                          >
                            <Checkbox
                              checked={checked}
                              onCheckedChange={(next) => {
                                setAssignedProductIds((prev) =>
                                  next
                                    ? [...prev, product.id]
                                    : prev.filter((id) => id !== product.id)
                                )
                              }}
                            />
                            <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-neutral-100 dark:bg-muted">
                              {product.image ? (
                                <CachedImage
                                  src={product.image}
                                  alt={product.name}
                                  loading="lazy"
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <BoxIcon className="size-4 text-neutral-400" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[13.5px] font-bold text-neutral-950 dark:text-foreground">
                                {product.name}
                              </p>
                              <p className="truncate text-[11px] text-neutral-500 dark:text-muted-foreground">
                                {product.sku} &bull; {t("Saat ini:", "Current:")}{" "}
                                {product.category === UNCATEGORIZED_CATEGORY
                                  ? t("Tanpa Kategori", "Uncategorized")
                                  : product.category}
                              </p>
                            </div>
                          </label>
                        )
                      })
                    )}
                  </div>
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
                  disabled={isSavingCategory}
                  onClick={() => void handleSaveCategory()}
                  className="h-11 flex-[1.5] rounded-[14px] bg-[#A3E60D] font-bold text-neutral-950 hover:bg-[#95D60A]"
                >
                  <CheckIcon className="size-4 stroke-[2.4]" />
                  {isSavingCategory
                    ? t("Menyimpan...", "Saving...")
                    : categoryDrawerMode === "create"
                      ? t("Tambah", "Add")
                      : t("Simpan Perubahan", "Save Changes")}
                </Button>
              </DrawerFooter>
            </>
            )
          })()}
        </DrawerContent>
      </Drawer>

      {/* Konfirmasi Buang Perubahan Form */}
      <Drawer
        open={confirmDiscardOpen}
        onOpenChange={setConfirmDiscardOpen}
      >
        <DrawerContent className="sm:mx-auto sm:max-w-md sm:border-x">
          <DrawerHeader className="px-4 pt-4 pb-2 text-left">
            <DrawerTitle className="text-[17px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
              {t("Buang Perubahan?", "Discard Changes?")}
            </DrawerTitle>
            <DrawerDescription className="text-[13px] text-neutral-500 dark:text-muted-foreground">
              {t(
                "Ada perubahan pada form produk yang belum disimpan. Jika keluar sekarang, perubahan tersebut akan hilang.",
                "There are unsaved changes in the product form. If you leave now, those changes will be lost."
              )}
            </DrawerDescription>
          </DrawerHeader>
          <DrawerFooter className="flex-row gap-2.5 px-4 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <DrawerClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 flex-1 rounded-[14px] font-bold"
                />
              }
            >
              {t("Lanjut Edit", "Keep Editing")}
            </DrawerClose>
            <Button
              type="button"
              onClick={() => {
                pendingImageFileRef.current = null
                setConfirmDiscardOpen(false)
                setSubPage("list")
              }}
              className="h-11 flex-1 rounded-[14px] bg-[#EF4444] font-bold text-white hover:bg-[#DC2626]"
            >
              {t("Buang Perubahan", "Discard Changes")}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {/* Konfirmasi Hapus / Arsipkan Produk */}
      <Drawer
        open={confirmDeleteProduct !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmDeleteProduct(null)
        }}
      >
        <DrawerContent className="sm:mx-auto sm:max-w-md sm:border-x">
          {confirmDeleteProduct && (
            <>
              <DrawerHeader className="px-4 pt-4 pb-2 text-left">
                <DrawerTitle className="text-[17px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                  {t("Hapus Produk Permanen?", "Delete Product Permanently?")}
                </DrawerTitle>
                <DrawerDescription className="text-[13px] text-neutral-500 dark:text-muted-foreground">
                  {t(
                    "Tindakan ini tidak dapat dibatalkan. Jika hanya ingin menyembunyikan dari Kasir, gunakan tombol Arsipkan.",
                    "This action cannot be undone. If you only want to hide it from the POS, use the Archive button."
                  )}
                </DrawerDescription>
              </DrawerHeader>

              <div className="px-4 py-2">
                <div className="flex items-center gap-3 rounded-[16px] border border-neutral-100 bg-neutral-50 p-3 dark:border-border dark:bg-muted/40">
                  <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-white dark:bg-muted">
                    {confirmDeleteProduct.image ? (
                      <CachedImage
                        src={confirmDeleteProduct.image}
                        alt={confirmDeleteProduct.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <BoxIcon className="size-5 text-neutral-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-bold text-neutral-950 dark:text-foreground">
                      {confirmDeleteProduct.name}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[11.5px] text-neutral-500 dark:text-muted-foreground">
                      {confirmDeleteProduct.sku} &bull;{" "}
                      {formatRupiah(confirmDeleteProduct.price)}
                    </p>
                  </div>
                </div>
              </div>

              <DrawerFooter className="flex-row gap-2.5 px-4 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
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
                  onClick={() => {
                    handleDeleteProduct(confirmDeleteProduct)
                    setConfirmDeleteProduct(null)
                  }}
                  className="h-11 flex-1 rounded-[14px] bg-[#EF4444] font-bold text-white hover:bg-[#DC2626]"
                >
                  <Trash2Icon className="size-4" />
                  {t("Hapus Permanen", "Delete Permanently")}
                </Button>
              </DrawerFooter>
            </>
          )}
        </DrawerContent>
      </Drawer>

      {/* Konfirmasi Hapus Kategori */}
      <Drawer
        open={confirmDeleteCategory !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmDeleteCategory(null)
        }}
      >
        <DrawerContent className="sm:mx-auto sm:max-w-md sm:border-x">
          {confirmDeleteCategory && (
            <>
              <DrawerHeader className="px-4 pt-4 pb-2 text-left">
                <DrawerTitle className="text-[17px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                  {t("Hapus Kategori?", "Delete Category?")}
                </DrawerTitle>
                <DrawerDescription className="text-[13px] text-neutral-500 dark:text-muted-foreground">
                  {confirmDeleteCategory.usedCount > 0
                    ? t(
                        `${confirmDeleteCategory.usedCount} produk di kategori ini akan dipindahkan ke "Tanpa Kategori".`,
                        `${confirmDeleteCategory.usedCount} products in this category will be moved to "Uncategorized".`
                      )
                    : t(
                        "Kategori ini tidak memiliki produk. Tindakan ini tidak dapat dibatalkan.",
                        "This category has no products. This action cannot be undone."
                      )}
                </DrawerDescription>
              </DrawerHeader>

              <div className="px-4 py-2">
                <div className="flex items-center gap-3 rounded-[16px] border border-neutral-100 bg-neutral-50 p-3 dark:border-border dark:bg-muted/40">
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-[12px] bg-white dark:bg-muted">
                    <TagIcon className="size-5 text-neutral-500 dark:text-muted-foreground" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-bold text-neutral-950 dark:text-foreground">
                      {confirmDeleteCategory.name}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-neutral-500 dark:text-muted-foreground">
                      {t(
                        `${confirmDeleteCategory.usedCount} produk terhubung`,
                        `${confirmDeleteCategory.usedCount} products linked`
                      )}
                    </p>
                  </div>
                </div>
              </div>

              <DrawerFooter className="flex-row gap-2.5 px-4 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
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
                  disabled={isSavingCategory}
                  onClick={async () => {
                    await handleDeleteCategory(
                      confirmDeleteCategory.name,
                      confirmDeleteCategory.usedCount
                    )
                    setConfirmDeleteCategory(null)
                  }}
                  className="h-11 flex-1 rounded-[14px] bg-[#EF4444] font-bold text-white hover:bg-[#DC2626]"
                >
                  <Trash2Icon className="size-4" />
                  {isSavingCategory
                    ? t("Menghapus...", "Deleting...")
                    : t("Hapus Kategori", "Delete Category")}
                </Button>
              </DrawerFooter>
            </>
          )}
        </DrawerContent>
      </Drawer>

      {/* Drawer Preview Detail Produk */}
      <Drawer
        showSwipeHandle
        open={previewProduct !== null}
        onOpenChange={(open) => {
          if (!open) setPreviewProduct(null)
        }}
      >
        <DrawerContent className="max-h-[88svh] sm:mx-auto sm:max-w-lg sm:border-x">
          {previewProduct && (() => {
            const catVisual = getCategoryVisual(previewProduct.category)
            const CatIcon = catVisual.Icon
            const categoryLabel =
              previewProduct.category === UNCATEGORIZED_CATEGORY
                ? t("Tanpa Kategori", "Uncategorized")
                : previewProduct.category
            const isOut =
              !previewProduct.isInfiniteStock && previewProduct.stock <= 0
            const isLow =
              !previewProduct.isInfiniteStock &&
              previewProduct.stock > 0 &&
              previewProduct.stock <= previewProduct.minStock
            const hasVariants =
              Boolean(previewProduct.variants) &&
              (previewProduct.variants?.length ?? 0) > 0
            const profitMargin =
              previewProduct.costPrice && previewProduct.costPrice > 0
                ? previewProduct.price - previewProduct.costPrice
                : null
            const barcodeCode = previewProduct.sku || previewProduct.barcode

            return (
              <>
                <DrawerHeader className="flex flex-row items-center justify-between border-b px-5 pt-3 pb-3">
                  <div className="min-w-0 text-left">
                    <DrawerTitle className="text-[17px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                      {t("Detail Produk", "Product Details")}
                    </DrawerTitle>
                    <DrawerDescription className="text-[12px] text-neutral-500 dark:text-muted-foreground">
                      {t(
                        "Pratinjau informasi, harga, stok & barcode",
                        "Preview information, price, stock & barcode"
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

                <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
                  {/* Hero Produk */}
                  <div className="flex items-start gap-3.5">
                    <div className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-[18px] border border-neutral-100 bg-[#F5F7F9] shadow-xs dark:border-border dark:bg-muted">
                      {previewProduct.image ? (
                        <CachedImage
                          src={previewProduct.image}
                          alt={previewProduct.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <BoxIcon className="size-9 text-neutral-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10.5px] font-bold",
                            previewProduct.archived
                              ? "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                              : "bg-[#E7F8EE] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300"
                          )}
                        >
                          {previewProduct.archived
                            ? t("Diarsipkan", "Archived")
                            : t("Aktif", "Active")}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10.5px] font-bold tabular-nums",
                            previewProduct.isInfiniteStock
                              ? "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                              : isOut
                                ? "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400"
                                : isLow
                                  ? "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                                  : "bg-neutral-100 text-neutral-700 dark:bg-muted dark:text-muted-foreground"
                          )}
                        >
                          {previewProduct.isInfiniteStock
                            ? t("Stok Tak Terbatas", "Unlimited Stock")
                            : isOut
                              ? t("Stok Habis", "Out of Stock")
                              : isLow
                                ? t("Stok Menipis", "Low Stock")
                                : t("Stok Aman", "In Stock")}
                        </span>
                      </div>
                      <h3 className="text-[17px] leading-snug font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                        {previewProduct.name}
                      </h3>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold",
                            catVisual.bgClass,
                            catVisual.iconClass
                          )}
                        >
                          <CatIcon className="size-3" />
                          {categoryLabel}
                        </span>
                        {previewProduct.preparationArea && (
                          <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11.5px] font-semibold text-neutral-600 dark:bg-muted dark:text-muted-foreground">
                            {previewProduct.preparationArea}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {previewProduct.description && (
                    <div className="rounded-[14px] border border-neutral-100 bg-neutral-50/70 px-3.5 py-2.5 text-[13px] leading-relaxed text-neutral-600 dark:border-border dark:bg-muted/30 dark:text-muted-foreground">
                      {previewProduct.description}
                    </div>
                  )}

                  {/* Ringkasan Harga & Stok */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-[16px] border border-neutral-100 bg-white px-3.5 py-3 shadow-[0_1px_6px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card">
                      <p className="text-[11px] font-semibold text-neutral-500 uppercase dark:text-muted-foreground">
                        {t("Harga Jual", "Selling Price")}
                      </p>
                      <p className="mt-1 text-[16px] font-extrabold tracking-tight text-neutral-950 tabular-nums dark:text-foreground">
                        {hasVariants ? t("Mulai ", "From ") : ""}
                        {formatRupiah(previewProduct.price)}
                      </p>
                    </div>
                    <div className="rounded-[16px] border border-neutral-100 bg-white px-3.5 py-3 shadow-[0_1px_6px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card">
                      <p className="text-[11px] font-semibold text-neutral-500 uppercase dark:text-muted-foreground">
                        {t("Harga Modal (HPP)", "Cost Price (COGS)")}
                      </p>
                      <p className="mt-1 text-[15px] font-bold tracking-tight text-neutral-900 tabular-nums dark:text-foreground">
                        {previewProduct.costPrice && previewProduct.costPrice > 0
                          ? formatRupiah(previewProduct.costPrice)
                          : "—"}
                      </p>
                      {profitMargin !== null && (
                        <p
                          className={cn(
                            "mt-0.5 text-[11px] font-semibold tabular-nums",
                            profitMargin >= 0
                              ? "text-[#15803D] dark:text-emerald-400"
                              : "text-red-600 dark:text-red-400"
                          )}
                        >
                          {t("Margin:", "Margin:")} {formatRupiah(profitMargin)}
                        </p>
                      )}
                    </div>
                    <div className="rounded-[16px] border border-neutral-100 bg-white px-3.5 py-3 shadow-[0_1px_6px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card">
                      <p className="text-[11px] font-semibold text-neutral-500 uppercase dark:text-muted-foreground">
                        {t("Stok Saat Ini", "Current Stock")}
                      </p>
                      <p className="mt-1 text-[16px] font-extrabold text-neutral-950 tabular-nums dark:text-foreground">
                        {previewProduct.isInfiniteStock
                          ? "∞"
                          : previewProduct.stock}
                      </p>
                    </div>
                    <div className="rounded-[16px] border border-neutral-100 bg-white px-3.5 py-3 shadow-[0_1px_6px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card">
                      <p className="text-[11px] font-semibold text-neutral-500 uppercase dark:text-muted-foreground">
                        {t("Stok Minimum", "Minimum Stock")}
                      </p>
                      <p className="mt-1 text-[16px] font-extrabold text-neutral-950 tabular-nums dark:text-foreground">
                        {previewProduct.isInfiniteStock
                          ? "—"
                          : previewProduct.minStock}
                      </p>
                    </div>
                  </div>

                  {/* Daftar Varian */}
                  {hasVariants && previewProduct.variants && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <LayersIcon className="size-4 text-purple-600 dark:text-purple-400" />
                        <span className="text-[12px] font-bold tracking-[0.08em] text-neutral-700 uppercase dark:text-muted-foreground">
                          {t(
                            `Varian Produk (${previewProduct.variants.length})`,
                            `Product Variants (${previewProduct.variants.length})`
                          )}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {previewProduct.variants.map((variant) => {
                          const vOut = variant.stock <= 0
                          const vLow =
                            variant.stock > 0 &&
                            variant.stock <= previewProduct.minStock
                          return (
                            <div
                              key={variant.id}
                              className="flex items-center justify-between gap-3 rounded-[14px] border border-neutral-100 bg-neutral-50/70 px-3.5 py-2.5 dark:border-border dark:bg-muted/30"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[13.5px] font-bold text-neutral-950 dark:text-foreground">
                                  {variant.name}
                                </p>
                                <p className="truncate font-mono text-[11px] text-neutral-500 dark:text-muted-foreground">
                                  {variant.sku}
                                </p>
                              </div>
                              <div className="flex shrink-0 flex-col items-end gap-0.5">
                                <span className="text-[13.5px] font-extrabold text-neutral-950 tabular-nums dark:text-foreground">
                                  {formatRupiah(variant.price)}
                                </span>
                                <span
                                  className={cn(
                                    "rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                                    vOut
                                      ? "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400"
                                      : vLow
                                        ? "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                                        : "bg-[#E7F8EE] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300"
                                  )}
                                >
                                  {t(
                                    `Stok: ${variant.stock}`,
                                    `Stock: ${variant.stock}`
                                  )}
                                </span>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {/* SKU & Barcode */}
                  <div className="rounded-[18px] border border-neutral-100 bg-white p-3.5 shadow-[0_1px_6px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ScanBarcodeIcon className="size-4 text-neutral-600 dark:text-muted-foreground" />
                        <span className="text-[12px] font-bold tracking-[0.08em] text-neutral-700 uppercase dark:text-muted-foreground">
                          SKU &amp; Barcode
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(barcodeCode)
                              toast.success(
                                t(
                                  `SKU "${barcodeCode}" disalin`,
                                  `SKU "${barcodeCode}" copied`
                                )
                              )
                            } catch {
                              toast.error(
                                t("Gagal menyalin kode", "Failed to copy code")
                              )
                            }
                          }}
                          className="inline-flex h-7 items-center gap-1 rounded-lg bg-neutral-100 px-2.5 text-[11px] font-bold text-neutral-700 transition-colors hover:bg-neutral-200 active:scale-95 dark:bg-muted dark:text-foreground"
                        >
                          <CopyIcon className="size-3" />
                          {t("Salin", "Copy")}
                        </button>
                        <button
                          type="button"
                          onClick={() => setBarcodeProduct(previewProduct)}
                          className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#F2FBE0] px-2.5 text-[11px] font-bold text-[#4D7C0F] transition-colors hover:bg-[#E7F6C8] active:scale-95 dark:bg-lime-500/15 dark:text-lime-300"
                        >
                          <QrCodeIcon className="size-3" />
                          {t("Perbesar", "Enlarge")}
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-col items-center rounded-[12px] border border-neutral-100 bg-white px-3 py-2.5 dark:border-border">
                      <BarcodeSvg
                        value={barcodeCode || "SKU-00000000"}
                        height={52}
                        className="h-[52px] w-full max-w-[280px]"
                      />
                      <span className="mt-1.5 font-mono text-[12px] font-bold tracking-[0.12em] text-neutral-700">
                        {barcodeCode || "—"}
                      </span>
                    </div>
                  </div>
                </div>

                <DrawerFooter className="flex-row gap-2 border-t px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const target = previewProduct
                      setPreviewProduct(null)
                      setConfirmDeleteProduct(target)
                    }}
                    aria-label={t(
                      `Hapus ${previewProduct.name}`,
                      `Delete ${previewProduct.name}`
                    )}
                    title={t("Hapus permanen", "Delete permanently")}
                    className="size-11 shrink-0 rounded-[14px] border-red-200 p-0 text-[#EF4444] hover:bg-red-50 hover:text-red-600 dark:border-red-500/30 dark:hover:bg-red-500/10"
                  >
                    <Trash2Icon className="size-4.5 stroke-[2]" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      toggleArchive(previewProduct)
                      setPreviewProduct((prev) =>
                        prev ? { ...prev, archived: !prev.archived } : null
                      )
                    }}
                    className={cn(
                      "h-11 flex-1 rounded-[14px] font-bold",
                      previewProduct.archived
                        ? "border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500/30 dark:text-emerald-300 dark:hover:bg-emerald-500/10"
                        : "border-amber-200 text-amber-700 hover:bg-amber-50 dark:border-amber-500/30 dark:text-amber-300 dark:hover:bg-amber-500/10"
                    )}
                  >
                    {previewProduct.archived ? (
                      <>
                        <ArchiveRestoreIcon className="size-4 stroke-[2]" />
                        {t("Aktifkan", "Restore")}
                      </>
                    ) : (
                      <>
                        <ArchiveIcon className="size-4 stroke-[2]" />
                        {t("Arsipkan", "Archive")}
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      const target = previewProduct
                      setPreviewProduct(null)
                      openEditForm(target)
                    }}
                    className="h-11 flex-[1.4] rounded-[14px] bg-[#A3E60D] font-bold text-neutral-950 hover:bg-[#95D60A]"
                  >
                    <SquarePenIcon className="size-4 stroke-[2.2]" />
                    {t("Edit Produk", "Edit Product")}
                  </Button>
                </DrawerFooter>
              </>
            )
          })()}
        </DrawerContent>
      </Drawer>

      {/* Drawer Barcode Produk */}
      <Drawer
        showSwipeHandle
        open={barcodeProduct !== null}
        onOpenChange={(open) => {
          if (!open) setBarcodeProduct(null)
        }}
      >
        <DrawerContent className="sm:mx-auto sm:max-w-md sm:border-x">
          {barcodeProduct && (
            <>
              <DrawerHeader className="flex flex-row items-center justify-between px-5 pt-3 pb-2">
                <DrawerTitle className="text-[18px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                  {t("Barcode Produk", "Product Barcode")}
                </DrawerTitle>
                <DrawerClose
                  aria-label={t("Tutup", "Close")}
                  className="flex size-8 items-center justify-center rounded-full text-neutral-600 transition-colors hover:bg-neutral-100 active:scale-95 dark:text-muted-foreground dark:hover:bg-accent"
                >
                  <XIcon className="size-5" />
                </DrawerClose>
              </DrawerHeader>

              <div className="space-y-4 px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
                <div className="flex flex-col items-center rounded-[22px] border border-neutral-100 bg-white px-5 py-6 text-center shadow-[0_2px_14px_rgba(0,0,0,0.03)] dark:border-border dark:bg-card">
                  <p className="text-[16px] font-extrabold tracking-tight text-neutral-950 uppercase dark:text-foreground">
                    {barcodeProduct.name}
                  </p>
                  <p className="mt-0.5 text-[11.5px] font-bold tracking-[0.12em] text-neutral-400 uppercase dark:text-muted-foreground">
                    {barcodeProduct.category === UNCATEGORIZED_CATEGORY
                      ? t("Tanpa Kategori", "Uncategorized")
                      : barcodeProduct.category}
                  </p>

                  <div className="mt-5 w-full rounded-xl bg-white px-2 py-2">
                    <BarcodeSvg
                      value={barcodeProduct.sku || barcodeProduct.barcode}
                      height={92}
                      className="h-[92px] w-full"
                    />
                  </div>

                  <div className="mt-4 rounded-xl bg-[#F4F5F6] px-4 py-1.5 font-mono text-[13.5px] font-bold tracking-[0.14em] text-neutral-900 dark:bg-muted dark:text-foreground">
                    {barcodeProduct.sku || barcodeProduct.barcode}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={async () => {
                      const code = barcodeProduct.sku || barcodeProduct.barcode
                      try {
                        await navigator.clipboard.writeText(code)
                        toast.success(
                          t(`SKU "${code}" disalin`, `SKU "${code}" copied`)
                        )
                      } catch {
                        toast.error(
                          t("Gagal menyalin kode", "Failed to copy code")
                        )
                      }
                    }}
                    className="flex h-12 items-center justify-center gap-2 rounded-[14px] border border-neutral-200 bg-white text-[14px] font-bold text-[#8AD000] transition-colors hover:bg-neutral-50 active:scale-[0.98] dark:border-border dark:bg-card dark:text-lime-400"
                  >
                    <CopyIcon className="size-4 stroke-[2.2]" />
                    <span>{t("Salin SKU", "Copy SKU")}</span>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      const code = barcodeProduct.sku || barcodeProduct.barcode
                      try {
                        const res = await saveBarcodeAsImage({
                          value: code,
                          title: barcodeProduct.name,
                          subtitle: barcodeProduct.category,
                        })
                        if (res === "saved") {
                          toast.success(
                            t(
                              "Gambar barcode berhasil disimpan",
                              "Barcode image saved successfully"
                            )
                          )
                        } else if (res === "downloaded") {
                          toast.success(
                            t(
                              "Gambar barcode diunduh",
                              "Barcode image downloaded"
                            )
                          )
                        }
                      } catch {
                        toast.error(
                          t(
                            "Gagal menyimpan gambar barcode",
                            "Failed to save barcode image"
                          )
                        )
                      }
                    }}
                    className="flex h-12 items-center justify-center gap-2 rounded-[14px] bg-[#A3E60D] text-[14px] font-bold text-neutral-950 shadow-[0_4px_14px_rgba(163,230,13,0.3)] transition-colors hover:bg-[#95D60A] active:scale-[0.98]"
                  >
                    <DownloadIcon className="size-4 stroke-[2.2]" />
                    <span>{t("Simpan Gambar", "Save Image")}</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </DrawerContent>
      </Drawer>

      <CameraCaptureSheet
        open={productCameraOpen}
        onOpenChange={setProductCameraOpen}
        title={t("Foto Produk", "Product Photo")}
        onCapture={(dataUrl) => {
          void handleCapturedProductPhoto(dataUrl)
        }}
      />

      <BarcodeCameraSheet
        open={cameraMode !== null}
        onOpenChange={(open) => {
          if (!open) setCameraMode(null)
        }}
        onDetected={(code) => {
          if (cameraMode === "form-barcode") {
            setForm((prev) => ({ ...prev, sku: code, barcode: code }))
            setCameraMode(null)
            toast.success(
              t(`Barcode diisi: ${code}`, `Barcode filled: ${code}`)
            )
          } else {
            setSearchQuery(code)
            setCameraMode(null)
          }
        }}
      />
    </>
  )
}
