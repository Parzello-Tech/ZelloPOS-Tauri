import * as React from "react"
import { createPortal } from "react-dom"
import { toast } from "sonner"
import { CachedImage } from "@/components/cached-image"
import {
  BarcodeCameraSheet,
  type BarcodeSessionItem,
} from "@/components/barcode-camera-sheet"
import { CameraCaptureSheet } from "@/components/camera-capture-sheet"
import { useBarcodeScanner } from "@/hooks/use-barcode-scanner"
import { useI18n } from "@/hooks/use-app-lang"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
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
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  calcItemNetTotal,
  formatRupiah,
  type PosCartItem,
  type PosHoldBill,
  type PosProduct,
  type PosProductVariant,
  type PosStockMovement,
} from "@/lib/pos-catalog"
import {
  ArrowDownAZIcon,
  ArrowDownWideNarrowIcon,
  ArrowUpDownIcon,
  ArrowUpNarrowWideIcon,
  BanknoteIcon,
  CameraIcon,
  CheckCircle2Icon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  CreditCardIcon,
  Grid2x2Icon,
  Grid3x3Icon,
  ImageIcon,
  LayoutGridIcon,
  ListFilterIcon,
  MinusIcon,
  PackageIcon,
  PauseCircleIcon,
  PlusIcon,
  PrinterIcon,
  QrCodeIcon,
  ReceiptTextIcon,
  ScanBarcodeIcon,
  SearchIcon,
  ShoppingCartIcon,
  Trash2Icon,
  TrendingDownIcon,
  TrendingUpIcon,
  XIcon,
} from "lucide-react"
import { cn } from "@/lib/utils"

import { invoke, isTauri } from "@tauri-apps/api/core"
import { generateUuid, isValidUuid } from "@/lib/local-db"
import { DEFAULT_FREE_LIMITS } from "@/lib/pos-subscription"
import { ProBadge, ProUsageBar } from "@/components/pos-pro-gate"
import { LockIcon } from "lucide-react"
import { localDb } from "@/lib/local-db-store"
import { compressImageToDataUrl } from "@/lib/supabase-storage"
import { type PosHardwareSettings } from "@/lib/pos-hardware"
import {
  DEFAULT_STORE_SETTINGS,
  type PosStoreSettings,
} from "@/lib/pos-settings"
import {
  type Transaction,
  type TransactionItem,
} from "@/types/database"

function applyRounding(value: number, mode: PosStoreSettings["roundingMode"]): number {
  if (mode === "none") return Math.round(value)
  const step = Number(mode)
  if (!Number.isFinite(step) || step <= 0) return Math.round(value)
  return Math.round(value / step) * step
}

function formatThousandsInput(value: number): string {
  if (!value || value <= 0) return ""
  return Math.floor(value).toLocaleString("id-ID")
}

function parseThousandsInput(raw: string): number {
  const digits = raw.replace(/\D/g, "")
  return digits ? Number(digits) : 0
}

function isExplicitDrawerClose(reason?: string): boolean {
  return (
    reason === "close-press" ||
    reason === "imperative-action" ||
    reason === "none"
  )
}

function getCashPresets(total: number): number[] {
  const base = Math.max(0, Math.round(total))
  const candidates = new Set<number>([base])
  const steps =
    base >= 100000
      ? [50000, 100000]
      : base >= 50000
        ? [10000, 50000, 100000]
        : [5000, 10000, 20000, 50000, 100000]
  for (const step of steps) {
    const rounded = Math.ceil((base + 1) / step) * step
    if (rounded > base) candidates.add(rounded)
  }
  const commonBills = [
    10000, 20000, 50000, 100000, 150000, 200000, 250000, 300000, 500000,
    1000000,
  ]
  for (const bill of commonBills) {
    if (bill > base) candidates.add(bill)
  }
  return Array.from(candidates)
    .sort((a, b) => a - b)
    .slice(0, 4)
}

export function PosCashierView({
  products,
  setProducts,
  categories,
  storeId = "default",
  storeSettings = DEFAULT_STORE_SETTINGS,
  hardware,
  currentUserId = null,
  isActive = true,
  hasUnlimitedTransactions = true,
  onOpenSubscription,
  onViewTransactions,
  onStockSale,
  onTransactionSaved,
}: {
  products: PosProduct[]
  setProducts: React.Dispatch<React.SetStateAction<PosProduct[]>>
  categories: string[]
  storeId?: string
  storeSettings?: PosStoreSettings
  hardware?: PosHardwareSettings
  currentUserId?: string | null
  isActive?: boolean
  hasUnlimitedTransactions?: boolean
  onOpenSubscription?: () => void
  onViewTransactions?: (txId?: string) => void
  onStockSale?: (movements: PosStockMovement[]) => void
  onTransactionSaved?: (tx: Transaction, items: TransactionItem[]) => void
}) {
  const { t, locale, isEn } = useI18n()
  const [monthlyTxCount, setMonthlyTxCount] = React.useState(0)

  React.useEffect(() => {
    if (hasUnlimitedTransactions) return
    let cancelled = false
    const monthPrefix = new Date().toISOString().slice(0, 7)
    void localDb.listTransactions(storeId).then((rows) => {
      if (cancelled) return
      const count = rows.filter(
        (tx) =>
          tx.status === "Berhasil" &&
          (tx.created_at ?? "").slice(0, 7) === monthPrefix
      ).length
      setMonthlyTxCount(count)
    })
    return () => {
      cancelled = true
    }
  }, [storeId, hasUnlimitedTransactions])
  const paymentMethodLabel = React.useCallback(
    (method: Transaction["payment_method"]) => {
      if (method === "Tunai") return t("Tunai", "Cash")
      if (method === "Transfer") return t("Transfer", "Transfer")
      return method
    },
    [t]
  )
  const [searchQuery, setSearchQuery] = React.useState("")
  const [activeCategory, setActiveCategory] = React.useState<string>("Semua")
  const [sortOrder, setSortOrder] = React.useState<
    | "default"
    | "name_asc"
    | "price_asc"
    | "price_desc"
    | "stock_desc"
    | "stock_asc"
  >("default")
  const [productGridSize, setProductGridSize] = React.useState<
    "sm" | "md" | "lg"
  >(() => {
    try {
      const saved = localStorage.getItem("tauri-pos-cashier-grid-size")
      if (saved === "sm" || saved === "md" || saved === "lg") return saved
    } catch {
      // Abaikan error localStorage
    }
    return "lg"
  })
  const updateProductGridSize = (next: "sm" | "md" | "lg") => {
    setProductGridSize(next)
    try {
      localStorage.setItem("tauri-pos-cashier-grid-size", next)
    } catch {
      // Abaikan error localStorage
    }
  }
  const [cart, setCart] = React.useState<PosCartItem[]>([])
  const [mobileCartOpen, setMobileCartOpen] = React.useState(false)
  const [customItemOpen, setCustomItemOpen] = React.useState(false)
  const [customName, setCustomName] = React.useState("")
  const [customPrice, setCustomPrice] = React.useState("")
  const [customQty, setCustomQty] = React.useState(1)

  // Diskon global & pajak (mengikuti storeSettings)
  const [globalDiscountType, setGlobalDiscountType] = React.useState<
    "nominal" | "percent"
  >("nominal")
  const [globalDiscountValue, setGlobalDiscountValue] = React.useState(0)
  const taxStorageKey = `tauri-pos-cashier-tax-enabled:${storeId}`
  const readSavedTaxEnabled = React.useCallback((): boolean | null => {
    try {
      const saved = localStorage.getItem(taxStorageKey)
      if (saved === "true") return true
      if (saved === "false") return false
    } catch {
      // Abaikan error pembacaan localStorage
    }
    return null
  }, [taxStorageKey])

  const [taxEnabled, setTaxEnabled] = React.useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(`tauri-pos-cashier-tax-enabled:${storeId}`)
      if (saved === "true") return true
      if (saved === "false") return false
    } catch {
      // Abaikan error pembacaan localStorage
    }
    return storeSettings.taxEnabled
  })

  const updateTaxEnabled = React.useCallback(
    (next: boolean) => {
      setTaxEnabled(next)
      try {
        localStorage.setItem(taxStorageKey, String(next))
      } catch {
        // Abaikan error penyimpanan localStorage
      }
    },
    [taxStorageKey]
  )

  React.useEffect(() => {
    const saved = readSavedTaxEnabled()
    setTaxEnabled(saved !== null ? saved : storeSettings.taxEnabled)
  }, [readSavedTaxEnabled, storeSettings.taxEnabled])

  // Hold bills (dipersist per toko di localDb)
  const [holdBills, setHoldBills] = React.useState<PosHoldBill[]>(
    () => localDb.readStoreScopedJson<PosHoldBill[]>("hold_bills", storeId) ?? []
  )

  React.useEffect(() => {
    setHoldBills(
      localDb.readStoreScopedJson<PosHoldBill[]>("hold_bills", storeId) ?? []
    )
  }, [storeId])

  React.useEffect(() => {
    localDb.writeStoreScopedJson("hold_bills", storeId, holdBills)
  }, [holdBills, storeId])
  const [holdSheetOpen, setHoldSheetOpen] = React.useState(false)
  const [holdLabel, setHoldLabel] = React.useState("")

  // Variant picker
  const [variantProduct, setVariantProduct] = React.useState<PosProduct | null>(
    null
  )

  // Checkout / Payment sheet
  const [checkoutOpen, setCheckoutOpen] = React.useState(false)
  const [cameraScannerOpen, setCameraScannerOpen] = React.useState(false)
  const [scanSessionItems, setScanSessionItems] = React.useState<
    BarcodeSessionItem[]
  >([])

  React.useEffect(() => {
    if (cameraScannerOpen) {
      setScanSessionItems([])
    }
  }, [cameraScannerOpen])
  const [expandCartItems, setExpandCartItems] = React.useState(false)
  const [isMobileViewport, setIsMobileViewport] = React.useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(max-width: 1023px)").matches
      : false
  )
  React.useEffect(() => {
    if (typeof window === "undefined") return
    const mq = window.matchMedia("(max-width: 1023px)")
    const onChange = (e: MediaQueryListEvent) => setIsMobileViewport(e.matches)
    setIsMobileViewport(mq.matches)
    mq.addEventListener("change", onChange)
    return () => mq.removeEventListener("change", onChange)
  }, [])
  const [currentPage, setCurrentPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(12)
  const [paymentMode, setPaymentMode] = React.useState<
    "tunai" | "qris" | "transfer"
  >("tunai")
  const [cashReceived, setCashReceived] = React.useState<number>(0)
  const [transferProofUrl, setTransferProofUrl] = React.useState<string | null>(
    null
  )
  const [transferCameraOpen, setTransferCameraOpen] = React.useState(false)
  const transferProofInputRef = React.useRef<HTMLInputElement | null>(null)
  const [completedTx, setCompletedTx] = React.useState<{
    tx: Transaction
    receiptText: string
    hasTransferProof: boolean
  } | null>(null)

  const filteredProducts = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = products.filter((p) => {
      if (p.archived) return false
      if (activeCategory !== "Semua" && p.category !== activeCategory) {
        return false
      }
      if (!q) return true
      const matchProduct =
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
      const matchVariant = p.variants?.some(
        (v) =>
          v.name.toLowerCase().includes(q) ||
          v.sku.toLowerCase().includes(q) ||
          v.barcode.toLowerCase().includes(q)
      )
      return matchProduct || Boolean(matchVariant)
    })

    if (sortOrder === "name_asc") {
      return [...list].sort((a, b) =>
        a.name.localeCompare(b.name, isEn ? "en" : "id")
      )
    }
    if (sortOrder === "price_asc") {
      return [...list].sort((a, b) => a.price - b.price)
    }
    if (sortOrder === "price_desc") {
      return [...list].sort((a, b) => b.price - a.price)
    }
    if (sortOrder === "stock_desc") {
      return [...list].sort((a, b) => b.stock - a.stock)
    }
    if (sortOrder === "stock_asc") {
      return [...list].sort((a, b) => a.stock - b.stock)
    }
    return list
  }, [products, activeCategory, searchQuery, sortOrder, isEn])

  const cartQtyByProduct = React.useMemo(() => {
    const map: Record<string, number> = {}
    for (const item of cart) {
      map[item.productId] = (map[item.productId] ?? 0) + item.qty
    }
    return map
  }, [cart])

  const handleAddCustomItem = () => {
    const name = customName.trim()
    const price = Number(customPrice)
    const qty = Math.max(1, Number(customQty) || 1)
    if (!name) {
      toast.error(t("Masukkan nama produk kustom", "Enter a custom product name"))
      return
    }
    if (!Number.isFinite(price) || price <= 0) {
      toast.error(
        t(
          "Masukkan harga produk kustom yang valid",
          "Enter a valid custom product price"
        )
      )
      return
    }
    const customId = `custom-${Date.now()}`
    setCart((prev) => [
      ...prev,
      {
        key: customId,
        productId: customId,
        name,
        sku: "KUSTOM",
        unitPrice: price,
        qty,
        discountType: "nominal",
        discountValue: 0,
        maxStock: 9999,
      },
    ])
    setCustomName("")
    setCustomPrice("")
    setCustomQty(1)
    setCustomItemOpen(false)
    toast.success(
      t(`${name} ditambahkan ke keranjang`, `${name} added to cart`)
    )
  }

  React.useEffect(() => {
    setCurrentPage(1)
  }, [activeCategory, searchQuery, pageSize])

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedProducts = React.useMemo(() => {
    const start = (safePage - 1) * pageSize
    return filteredProducts.slice(start, start + pageSize)
  }, [filteredProducts, safePage, pageSize])
  const startItem =
    filteredProducts.length === 0 ? 0 : (safePage - 1) * pageSize + 1
  const endItem = Math.min(safePage * pageSize, filteredProducts.length)

  // Kalkulasi keranjang mengikuti pengaturan pajak & pembulatan toko
  const taxRate = Math.max(0, Number(storeSettings.taxRate ?? 0))
  const taxMode = storeSettings.taxMode ?? "exclusive"
  const subtotal = React.useMemo(
    () => cart.reduce((sum, item) => sum + calcItemNetTotal(item), 0),
    [cart]
  )
  const globalDiscountAmount = React.useMemo(() => {
    if (globalDiscountValue <= 0) return 0
    return globalDiscountType === "percent"
      ? Math.min(subtotal, (subtotal * globalDiscountValue) / 100)
      : Math.min(subtotal, globalDiscountValue)
  }, [subtotal, globalDiscountType, globalDiscountValue])
  const afterDiscount = Math.max(0, subtotal - globalDiscountAmount)
  const taxAmount = React.useMemo(() => {
    if (!taxEnabled || taxRate <= 0) return 0
    if (taxMode === "inclusive") {
      return Math.round(afterDiscount - afterDiscount / (1 + taxRate / 100))
    }
    return Math.round((afterDiscount * taxRate) / 100)
  }, [taxEnabled, taxRate, taxMode, afterDiscount])
  const grandTotal = React.useMemo(() => {
    const raw = taxMode === "inclusive" ? afterDiscount : afterDiscount + taxAmount
    return applyRounding(raw, storeSettings.roundingMode ?? "none")
  }, [taxMode, afterDiscount, taxAmount, storeSettings.roundingMode])

  const addToCart = React.useCallback(
    (product: PosProduct, variant?: PosProductVariant) => {
      const key = variant ? `${product.id}:${variant.id}` : product.id
      const stock = variant ? variant.stock : product.stock
      const price = variant ? variant.price : product.price
      const sku = variant ? variant.sku : product.sku

      setCart((prev) => {
        const existing = prev.find((item) => item.key === key)
        if (existing) {
          return prev.map((item) =>
            item.key === key ? { ...item, qty: item.qty + 1 } : item
          )
        }
        return [
          ...prev,
          {
            key,
            productId: product.id,
            variantId: variant?.id,
            name: product.name,
            variantName: variant?.name,
            sku,
            image: product.image,
            unitPrice: price,
            qty: 1,
            discountType: "nominal",
            discountValue: 0,
            maxStock: stock,
          },
        ]
      })
    },
    []
  )

  const handleProductClick = React.useCallback(
    (product: PosProduct) => {
      if (product.variants && product.variants.length > 0) {
        setVariantProduct(product)
        return
      }
      addToCart(product)
    },
    [addToCart]
  )

  const recordScanSessionItem = React.useCallback(
    (product: PosProduct, variant?: PosProductVariant) => {
      const key = variant ? `${product.id}:${variant.id}` : product.id
      const unitPrice = variant ? variant.price : product.price
      setScanSessionItems((prev) => {
        const existing = prev.find((item) => item.key === key)
        if (existing) {
          return [
            { ...existing, qty: existing.qty + 1 },
            ...prev.filter((item) => item.key !== key),
          ]
        }
        return [
          {
            key,
            name: product.name,
            subtitle: variant?.name ?? (product.sku || undefined),
            image: product.image,
            unitPrice,
            qty: 1,
          },
          ...prev,
        ]
      })
    },
    []
  )

  const processScannedCode = React.useCallback(
    (rawCode: string): boolean => {
      const q = rawCode.trim().toLowerCase()
      if (!q) return false

      for (const product of products) {
        if (
          product.barcode.toLowerCase() === q ||
          product.sku.toLowerCase() === q
        ) {
          handleProductClick(product)
          if (!product.variants || product.variants.length === 0) {
            recordScanSessionItem(product)
          }
          toast.success(
            t(
              `Scan berhasil: ${product.name}`,
              `Scanned: ${product.name}`
            )
          )
          return true
        }
        const matchedVariant = product.variants?.find(
          (v) => v.barcode.toLowerCase() === q || v.sku.toLowerCase() === q
        )
        if (matchedVariant) {
          addToCart(product, matchedVariant)
          recordScanSessionItem(product, matchedVariant)
          toast.success(
            t(
              `Scan berhasil: ${product.name} (${matchedVariant.name})`,
              `Scanned: ${product.name} (${matchedVariant.name})`
            )
          )
          return true
        }
      }

      toast.error(
        t(
          `Barcode / SKU "${rawCode}" tidak ditemukan`,
          `Barcode / SKU "${rawCode}" not found`
        )
      )
      return false
    },
    [products, addToCart, handleProductClick, recordScanSessionItem, t]
  )

  useBarcodeScanner({
    enabled:
      !checkoutOpen &&
      !holdSheetOpen &&
      !cameraScannerOpen &&
      !mobileCartOpen &&
      !customItemOpen &&
      !variantProduct,
    onScan: processScannedCode,
  })

  const handleBarcodeEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return
    if (processScannedCode(searchQuery)) {
      setSearchQuery("")
    }
  }

  const updateCartQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.key !== key) return item
          const nextQty = item.qty + delta
          if (nextQty <= 0) return null
          return { ...item, qty: nextQty }
        })
        .filter((item): item is PosCartItem => item !== null)
    )
  }

  const updateItemDiscount = (
    key: string,
    discountType: "nominal" | "percent",
    discountValue: number
  ) => {
    setCart((prev) =>
      prev.map((item) =>
        item.key === key
          ? { ...item, discountType, discountValue: Math.max(0, discountValue) }
          : item
      )
    )
  }

  const clearCart = () => {
    setCart([])
    setGlobalDiscountValue(0)
  }

  const handleSaveHoldBill = () => {
    if (cart.length === 0) {
      toast.error(t("Keranjang masih kosong", "Cart is empty"))
      return
    }
    const now = new Date()
    const timeStr = now.toLocaleTimeString(locale, {
      hour: "2-digit",
      minute: "2-digit",
    })
    const newHold: PosHoldBill = {
      id: `HOLD-${String(holdBills.length + 1).padStart(3, "0")}`,
      label: holdLabel.trim() || `${t("Tagihan", "Bill")} ${timeStr}`,
      createdAt: timeStr,
      items: cart,
      globalDiscountType,
      globalDiscountValue,
      taxEnabled,
    }
    setHoldBills((prev) => [newHold, ...prev])
    setHoldLabel("")
    clearCart()
    setHoldSheetOpen(false)
    toast.success(
      t(
        `Tagihan "${newHold.label}" disimpan ke Hold Bill`,
        `Bill "${newHold.label}" saved to Hold Bill`
      )
    )
  }

  const handleResumeHoldBill = (bill: PosHoldBill) => {
    setCart(bill.items)
    setGlobalDiscountType(bill.globalDiscountType)
    setGlobalDiscountValue(bill.globalDiscountValue)
    setTaxEnabled(bill.taxEnabled)
    setHoldBills((prev) => prev.filter((b) => b.id !== bill.id))
    setHoldSheetOpen(false)
    toast.info(
      t(
        `Tagihan "${bill.label}" dipanggil ke keranjang`,
        `Bill "${bill.label}" recalled to cart`
      )
    )
  }

  const openCheckout = () => {
    if (cart.length === 0) {
      toast.error(
        t(
          "Tambahkan item ke keranjang terlebih dahulu",
          "Add items to the cart first"
        )
      )
      return
    }
    setPaymentMode("tunai")
    setCashReceived(grandTotal)
    setTransferProofUrl(null)
    setCheckoutOpen(true)
  }

  const handleTransferProofChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast.error(
        t(
          "File bukti transfer harus berupa gambar",
          "Transfer proof file must be an image"
        )
      )
      return
    }
    try {
      const compressedDataUrl = await compressImageToDataUrl(file, {
        maxDim: 1024,
        quality: 0.62,
      })
      setTransferProofUrl(compressedDataUrl)
      toast.success(
        t(
          "Foto bukti transfer dikompres & dilampirkan",
          "Transfer proof photo compressed & attached"
        )
      )
    } catch {
      toast.error(
        t(
          "Gagal memproses foto bukti transfer",
          "Failed to process transfer proof photo"
        )
      )
    }
  }

  const printReceiptText = React.useCallback(
    (receiptText: string) => {
      if (!hardware?.printerEnabled || !isTauri()) {
        toast.info(
          t(
            "Printer belum terkonfigurasi di menu Cetak & Struk",
            "Printer is not configured in Print & Receipt settings"
          )
        )
        return
      }
      const printPromise =
        hardware.printerConnection === "LAN"
          ? invoke("print_escpos_lan", {
              ip: hardware.printerIp,
              port: hardware.printerPort,
              autoCut: hardware.autoCut,
              text: receiptText,
            })
          : hardware.printerConnection === "USB"
            ? invoke("print_raw_system", {
                printerName: hardware.printerNameOrPort,
                text: receiptText,
                autoCut: hardware.autoCut,
              })
            : null

      if (!printPromise) {
        toast.info(
          t(
            "Jenis koneksi printer tidak didukung untuk cetak langsung",
            "Printer connection type is not supported for direct printing"
          )
        )
        return
      }
      toast.info(
        t("Mengirim struk ke printer...", "Sending receipt to printer...")
      )
      void printPromise.catch((err) => {
        toast.error(
          `${t("Cetak struk gagal", "Receipt print failed")}: ${typeof err === "string" ? err : err instanceof Error ? err.message : t("Error printer", "Printer error")}`
        )
      })
    },
    [hardware, t]
  )

  const isPaymentValid = React.useMemo(() => {
    if (grandTotal <= 0) return cart.length > 0
    if (paymentMode === "tunai") return cashReceived >= grandTotal
    return true
  }, [cart.length, grandTotal, paymentMode, cashReceived])

  const completeTransaction = () => {
    if (
      !hasUnlimitedTransactions &&
      monthlyTxCount >= DEFAULT_FREE_LIMITS.maxTransactionsPerMonth
    ) {
      toast.info(
        t(
          `Batas ${DEFAULT_FREE_LIMITS.maxTransactionsPerMonth} transaksi/bulan paket Gratis tercapai. Upgrade ke Pro untuk transaksi tanpa batas.`,
          `Free plan limit of ${DEFAULT_FREE_LIMITS.maxTransactionsPerMonth} monthly transactions reached. Upgrade to Pro for unlimited transactions.`
        )
      )
      onOpenSubscription?.()
      return
    }
    if (!isPaymentValid) {
      toast.error(
        t(
          "Nominal pembayaran belum mencukupi grand total",
          "Payment amount is less than the grand total"
        )
      )
      return
    }

    const nowIso = new Date().toISOString()
    const txId = generateUuid()

    // Catat mutasi stok penjualan dengan UUID & ISO-8601
    if (onStockSale) {
      const saleMovements: PosStockMovement[] = cart
        .filter((item) => {
          const prod = products.find((p) => p.id === item.productId)
          return Boolean(prod && !prod.isInfiniteStock)
        })
        .map((item) => {
          const prod = products.find((p) => p.id === item.productId)
          const variant = item.variantId
            ? prod?.variants?.find((v) => v.id === item.variantId)
            : undefined
          const beforeStock = variant ? variant.stock : (prod?.stock ?? 0)
          return {
            id: generateUuid(),
            timestamp: nowIso,
            productId: item.productId,
            variantId: item.variantId,
            productName: item.name,
            variantName: item.variantName,
            sku: item.sku,
            type: "Penjualan",
            delta: -item.qty,
            beforeStock,
            afterStock: beforeStock - item.qty,
            note: "Penjualan kasir (POS)",
          }
        })
      if (saleMovements.length > 0) {
        onStockSale(saleMovements)
      }
    }

    // Potong stok lokal (abaikan produk isInfiniteStock)
    setProducts((prev) =>
      prev.map((product) => {
        if (product.isInfiniteStock) return product
        const matchingItems = cart.filter((c) => c.productId === product.id)
        if (matchingItems.length === 0) return product

        if (product.variants && product.variants.length > 0) {
          const updatedVariants = product.variants.map((v) => {
            const matched = matchingItems.find((c) => c.variantId === v.id)
            return matched ? { ...v, stock: v.stock - matched.qty } : v
          })
          const totalStock = updatedVariants.reduce(
            (sum, v) => sum + v.stock,
            0
          )
          return { ...product, variants: updatedVariants, stock: totalStock }
        }

        const totalQty = matchingItems.reduce((sum, c) => sum + c.qty, 0)
        return { ...product, stock: product.stock - totalQty }
      })
    )

    const change =
      paymentMode === "tunai" ? Math.max(0, cashReceived - grandTotal) : 0

    const mappedMethod: Transaction["payment_method"] =
      paymentMode === "tunai"
        ? "Tunai"
        : paymentMode === "qris"
          ? "QRIS"
          : "Transfer"

    const localReceiptNo = txId.slice(0, 8).toUpperCase()

    const hasTransferProof =
      (paymentMode === "transfer" || paymentMode === "qris") &&
      Boolean(transferProofUrl)

    const txRecord: Transaction = {
      id: txId,
      local_id: localReceiptNo,
      store_id: storeId,
      cashier_id: isValidUuid(currentUserId) ? currentUserId : null,
      table_id: null,
      customer_id: null,
      total_amount: grandTotal,
      discount_total: globalDiscountAmount,
      voucher_info: {},
      payment_method: mappedMethod,
      cash_paid: paymentMode === "tunai" ? cashReceived : grandTotal,
      change_amount: change,
      status: "Berhasil",
      notes: null,
      tax_amount: taxAmount,
      tax_rate: taxAmount > 0 ? taxRate : 0,
      tax_mode: taxMode,
      transfer_proof_url: hasTransferProof ? transferProofUrl : null,
      created_at: nowIso,
    }

    const txItems: TransactionItem[] = cart.map((item) => {
      const matchedProduct = products.find((p) => p.id === item.productId)
      return {
        id: generateUuid(),
        transaction_id: txId,
        product_id: isValidUuid(item.productId) ? item.productId : null,
        product_name: item.name,
        product_sku: item.sku || null,
        unit_price: item.unitPrice,
        cost_price: matchedProduct?.costPrice ?? 0,
        quantity: item.qty,
        subtotal: calcItemNetTotal(item),
        selected_variants: item.variantName
          ? {
              id: item.variantId ?? item.variantName,
              name: item.variantName,
              sku: item.sku,
              price: item.unitPrice,
            }
          : null,
        discount_applied:
          item.discountValue > 0
            ? {
                type: item.discountType === "percent" ? "percentage" : "fixed",
                value: item.discountValue,
              }
            : null,
        notes: null,
        status: "Pending",
      }
    })

    const cartSnapshot = [...cart]
    onTransactionSaved?.(txRecord, txItems)
    if (!hasUnlimitedTransactions) {
      setMonthlyTxCount((prev) => prev + 1)
    }

    const receiptText = [
      storeSettings.storeName || "ZelloPOS",
      storeSettings.address || "",
      storeSettings.phone ? `${t("Telp", "Phone")}: ${storeSettings.phone}` : "",
      "------------------------",
      `No: ${localReceiptNo}`,
      `${t("Metode", "Method")}: ${paymentMethodLabel(mappedMethod)}`,
      "------------------------",
      ...cartSnapshot.map(
        (i) =>
          `${i.name}${i.variantName ? ` (${i.variantName})` : ""}\n${i.qty} x ${formatRupiah(i.unitPrice)}  ${formatRupiah(calcItemNetTotal(i))}`
      ),
      "------------------------",
      taxAmount > 0
        ? `${t("Pajak", "Tax")} (${taxRate}%): ${formatRupiah(taxAmount)}`
        : "",
      `Total: ${formatRupiah(grandTotal)}`,
      `${t("Bayar", "Paid")}: ${formatRupiah(txRecord.cash_paid ?? grandTotal)}`,
      `${t("Kembali", "Change")}: ${formatRupiah(change)}`,
      storeSettings.receiptFooter || "",
    ]
      .filter(Boolean)
      .join("\n")

    clearCart()
    setTransferProofUrl(null)
    setCheckoutOpen(false)
    setCompletedTx({
      tx: txRecord,
      receiptText,
      hasTransferProof,
    })
  }

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-4 px-4 lg:grid-cols-12 lg:px-6",
        cart.length > 0 && "pb-24 lg:pb-0"
      )}
    >
      {/* Panel Kiri: Katalog & Pencarian Cepat */}
      <div className="flex flex-col gap-4 lg:col-span-7">
        {!hasUnlimitedTransactions && (
          <ProUsageBar
            label={t("Kuota Transaksi Bulan Ini", "Monthly Transaction Quota")}
            current={monthlyTxCount}
            max={DEFAULT_FREE_LIMITS.maxTransactionsPerMonth}
            onUpgrade={onOpenSubscription}
          />
        )}
        {/* Baris Pencarian + Scan + Tambah Kustom */}
        <div className="flex items-center gap-2.5">
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-neutral-900 dark:text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleBarcodeEnter}
              placeholder={t("Cari produk...", "Search products...")}
              className="h-12 rounded-full border border-neutral-200/80 bg-white pr-10 pl-11 text-[15px] shadow-[0_2px_10px_rgba(0,0,0,0.02)] placeholder:text-neutral-500 focus-visible:border-[#A3E60D] focus-visible:ring-[#A3E60D]/30 dark:border-border dark:bg-card"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label={t("Hapus pencarian", "Clear search")}
                className="absolute top-1/2 right-3 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 active:scale-95 dark:hover:bg-muted dark:hover:text-foreground"
              >
                <XIcon className="size-3.5 stroke-[2.2]" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setHoldSheetOpen(true)}
            aria-label="Hold Bill"
            title="Hold Bill"
            className={cn(
              "relative flex size-12 shrink-0 items-center justify-center rounded-full border bg-white shadow-[0_2px_10px_rgba(0,0,0,0.02)] transition-all active:scale-95 lg:hidden dark:bg-card",
              holdBills.length > 0
                ? "border-[#A3E60D] text-neutral-950 dark:border-lime-500/50 dark:text-foreground"
                : "border-neutral-200/80 text-neutral-700 hover:bg-neutral-50 dark:border-border dark:text-foreground"
            )}
          >
            <PauseCircleIcon className="size-5 stroke-[1.9]" />
            {holdBills.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-[#A3E60D] px-1 text-[10px] font-extrabold leading-none text-neutral-950 shadow-xs ring-2 ring-white dark:ring-background">
                {holdBills.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setCameraScannerOpen(true)}
            aria-label={t(
              "Scan barcode dengan kamera",
              "Scan barcode with camera"
            )}
            title={t("Scan Barcode", "Scan Barcode")}
            className="hidden size-12 shrink-0 items-center justify-center rounded-full border border-[#CBEF78] bg-white text-neutral-900 shadow-[0_2px_10px_rgba(0,0,0,0.02)] transition-all hover:bg-[#F5FDE6] active:scale-95 lg:flex dark:border-lime-500/40 dark:bg-card dark:text-foreground"
          >
            <ScanBarcodeIcon className="size-5 stroke-[1.9]" />
          </button>
          <button
            type="button"
            onClick={() => setCustomItemOpen(true)}
            aria-label={t("Tambah produk kustom", "Add custom product")}
            title={t("Produk Kustom", "Custom Product")}
            className="hidden size-12 shrink-0 items-center justify-center rounded-full bg-[#A3E60D] text-neutral-950 shadow-[0_4px_14px_rgba(163,230,13,0.32)] transition-all hover:bg-[#95D60A] active:scale-95 lg:flex"
          >
            <PlusIcon className="size-6 stroke-[2]" />
          </button>
        </div>

        {/* Baris Sortir & Chip Kategori */}
        <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-0.5 lg:mx-0 lg:px-0">
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={t("Urutkan produk", "Sort products")}
              title={t("Urutkan produk", "Sort products")}
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-full border outline-none transition-all active:scale-95",
                sortOrder !== "default"
                  ? "border-[#A3E60D] bg-[#F2FBE0] text-neutral-950 dark:border-lime-500/60 dark:bg-lime-500/20 dark:text-lime-300"
                  : "border-neutral-200/70 bg-[#F5F6F5] text-neutral-800 hover:bg-neutral-200/70 dark:border-border dark:bg-muted dark:text-foreground"
              )}
            >
              <ArrowUpDownIcon className="size-4 stroke-[2]" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              sideOffset={8}
              className="w-52 rounded-2xl border border-neutral-100 p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.14)] dark:border-border"
            >
              <DropdownMenuGroup>
                <DropdownMenuLabel className="px-2.5 py-1.5 text-[11px] font-bold tracking-[0.1em] text-neutral-400 uppercase dark:text-muted-foreground">
                  {t("Urutkan Produk", "Sort Products")}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {(
                  [
                    {
                      id: "default",
                      label: t("Default", "Default"),
                      icon: ListFilterIcon,
                    },
                    {
                      id: "name_asc",
                      label: t("Nama (A–Z)", "Name (A–Z)"),
                      icon: ArrowDownAZIcon,
                    },
                    {
                      id: "price_asc",
                      label: t("Harga Terendah", "Lowest Price"),
                      icon: TrendingDownIcon,
                    },
                    {
                      id: "price_desc",
                      label: t("Harga Tertinggi", "Highest Price"),
                      icon: TrendingUpIcon,
                    },
                    {
                      id: "stock_desc",
                      label: t("Stok Tertinggi", "Highest Stock"),
                      icon: ArrowDownWideNarrowIcon,
                    },
                    {
                      id: "stock_asc",
                      label: t("Stok Terendah", "Lowest Stock"),
                      icon: ArrowUpNarrowWideIcon,
                    },
                  ] as const
                ).map((opt) => {
                  const isSelected = sortOrder === opt.id
                  const Icon = opt.icon
                  return (
                    <DropdownMenuItem
                      key={opt.id}
                      onClick={() => setSortOrder(opt.id)}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-[13px] font-medium",
                        isSelected &&
                          "bg-[#F2F9E4] font-bold text-neutral-950 focus:bg-[#ECF7D7] dark:bg-lime-500/20 dark:text-lime-300"
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon
                          className={cn(
                            "size-4 shrink-0 stroke-[2]",
                            isSelected
                              ? "text-[#6FA800] dark:text-lime-400"
                              : "text-neutral-400 dark:text-muted-foreground"
                          )}
                        />
                        <span>{opt.label}</span>
                      </span>
                      {isSelected && (
                        <CheckIcon className="size-4 shrink-0 stroke-[2.5] text-[#6FA800] dark:text-lime-400" />
                      )}
                    </DropdownMenuItem>
                  )
                })}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={t("Ukuran grid produk", "Product grid size")}
              title={t("Ukuran grid produk", "Product grid size")}
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-full border outline-none transition-all active:scale-95",
                productGridSize !== "lg"
                  ? "border-[#A3E60D] bg-[#F2FBE0] text-neutral-950 dark:border-lime-500/60 dark:bg-lime-500/20 dark:text-lime-300"
                  : "border-neutral-200/70 bg-[#F5F6F5] text-neutral-800 hover:bg-neutral-200/70 dark:border-border dark:bg-muted dark:text-foreground"
              )}
            >
              <LayoutGridIcon className="size-4 stroke-[2]" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              sideOffset={8}
              className="w-44 rounded-2xl border border-neutral-100 p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.14)] dark:border-border"
            >
              <DropdownMenuGroup>
                <DropdownMenuLabel className="px-2.5 py-1.5 text-[11px] font-bold tracking-[0.1em] text-neutral-400 uppercase dark:text-muted-foreground">
                  {t("Ukuran Grid", "Grid Size")}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {(
                  [
                    { id: "lg", label: t("Besar", "Large"), icon: Grid2x2Icon },
                    {
                      id: "md",
                      label: t("Sedang", "Medium"),
                      icon: LayoutGridIcon,
                    },
                    { id: "sm", label: t("Kecil", "Small"), icon: Grid3x3Icon },
                  ] as const
                ).map((opt) => {
                  const isSelected = productGridSize === opt.id
                  const Icon = opt.icon
                  return (
                    <DropdownMenuItem
                      key={opt.id}
                      onClick={() => updateProductGridSize(opt.id)}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-[13px] font-medium",
                        isSelected &&
                          "bg-[#F2F9E4] font-bold text-neutral-950 focus:bg-[#ECF7D7] dark:bg-lime-500/20 dark:text-lime-300"
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon
                          className={cn(
                            "size-4 shrink-0 stroke-[2]",
                            isSelected
                              ? "text-[#6FA800] dark:text-lime-400"
                              : "text-neutral-400 dark:text-muted-foreground"
                          )}
                        />
                        <span>{opt.label}</span>
                      </span>
                      {isSelected && (
                        <CheckIcon className="size-4 shrink-0 stroke-[2.5] text-[#6FA800] dark:text-lime-400" />
                      )}
                    </DropdownMenuItem>
                  )
                })}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          {["Semua", ...categories].map((cat) => {
            const isActive = activeCategory === cat
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={cn(
                  "h-10 shrink-0 rounded-full border px-5 text-[13.5px] whitespace-nowrap transition-all active:scale-95",
                  isActive
                    ? "border-[#A3E60D] bg-[#F2FBE0] font-bold text-neutral-950 dark:border-lime-500/60 dark:bg-lime-500/20 dark:text-lime-300"
                    : "border-neutral-200/70 bg-[#F5F6F5] font-semibold text-neutral-700 hover:bg-neutral-200/60 dark:border-border dark:bg-muted dark:text-muted-foreground dark:hover:text-foreground"
                )}
              >
                {cat === "Semua" ? t("Semua", "All") : cat}
              </button>
            )
          })}
        </div>

        {/* Grid Produk (Besar / Sedang / Kecil) */}
        <div
          className={cn(
            "grid",
            productGridSize === "sm"
              ? "grid-cols-4 gap-2 sm:grid-cols-5"
              : productGridSize === "md"
                ? "grid-cols-3 gap-2.5 sm:grid-cols-4"
                : "grid-cols-2 gap-3.5 sm:grid-cols-3"
          )}
        >
          {/* Kartu Produk Kustom (Desktop, disembunyikan saat mencari) */}
          {!searchQuery.trim() && (
            <button
              type="button"
              onClick={() => setCustomItemOpen(true)}
              className={cn(
                "group hidden flex-col overflow-hidden border-[1.5px] border-[#C6EC74] bg-white text-left shadow-[0_2px_12px_rgba(0,0,0,0.025)] transition-all hover:border-[#A3E60D] active:scale-[0.985] lg:flex dark:border-lime-500/40 dark:bg-card",
                productGridSize === "sm"
                  ? "rounded-[14px]"
                  : productGridSize === "md"
                    ? "rounded-[18px]"
                    : "rounded-[22px]"
              )}
            >
              <div className="flex aspect-square w-full items-center justify-center bg-[#F6FDEA] dark:bg-lime-500/10">
                <div
                  className={cn(
                    "flex items-center justify-center rounded-full bg-[#A3E60D] text-neutral-950 shadow-[0_6px_18px_rgba(163,230,13,0.35)] transition-transform group-hover:scale-105",
                    productGridSize === "sm"
                      ? "size-10"
                      : productGridSize === "md"
                        ? "size-12"
                        : "size-16"
                  )}
                >
                  <PlusIcon
                    className={cn(
                      "stroke-[1.9]",
                      productGridSize === "sm"
                        ? "size-5"
                        : productGridSize === "md"
                          ? "size-6"
                          : "size-8"
                    )}
                  />
                </div>
              </div>
              <div
                className={cn(
                  "flex flex-1 flex-col justify-center",
                  productGridSize === "sm"
                    ? "px-2 py-2"
                    : productGridSize === "md"
                      ? "px-2.5 py-2.5"
                      : "px-3.5 py-3"
                )}
              >
                <p
                  className={cn(
                    "truncate font-extrabold leading-tight text-neutral-950 dark:text-foreground",
                    productGridSize === "sm"
                      ? "text-[11px]"
                      : productGridSize === "md"
                        ? "text-[12.5px]"
                        : "text-[14px]"
                  )}
                >
                  {productGridSize === "sm"
                    ? t("Kustom", "Custom")
                    : t("Produk Kustom", "Custom Product")}
                </p>
                {productGridSize !== "sm" && (
                  <p
                    className={cn(
                      "mt-1 truncate font-medium text-neutral-500 dark:text-muted-foreground",
                      productGridSize === "md" ? "text-[10.5px]" : "text-[12px]"
                    )}
                  >
                    {t("Tambah Produk Kustom", "Add Custom Product")}
                  </p>
                )}
              </div>
            </button>
          )}

          {paginatedProducts.length === 0 ? (
            <div className="col-span-full flex flex-col items-center justify-center rounded-[24px] border border-dashed border-neutral-200 bg-neutral-50/70 px-6 py-12 text-center dark:border-border dark:bg-muted/20">
              <div className="flex size-16 items-center justify-center rounded-2xl bg-[#EEF9CE] text-[#6FA800] ring-8 ring-[#F6FDEA] dark:bg-lime-500/20 dark:text-lime-300 dark:ring-lime-500/10">
                <SearchIcon className="size-7 stroke-[2]" />
              </div>
              <h3 className="mt-5 text-[16px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                {t("Produk tidak ditemukan", "No products found")}
              </h3>
              <p className="mt-1.5 max-w-[260px] text-[13px] leading-relaxed text-neutral-500 dark:text-muted-foreground">
                {searchQuery.trim() ? (
                  <>
                    {t("Tidak ada hasil untuk ", "No results for ")}
                    <span className="font-bold text-neutral-900 dark:text-foreground">
                      &ldquo;{searchQuery.trim()}&rdquo;
                    </span>
                    {t(
                      ". Coba kata kunci, SKU, atau barcode lain.",
                      ". Try another keyword, SKU, or barcode."
                    )}
                  </>
                ) : (
                  t(
                    "Belum ada produk di kategori ini. Coba pilih kategori lain.",
                    "No products in this category yet. Try selecting another category."
                  )
                )}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                {(searchQuery.trim() || activeCategory !== "Semua") && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("")
                      setActiveCategory("Semua")
                    }}
                    className="h-10 rounded-full border border-neutral-200 bg-white px-4 text-[13px] font-bold text-neutral-800 transition-colors hover:bg-neutral-50 active:scale-95 dark:border-border dark:bg-card dark:text-foreground"
                  >
                    {t("Reset Pencarian", "Reset Search")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (searchQuery.trim()) {
                      setCustomName(searchQuery.trim())
                    }
                    setCustomItemOpen(true)
                  }}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#A3E60D] px-4 text-[13px] font-extrabold text-neutral-950 shadow-[0_4px_12px_rgba(163,230,13,0.28)] transition-colors hover:bg-[#95D60A] active:scale-95"
                >
                  <PlusIcon className="size-4 stroke-[2.2]" />
                  <span>{t("Produk Kustom", "Custom Product")}</span>
                </button>
              </div>
            </div>
          ) : (
            paginatedProducts.map((product) => {
              const isOut = product.stock <= 0
              const qtyInCart = cartQtyByProduct[product.id] ?? 0
              const hasVariants =
                Boolean(product.variants) &&
                (product.variants?.length ?? 0) > 0

              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => handleProductClick(product)}
                  className={cn(
                    "group flex flex-col overflow-hidden border bg-white text-left shadow-[0_3px_14px_rgba(0,0,0,0.03)] transition-all active:scale-[0.985] dark:bg-card",
                    productGridSize === "sm"
                      ? "rounded-[14px]"
                      : productGridSize === "md"
                        ? "rounded-[18px]"
                        : "rounded-[22px]",
                    qtyInCart > 0
                      ? "border-[#CBEF78] dark:border-lime-500/50"
                      : "border-neutral-100 hover:border-[#CBEF78] dark:border-border"
                  )}
                >
                  <div className="relative aspect-square w-full overflow-hidden bg-neutral-100 dark:bg-muted">
                    {product.image ? (
                      <CachedImage
                        src={product.image}
                        alt={product.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-neutral-400">
                        <PackageIcon
                          className={cn(
                            productGridSize === "sm"
                              ? "size-6"
                              : productGridSize === "md"
                                ? "size-8"
                                : "size-10"
                          )}
                        />
                      </div>
                    )}
                    <span
                      className={cn(
                        "absolute flex items-center rounded-full font-bold tabular-nums shadow-[0_2px_8px_rgba(0,0,0,0.2)] md:backdrop-blur-xs",
                        productGridSize === "sm"
                          ? "top-1.5 left-1.5 px-1.5 py-0.5 text-[9px]"
                          : productGridSize === "md"
                            ? "top-2 left-2 px-2 py-0.5 text-[10px]"
                            : "top-2.5 left-2.5 px-2.5 py-1 text-[11px]",
                        isOut
                          ? "bg-red-600/95 text-white md:bg-red-600/85"
                          : "bg-black/75 text-white md:bg-black/60"
                      )}
                    >
                      {product.stock} pcs
                    </span>
                    {qtyInCart > 0 && (
                      <span
                        className={cn(
                          "absolute flex items-center justify-center rounded-full bg-[#A3E60D] font-extrabold text-neutral-950 shadow-[0_3px_10px_rgba(0,0,0,0.16)] tabular-nums",
                          productGridSize === "sm"
                            ? "top-1.5 right-1.5 size-6 text-[11px]"
                            : productGridSize === "md"
                              ? "top-2 right-2 size-7 text-[12px]"
                              : "top-2.5 right-2.5 size-8 text-[13px]"
                        )}
                      >
                        {qtyInCart}
                      </span>
                    )}
                  </div>
                  <div
                    className={cn(
                      "flex flex-1 flex-col justify-between",
                      productGridSize === "sm"
                        ? "px-2 py-2"
                        : productGridSize === "md"
                          ? "px-2.5 py-2.5"
                          : "px-3.5 py-3"
                    )}
                  >
                    <p
                      className={cn(
                        "line-clamp-1 font-bold leading-snug text-neutral-950 dark:text-foreground",
                        productGridSize === "sm"
                          ? "text-[11px]"
                          : productGridSize === "md"
                            ? "text-[12.5px]"
                            : "text-[14px]"
                      )}
                    >
                      {product.name}
                    </p>
                    <div
                      className={cn(
                        "flex items-center justify-between gap-1",
                        productGridSize === "sm" ? "mt-1" : "mt-1.5"
                      )}
                    >
                      <span
                        className={cn(
                          "truncate font-extrabold tracking-tight text-[#96D600] tabular-nums",
                          productGridSize === "sm"
                            ? "text-[10.5px]"
                            : productGridSize === "md"
                              ? "text-[12.5px]"
                              : "text-[14.5px]"
                        )}
                      >
                        {hasVariants
                          ? `${formatRupiah(product.price)}`
                          : formatRupiah(product.price)}
                      </span>
                    </div>
                  </div>
                </button>
              )
            })
          )}
        </div>

        {filteredProducts.length > pageSize && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <span>
                {startItem}–{endItem} {t("dari", "of")} {filteredProducts.length}{" "}
                {t("produk", "products")}
              </span>
              <Select
                value={String(pageSize)}
                onValueChange={(val) => {
                  if (val) setPageSize(Number(val))
                }}
              >
                <SelectTrigger className="h-7 w-20 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="6">6 / {t("hal", "pg")}</SelectItem>
                  <SelectItem value="9">9 / {t("hal", "pg")}</SelectItem>
                  <SelectItem value="12">12 / {t("hal", "pg")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-7 rounded-full"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                aria-label={t("Halaman sebelumnya", "Previous page")}
              >
                <ChevronLeftIcon className="size-3.5" />
              </Button>
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                (page) => (
                  <Button
                    key={page}
                    type="button"
                    variant={page === safePage ? "default" : "outline"}
                    size="icon"
                    className="size-7 rounded-full text-xs tabular-nums"
                    onClick={() => setCurrentPage(page)}
                  >
                    {page}
                  </Button>
                )
              )}
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-7 rounded-full"
                disabled={safePage >= totalPages}
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                aria-label={t("Halaman berikutnya", "Next page")}
              >
                <ChevronRightIcon className="size-3.5" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Panel Kanan: Keranjang & Hitung Transaksi (Desktop) */}
      <div className="hidden flex-col gap-4 lg:sticky lg:top-4 lg:col-span-5 lg:flex lg:self-start">
        <Card className="flex flex-col rounded-[24px] border-neutral-100 shadow-[0_4px_20px_rgba(0,0,0,0.03)] dark:border-border">
          <CardHeader className="border-b border-neutral-100 pb-3.5 dark:border-border">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 items-center justify-center rounded-xl bg-[#EEF9CE] text-[#6FA800] dark:bg-lime-500/20 dark:text-lime-300">
                  <ShoppingCartIcon className="size-4.5 stroke-[2.1]" />
                </div>
                <CardTitle className="text-[16px] font-extrabold tracking-tight">
                  {t("Keranjang Transaksi", "Transaction Cart")}
                </CardTitle>
              </div>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={clearCart}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-red-200 bg-white px-3.5 text-[12.5px] font-bold text-red-500 transition-colors hover:bg-red-50 active:scale-95 dark:border-red-500/30 dark:bg-card dark:text-red-400 dark:hover:bg-red-500/10"
                >
                  <Trash2Icon className="size-3.5 stroke-[2]" />
                  <span>{t("Kosongkan", "Clear")}</span>
                </button>
              )}
            </div>
          </CardHeader>

          <CardContent className="space-y-3 pt-3">
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-[20px] border border-dashed border-neutral-200 bg-neutral-50/60 py-12 text-center dark:border-border dark:bg-muted/20">
                <div className="flex size-14 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-400 dark:bg-muted dark:text-muted-foreground/70">
                  <ShoppingCartIcon className="size-6 stroke-[1.8]" />
                </div>
                <p className="mt-3 text-[14px] font-bold text-neutral-900 dark:text-foreground">
                  {t("Keranjang masih kosong", "Your cart is empty")}
                </p>
                <p className="mt-0.5 text-[12px] text-neutral-500 dark:text-muted-foreground">
                  {t(
                    "Pilih produk di sebelah kiri atau pindai barcode",
                    "Select a product on the left or scan a barcode"
                  )}
                </p>
              </div>
            ) : (
              <div
                className={
                  expandCartItems
                    ? "space-y-2.5"
                    : "max-h-[340px] space-y-2.5 overflow-y-auto pr-1"
                }
              >
                {cart.map((item) => (
                  <div
                    key={item.key}
                    className="space-y-2.5 rounded-[18px] border border-neutral-100 bg-neutral-50/60 p-3 dark:border-border dark:bg-muted/25"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <div className="size-11 shrink-0 overflow-hidden rounded-xl border border-neutral-100 bg-white dark:border-border dark:bg-muted">
                          {item.image ? (
                            <CachedImage
                              src={item.image}
                              alt={item.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                              <PackageIcon className="size-4.5" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-[13.5px] font-bold leading-tight text-neutral-950 dark:text-foreground">
                            {item.name}
                            {item.variantName && (
                              <span className="ml-1.5 text-xs font-medium text-muted-foreground">
                                ({item.variantName})
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11.5px] text-neutral-500 tabular-nums dark:text-muted-foreground">
                            {formatRupiah(item.unitPrice)} / unit • {item.sku}
                            {item.qty > item.maxStock && (
                              <Badge
                                variant="destructive"
                                className="ml-2 px-1.5 py-0 text-[10px]"
                              >
                                Overstock ({item.maxStock - item.qty})
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={t("Hapus item", "Remove item")}
                        onClick={() => updateCartQty(item.key, -item.qty)}
                        className="flex size-8 shrink-0 items-center justify-center rounded-xl text-neutral-400 transition-colors hover:bg-red-50 hover:text-red-500 active:scale-95 dark:hover:bg-red-500/10"
                      >
                        <Trash2Icon className="size-4 stroke-[2]" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200/60 pt-2 dark:border-border">
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-8 rounded-full bg-white dark:bg-card"
                          onClick={() => updateCartQty(item.key, -1)}
                        >
                          <MinusIcon className="size-3.5" />
                        </Button>
                        <span className="w-7 text-center text-sm font-bold tabular-nums">
                          {item.qty}
                        </span>
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-8 rounded-full bg-white dark:bg-card"
                          onClick={() => updateCartQty(item.key, 1)}
                        >
                          <PlusIcon className="size-3.5" />
                        </Button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-medium text-muted-foreground">
                          {t("Diskon:", "Discount:")}
                        </span>
                        <Select
                          value={item.discountType}
                          onValueChange={(val) => {
                            if (val === "nominal" || val === "percent") {
                              updateItemDiscount(
                                item.key,
                                val,
                                item.discountValue
                              )
                            }
                          }}
                        >
                          <SelectTrigger className="h-8 w-16 rounded-xl bg-white text-xs font-bold dark:bg-card">
                            <SelectValue>
                              {item.discountType === "percent" ? "%" : "Rp"}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="nominal">Rp</SelectItem>
                            <SelectItem value="percent">%</SelectItem>
                          </SelectContent>
                        </Select>
                        <Input
                          type="text"
                          inputMode="numeric"
                          value={
                            item.discountType === "nominal"
                              ? formatThousandsInput(item.discountValue)
                              : item.discountValue || ""
                          }
                          onChange={(e) =>
                            updateItemDiscount(
                              item.key,
                              item.discountType,
                              item.discountType === "nominal"
                                ? parseThousandsInput(e.target.value)
                                : Math.max(0, Number(e.target.value.replace(/[^\d.]/g, "")) || 0)
                            )
                          }
                          placeholder="0"
                          className="h-8 w-20 rounded-xl bg-white text-right text-xs font-semibold tabular-nums dark:bg-card"
                        />
                      </div>

                      <div className="text-[13.5px] font-extrabold text-[#6FA800] tabular-nums dark:text-lime-400">
                        {formatRupiah(calcItemNetTotal(item))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="relative flex items-center justify-center py-1.5">
              <Separator />
              {cart.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="absolute size-7 rounded-full bg-card shadow-xs"
                  title={
                    expandCartItems
                      ? t("Ringkas daftar item", "Collapse item list")
                      : t("Tampilkan semua item", "Show all items")
                  }
                  aria-label={
                    expandCartItems
                      ? t("Ringkas daftar item", "Collapse item list")
                      : t("Tampilkan semua item", "Show all items")
                  }
                  onClick={() => setExpandCartItems((prev) => !prev)}
                >
                  {expandCartItems ? (
                    <ChevronsDownUpIcon className="size-3.5" />
                  ) : (
                    <ChevronsUpDownIcon className="size-3.5" />
                  )}
                </Button>
              )}
            </div>

            {/* Diskon Global & Pajak */}
            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-muted-foreground">
                  {t("Diskon Transaksi", "Transaction Discount")}
                </span>
                <div className="flex items-center gap-1.5">
                  <Select
                    value={globalDiscountType}
                    onValueChange={(val) => {
                      if (val === "nominal" || val === "percent") {
                        setGlobalDiscountType(val)
                      }
                    }}
                  >
                    <SelectTrigger className="h-9 w-16 rounded-xl text-xs font-bold">
                      <SelectValue>
                        {globalDiscountType === "percent" ? "%" : "Rp"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="nominal">Rp</SelectItem>
                      <SelectItem value="percent">%</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input
                    type="text"
                    inputMode="numeric"
                    value={
                      globalDiscountType === "nominal"
                        ? formatThousandsInput(globalDiscountValue)
                        : globalDiscountValue || ""
                    }
                    onChange={(e) =>
                      setGlobalDiscountValue(
                        globalDiscountType === "nominal"
                          ? parseThousandsInput(e.target.value)
                          : Math.max(
                              0,
                              Number(e.target.value.replace(/[^\d.]/g, "")) || 0
                            )
                      )
                    }
                    placeholder="0"
                    className="h-9 w-24 rounded-xl text-right font-semibold tabular-nums"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between">
                <label className="flex cursor-pointer items-center gap-2 font-medium text-muted-foreground">
                  <Checkbox
                    checked={taxEnabled}
                    onCheckedChange={(checked) =>
                      updateTaxEnabled(Boolean(checked))
                    }
                  />
                  <span>
                    {t("Pajak", "Tax")}{" "}
                    {taxMode === "inclusive"
                      ? `(${t("Inklusif", "Inclusive")} `
                      : "("}
                    {taxRate}%)
                  </span>
                </label>
                <span className="font-semibold tabular-nums">
                  {formatRupiah(taxAmount)}
                </span>
              </div>

              <Separator />

              <div className="flex items-center justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span className="font-semibold tabular-nums">
                  {formatRupiah(subtotal)}
                </span>
              </div>
              {globalDiscountAmount > 0 && (
                <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400">
                  <span>{t("Diskon Global", "Global Discount")}</span>
                  <span className="font-bold tabular-nums">
                    -{formatRupiah(globalDiscountAmount)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between pt-0.5 text-[18px] font-extrabold tracking-tight">
                <span>
                  Grand Total ({cart.reduce((sum, i) => sum + i.qty, 0)}{" "}
                  {t("Item", "Items")})
                </span>
                <span className="tabular-nums">{formatRupiah(grandTotal)}</span>
              </div>
            </div>
          </CardContent>

          <CardFooter className="grid grid-cols-[auto_1fr] gap-2.5 border-t border-neutral-100 pt-4 dark:border-border">
            <button
              type="button"
              onClick={() => setHoldSheetOpen(true)}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-[14px] border border-neutral-200 bg-white px-4 text-[14px] font-bold text-neutral-900 transition-colors hover:bg-neutral-50 active:scale-[0.98] dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-accent"
            >
              <PauseCircleIcon className="size-4.5 stroke-[2]" />
              <span>Hold ({holdBills.length})</span>
            </button>
            <button
              type="button"
              disabled={cart.length === 0}
              onClick={openCheckout}
              className={cn(
                "inline-flex h-12 items-center justify-center gap-2 rounded-[14px] text-[15px] font-extrabold tracking-tight transition-all",
                cart.length > 0
                  ? "bg-[#A3E60D] text-neutral-950 shadow-[0_6px_18px_rgba(163,230,13,0.3)] hover:bg-[#95D60A] active:scale-[0.985]"
                  : "cursor-not-allowed bg-neutral-200 text-neutral-400 dark:bg-muted dark:text-muted-foreground"
              )}
            >
              <BanknoteIcon className="size-5 stroke-[2.1]" />
              <span>{t("Bayar", "Pay")}</span>
            </button>
          </CardFooter>
        </Card>
      </div>

      {/* Drawer Pilih Varian (Bottom) */}
      <Drawer
        showSwipeHandle
        open={Boolean(variantProduct)}
        onOpenChange={(open) => {
          if (!open) setVariantProduct(null)
        }}
      >
        <DrawerContent className="sm:mx-auto sm:max-w-lg sm:border-x">
          <DrawerHeader className="relative pr-10 text-left">
            <DrawerTitle>
              {t("Pilih Varian", "Select Variant")} — {variantProduct?.name}
            </DrawerTitle>
            <DrawerDescription>
              {t(
                "Pilih varian produk untuk ditambahkan ke keranjang.",
                "Choose a product variant to add to the cart."
              )}
            </DrawerDescription>
            <DrawerClose
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="absolute top-3 right-3"
                />
              }
            >
              <XIcon />
              <span className="sr-only">{t("Tutup", "Close")}</span>
            </DrawerClose>
          </DrawerHeader>
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4">
            {variantProduct?.variants?.map((variant) => (
              <button
                key={variant.id}
                type="button"
                onClick={() => {
                  addToCart(variantProduct, variant)
                  setVariantProduct(null)
                }}
                className="flex w-full items-center justify-between rounded-lg border p-3 text-left transition-colors hover:border-primary hover:bg-accent/40"
              >
                <div>
                  <div className="font-medium">{variant.name}</div>
                  <div className="font-mono text-xs text-muted-foreground">
                    {variant.sku} • {t("Stok", "Stock")} {variant.stock}
                  </div>
                </div>
                <div className="font-semibold tabular-nums">
                  {formatRupiah(variant.price)}
                </div>
              </button>
            ))}
          </div>
        </DrawerContent>
      </Drawer>

      {/* Drawer Hold Bill (Bottom) */}
      <Drawer
        showSwipeHandle
        open={holdSheetOpen}
        onOpenChange={setHoldSheetOpen}
      >
        <DrawerContent className="rounded-t-[28px] sm:mx-auto sm:max-w-lg sm:border-x">
          <DrawerHeader className="relative px-5 pt-3 pb-2 text-left">
            <DrawerTitle className="flex items-center gap-2 text-[18px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
              <PauseCircleIcon className="size-5 text-[#78B700]" />
              <span>Hold Bill</span>
            </DrawerTitle>
            <DrawerDescription className="text-[13px] text-neutral-500 dark:text-muted-foreground">
              {t(
                "Simpan keranjang aktif atau panggil kembali tagihan sementara.",
                "Save the active cart or recall a held bill."
              )}
            </DrawerDescription>
            <DrawerClose
              aria-label={t("Tutup", "Close")}
              className="absolute top-3 right-4 flex size-9 items-center justify-center rounded-full bg-neutral-100 text-neutral-700 transition-colors hover:bg-neutral-200 active:scale-95 dark:bg-muted dark:text-foreground"
            >
              <XIcon className="size-4.5 stroke-[2.2]" />
            </DrawerClose>
          </DrawerHeader>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            {cart.length > 0 && (
              <div className="space-y-3 rounded-[20px] border border-[#D7F09A] bg-[#F6FDEA] p-4 dark:border-lime-500/30 dark:bg-lime-500/10">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <Label
                      htmlFor="hold-label"
                      className="text-[13.5px] font-extrabold text-neutral-950 dark:text-foreground"
                    >
                      {t("Simpan Keranjang Saat Ini", "Save Current Cart")}
                    </Label>
                    <p className="text-[11.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                      {cart.reduce((sum, i) => sum + i.qty, 0)}{" "}
                      {t("item", "items")} • {formatRupiah(grandTotal)}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Input
                    id="hold-label"
                    value={holdLabel}
                    onChange={(e) => setHoldLabel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSaveHoldBill()
                    }}
                    placeholder={t(
                      "Contoh: Meja 4 / Nama Pelanggan",
                      "e.g. Table 4 / Customer Name"
                    )}
                    className="h-11 flex-1 rounded-[14px] border-neutral-200 bg-white text-[13.5px] focus-visible:border-[#A3E60D] focus-visible:ring-[#A3E60D]/30 dark:border-border dark:bg-card"
                  />
                  <button
                    type="button"
                    onClick={handleSaveHoldBill}
                    className="h-11 shrink-0 rounded-[14px] bg-[#A3E60D] px-5 text-[13.5px] font-extrabold text-neutral-950 shadow-[0_4px_12px_rgba(163,230,13,0.28)] transition-colors hover:bg-[#95D60A] active:scale-95"
                  >
                    {t("Simpan", "Save")}
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[12px] font-bold tracking-[0.12em] text-neutral-400 uppercase dark:text-muted-foreground">
                  {t("Daftar Hold Bill", "Held Bills List")}
                </span>
                <span className="rounded-full bg-[#EEF9CE] px-2 py-0.5 text-[11px] font-bold text-[#3F6212] dark:bg-lime-500/20 dark:text-lime-300">
                  {holdBills.length}
                </span>
              </div>

              {holdBills.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 rounded-[20px] border border-dashed border-neutral-200 py-10 text-center dark:border-border">
                  <PauseCircleIcon className="size-9 stroke-[1.6] text-neutral-300 dark:text-muted-foreground/50" />
                  <p className="text-[13.5px] font-semibold text-neutral-500 dark:text-muted-foreground">
                    {t("Belum ada tagihan sementara", "No held bills yet")}
                  </p>
                  <p className="max-w-[240px] text-[11.5px] text-neutral-400 dark:text-muted-foreground/80">
                    {t(
                      "Tambahkan item ke keranjang lalu simpan agar dapat dipanggil kembali kapan saja.",
                      "Add items to the cart and save to recall them anytime."
                    )}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {holdBills.map((bill) => {
                    const billTotal = bill.items.reduce(
                      (sum, item) => sum + calcItemNetTotal(item),
                      0
                    )
                    const totalQty = bill.items.reduce(
                      (sum, item) => sum + item.qty,
                      0
                    )
                    const previewNames = bill.items
                      .slice(0, 2)
                      .map((i) => `${i.name}${i.qty > 1 ? ` x${i.qty}` : ""}`)
                      .join(", ")
                    return (
                      <div
                        key={bill.id}
                        className="flex items-center justify-between gap-3 rounded-[18px] border border-neutral-100 bg-neutral-50/70 p-3.5 transition-colors dark:border-border dark:bg-muted/30"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-[14px] font-extrabold text-neutral-950 dark:text-foreground">
                              {bill.label}
                            </p>
                            <span className="shrink-0 rounded-full bg-neutral-200/80 px-2 py-0.5 text-[10.5px] font-bold text-neutral-600 dark:bg-muted dark:text-muted-foreground">
                              {bill.createdAt}
                            </span>
                          </div>
                          {previewNames && (
                            <p className="mt-0.5 truncate text-[12px] text-neutral-500 dark:text-muted-foreground">
                              {previewNames}
                              {bill.items.length > 2
                                ? ` +${bill.items.length - 2} ${t("lainnya", "more")}`
                                : ""}
                            </p>
                          )}
                          <p className="mt-1 text-[13px] font-extrabold text-[#6FA800] tabular-nums dark:text-lime-400">
                            {formatRupiah(billTotal)}
                            <span className="ml-1.5 text-[11.5px] font-semibold text-neutral-500 dark:text-muted-foreground">
                              ({totalQty} {t("item", "items")})
                            </span>
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleResumeHoldBill(bill)}
                            className="h-9 rounded-[11px] bg-[#A3E60D] px-3.5 text-[12.5px] font-extrabold text-neutral-950 transition-colors hover:bg-[#95D60A] active:scale-95"
                          >
                            {t("Panggil", "Recall")}
                          </button>
                          <button
                            type="button"
                            aria-label={t("Hapus hold bill", "Delete hold bill")}
                            onClick={() =>
                              setHoldBills((prev) =>
                                prev.filter((b) => b.id !== bill.id)
                              )
                            }
                            className="flex size-9 shrink-0 items-center justify-center rounded-[11px] border border-red-200 bg-white text-red-500 transition-colors hover:bg-red-50 active:scale-95 dark:border-red-500/30 dark:bg-card dark:hover:bg-red-500/10"
                          >
                            <Trash2Icon className="size-4 stroke-[2]" />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </DrawerContent>
      </Drawer>

      {/* Drawer Pembayaran Transaksi (Bottom) */}
      <Drawer
        disablePointerDismissal={isMobileViewport}
        open={checkoutOpen}
        onOpenChange={(open, eventDetails) => {
          if (
            isMobileViewport &&
            !open &&
            !isExplicitDrawerClose(eventDetails?.reason)
          ) {
            eventDetails?.cancel()
            return
          }
          setCheckoutOpen(open)
        }}
      >
        <DrawerContent className="rounded-t-[28px] sm:mx-auto sm:max-w-lg sm:border-x">
          <DrawerHeader className="relative px-5 pt-3 pb-2 text-left">
            <DrawerTitle className="text-[18px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
              {t("Pembayaran Transaksi", "Transaction Payment")}
            </DrawerTitle>
            <DrawerDescription className="text-[13px] text-neutral-500 dark:text-muted-foreground">
              {t(
                "Pilih metode pembayaran untuk menyelesaikan pesanan",
                "Select a payment method to complete the order"
              )}
            </DrawerDescription>
            <DrawerClose
              aria-label={t("Tutup", "Close")}
              className="absolute top-3 right-4 flex size-9 items-center justify-center rounded-full bg-neutral-100 text-neutral-700 transition-colors hover:bg-neutral-200 active:scale-95 dark:bg-muted dark:text-foreground"
            >
              <XIcon className="size-4.5 stroke-[2.2]" />
            </DrawerClose>
          </DrawerHeader>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pt-2 pb-4">
            {/* Ringkasan Total Tagihan */}
            <div className="flex items-center justify-between rounded-[20px] bg-[#131C26] px-4 py-3.5 text-white ring-1 ring-[#9DE100]/30">
              <div>
                <p className="text-[11.5px] font-medium text-neutral-300/80">
                  {t("Total Tagihan", "Total Bill")}
                </p>
                <p className="mt-0.5 text-[24px] font-extrabold leading-tight tracking-tight text-[#9DE100] tabular-nums">
                  {formatRupiah(grandTotal)}
                </p>
              </div>
              <span className="rounded-full bg-white/10 px-3 py-1 text-[12px] font-bold text-white/90">
                {cart.reduce((s, i) => s + i.qty, 0)} {t("Item", "Items")}
              </span>
            </div>

            {/* Segmented Payment Method Tabs: Tunai / QRIS / Transfer */}
            <Tabs
              value={paymentMode}
              onValueChange={(v) =>
                setPaymentMode(v as "tunai" | "qris" | "transfer")
              }
            >
              <TabsList className="grid h-12 w-full grid-cols-3 gap-1 rounded-[16px] bg-[#EEF1F4] p-1 dark:bg-muted">
                <TabsTrigger
                  value="tunai"
                  className="h-full gap-1.5 rounded-[12px] text-[13px] font-bold data-active:bg-white data-active:text-neutral-950 data-active:shadow-xs dark:data-active:bg-card dark:data-active:text-foreground"
                >
                  <BanknoteIcon className="size-4 stroke-[2]" />
                  <span>{t("Tunai", "Cash")}</span>
                </TabsTrigger>
                <TabsTrigger
                  value="qris"
                  className="h-full gap-1.5 rounded-[12px] text-[13px] font-bold data-active:bg-white data-active:text-neutral-950 data-active:shadow-xs dark:data-active:bg-card dark:data-active:text-foreground"
                >
                  <QrCodeIcon className="size-4 stroke-[2]" />
                  <span>QRIS</span>
                </TabsTrigger>
                <TabsTrigger
                  value="transfer"
                  className="h-full gap-1.5 rounded-[12px] text-[13px] font-bold data-active:bg-white data-active:text-neutral-950 data-active:shadow-xs dark:data-active:bg-card dark:data-active:text-foreground"
                >
                  <CreditCardIcon className="size-4 stroke-[2]" />
                  <span>{t("Transfer", "Transfer")}</span>
                </TabsTrigger>
              </TabsList>

              {/* TUNAI */}
              <TabsContent value="tunai" className="space-y-3.5 pt-4">
                <div className="space-y-2">
                  <Label
                    htmlFor="cash-input"
                    className="text-[12.5px] font-bold text-neutral-700 dark:text-foreground"
                  >
                    {t("Uang Diterima", "Cash Received")}
                  </Label>
                  <div className="relative">
                    <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[15px] font-extrabold text-neutral-400">
                      Rp
                    </span>
                    <Input
                      id="cash-input"
                      type="text"
                      inputMode="numeric"
                      value={formatThousandsInput(cashReceived)}
                      onChange={(e) =>
                        setCashReceived(parseThousandsInput(e.target.value))
                      }
                      placeholder="0"
                      className="h-14 rounded-[16px] border-neutral-200 bg-neutral-50/70 pl-12 pr-4 text-[22px] font-extrabold tracking-tight tabular-nums focus-visible:border-[#9DE100] focus-visible:ring-[#9DE100]/30 dark:border-border dark:bg-muted/40"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {getCashPresets(grandTotal).map((preset, idx) => {
                    const isSelected = cashReceived === preset
                    return (
                      <button
                        key={`${preset}-${idx}`}
                        type="button"
                        onClick={() => setCashReceived(preset)}
                        className={cn(
                          "h-11 rounded-[14px] border text-[13.5px] font-bold tabular-nums transition-all active:scale-[0.98]",
                          isSelected
                            ? "border-[#A3E60D] bg-[#EEF9CE] text-neutral-950 dark:border-lime-500/60 dark:bg-lime-500/20 dark:text-lime-200"
                            : "border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-accent"
                        )}
                      >
                        {idx === 0 ? t("Uang Pas", "Exact Amount") : formatRupiah(preset)}
                      </button>
                    )
                  })}
                </div>

                <div
                  className={cn(
                    "flex items-center justify-between rounded-[16px] border px-4 py-3.5",
                    cashReceived >= grandTotal
                      ? "border-[#D7F09A] bg-[#F6FDEA] dark:border-lime-500/30 dark:bg-lime-500/10"
                      : "border-red-200 bg-red-50/70 dark:border-red-500/30 dark:bg-red-500/10"
                  )}
                >
                  <span
                    className={cn(
                      "text-[13.5px] font-bold",
                      cashReceived >= grandTotal
                        ? "text-[#4D7C0F] dark:text-lime-300"
                        : "text-red-600 dark:text-red-400"
                    )}
                  >
                    {cashReceived >= grandTotal
                      ? t("Kembalian", "Change")
                      : t("Kurang Bayar", "Amount Due")}
                  </span>
                  <span
                    className={cn(
                      "text-[20px] font-extrabold tracking-tight tabular-nums",
                      cashReceived >= grandTotal
                        ? "text-neutral-950 dark:text-foreground"
                        : "text-red-600 dark:text-red-400"
                    )}
                  >
                    {formatRupiah(Math.abs(cashReceived - grandTotal))}
                  </span>
                </div>
              </TabsContent>

              {/* QRIS */}
              <TabsContent value="qris" className="space-y-3 pt-4">
                <div className="flex flex-col items-center gap-3 rounded-[20px] border border-neutral-100 bg-neutral-50/80 p-4 text-center dark:border-border dark:bg-muted/30">
                  {storeSettings.qrisImage ? (
                    <>
                      <div className="overflow-hidden rounded-[18px] border border-neutral-200 bg-white p-3 shadow-xs">
                        <CachedImage
                          src={storeSettings.qrisImage}
                          alt={t("Kode QRIS Pembayaran", "QRIS Payment Code")}
                          className="max-h-60 w-auto object-contain"
                        />
                      </div>
                      <p className="text-[12.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                        {t(
                          "Minta pelanggan scan QRIS sebesar ",
                          "Ask the customer to scan QRIS for "
                        )}
                        <span className="font-bold text-neutral-950 dark:text-foreground">
                          {formatRupiah(grandTotal)}
                        </span>
                      </p>
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-2 py-6">
                      <div className="flex size-14 items-center justify-center rounded-2xl bg-white text-neutral-400 shadow-2xs ring-1 ring-neutral-100 dark:bg-muted dark:text-muted-foreground dark:ring-border">
                        <QrCodeIcon className="size-7 stroke-[1.8]" />
                      </div>
                      <p className="text-[14px] font-bold text-neutral-900 dark:text-foreground">
                        {t("Gambar QRIS Belum Diatur", "QRIS Image Not Set")}
                      </p>
                      <p className="max-w-[260px] text-[12px] leading-relaxed text-neutral-500 dark:text-muted-foreground">
                        {t(
                          "Unggah gambar QR Code QRIS di menu ",
                          "Upload your QRIS QR code image in "
                        )}
                        <span className="font-semibold text-neutral-800 dark:text-foreground">
                          {t("Pengaturan Toko", "Store Settings")}
                        </span>
                        {t(
                          " agar tampil otomatis di sini.",
                          " so it appears here automatically."
                        )}
                      </p>
                    </div>
                  )}
                </div>
              </TabsContent>

              {/* TRANSFER */}
              <TabsContent value="transfer" className="pt-4" />
            </Tabs>

            {/* Bukti Transfer / Pembayaran (Opsional — untuk QRIS & Transfer) */}
            {(paymentMode === "qris" || paymentMode === "transfer") && (
              <>
                <input
                  ref={transferProofInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleTransferProofChange}
                  className="hidden"
                />
                <div className="space-y-3 rounded-[20px] border border-neutral-100 bg-neutral-50/80 p-4 dark:border-border dark:bg-muted/30">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[13.5px] font-bold text-neutral-950 dark:text-foreground">
                        {t("Foto Bukti Transfer", "Transfer Proof Photo")}
                      </p>
                      <p className="text-[11.5px] text-neutral-500 dark:text-muted-foreground">
                        {t(
                          "Opsional — tidak wajib untuk menyelesaikan transaksi",
                          "Optional — not required to complete the transaction"
                        )}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-neutral-200/80 px-2.5 py-0.5 text-[10.5px] font-bold text-neutral-600 dark:bg-muted dark:text-muted-foreground">
                      {t("Opsional", "Optional")}
                    </span>
                  </div>

                  {transferProofUrl ? (
                    <div className="space-y-2.5">
                      <div className="overflow-hidden rounded-[16px] border border-neutral-200 bg-white dark:border-border">
                        <img
                          src={transferProofUrl}
                          alt={t("Bukti Transfer", "Transfer Proof")}
                          className="max-h-52 w-full object-contain"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setTransferCameraOpen(true)}
                          className="flex h-10 flex-1 items-center justify-center gap-2 rounded-[12px] border border-neutral-200 bg-white text-[13px] font-bold text-neutral-800 transition-colors hover:bg-neutral-50 active:scale-[0.98] dark:border-border dark:bg-card dark:text-foreground"
                        >
                          <CameraIcon className="size-4 stroke-[2]" />
                          <span>{t("Foto Ulang", "Retake")}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => transferProofInputRef.current?.click()}
                          className="flex h-10 flex-1 items-center justify-center gap-2 rounded-[12px] border border-neutral-200 bg-white text-[13px] font-bold text-neutral-800 transition-colors hover:bg-neutral-50 active:scale-[0.98] dark:border-border dark:bg-card dark:text-foreground"
                        >
                          <ImageIcon className="size-4 stroke-[2]" />
                          <span>{t("Galeri", "Gallery")}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setTransferProofUrl(null)}
                          aria-label={t(
                            "Hapus foto bukti transfer",
                            "Remove transfer proof photo"
                          )}
                          className="flex size-10 shrink-0 items-center justify-center rounded-[12px] border border-red-200 bg-white text-red-500 transition-colors hover:bg-red-50 active:scale-95 dark:border-red-500/30 dark:bg-card dark:hover:bg-red-500/10"
                        >
                          <Trash2Icon className="size-4 stroke-[2]" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setTransferCameraOpen(true)}
                        className="flex h-12 items-center justify-center gap-2 rounded-[14px] border border-dashed border-[#A3E60D] bg-[#F6FDEA] text-[13.5px] font-bold text-neutral-900 transition-colors hover:bg-[#EEF9CE] active:scale-[0.98] dark:border-lime-500/50 dark:bg-lime-500/10 dark:text-foreground"
                      >
                        <CameraIcon className="size-4.5 stroke-[2] text-[#6FA800] dark:text-lime-400" />
                        <span>{t("Ambil Foto", "Take Photo")}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => transferProofInputRef.current?.click()}
                        className="flex h-12 items-center justify-center gap-2 rounded-[14px] border border-dashed border-neutral-300 bg-white text-[13.5px] font-bold text-neutral-800 transition-colors hover:bg-neutral-50 active:scale-[0.98] dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-accent"
                      >
                        <ImageIcon className="size-4.5 stroke-[2] text-neutral-500 dark:text-muted-foreground" />
                        <span>{t("Pilih Galeri", "Choose Gallery")}</span>
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          <DrawerFooter className="border-t border-neutral-100 bg-white px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] dark:border-border dark:bg-card">
            {(() => {
              const txLimitReached =
                !hasUnlimitedTransactions &&
                monthlyTxCount >= DEFAULT_FREE_LIMITS.maxTransactionsPerMonth
              return (
                <button
                  type="button"
                  disabled={!isPaymentValid && !txLimitReached}
                  onClick={completeTransaction}
                  className={cn(
                    "flex h-14 w-full items-center justify-center gap-2 rounded-[16px] text-[15.5px] font-extrabold tracking-tight transition-all",
                    txLimitReached
                      ? "bg-[#131C26] text-[#A3E60D] ring-1 ring-[#A3E60D]/50 hover:bg-[#1C2836] active:scale-[0.985]"
                      : isPaymentValid
                        ? "bg-[#A3E60D] text-neutral-950 shadow-[0_8px_22px_rgba(163,230,13,0.34)] hover:bg-[#95D60A] active:scale-[0.985]"
                        : "cursor-not-allowed bg-neutral-200 text-neutral-400 dark:bg-muted dark:text-muted-foreground"
                  )}
                >
                  {txLimitReached ? (
                    <>
                      <LockIcon className="size-4.5 stroke-[2.2]" />
                      <span>
                        {t("Batas Transaksi Tercapai", "Transaction Limit Reached")}
                      </span>
                      <ProBadge />
                    </>
                  ) : (
                    <>
                      <CheckCircle2Icon className="size-5 stroke-[2.3]" />
                      <span>
                        {t("Selesaikan Transaksi", "Complete Transaction")} (
                        {formatRupiah(grandTotal)})
                      </span>
                    </>
                  )}
                </button>
              )
            })()}
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {/* Dialog Transaksi Berhasil */}
      <Drawer
        disablePointerDismissal={isMobileViewport}
        open={completedTx !== null}
        onOpenChange={(open, eventDetails) => {
          if (
            isMobileViewport &&
            !open &&
            !isExplicitDrawerClose(eventDetails?.reason)
          ) {
            eventDetails?.cancel()
            return
          }
          if (!open) setCompletedTx(null)
        }}
      >
        <DrawerContent className="rounded-t-[28px] sm:mx-auto sm:max-w-md sm:border-x">
          {completedTx && (
            <div className="relative px-5 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              <DrawerClose
                aria-label={t("Tutup", "Close")}
                className="absolute top-3 right-4 flex size-9 items-center justify-center rounded-full bg-neutral-100 text-neutral-700 transition-colors hover:bg-neutral-200 active:scale-95 dark:bg-muted dark:text-foreground"
              >
                <XIcon className="size-4.5 stroke-[2.2]" />
              </DrawerClose>
              <div className="flex flex-col items-center text-center">
                <div className="flex size-16 items-center justify-center rounded-full bg-[#EEF9CE] text-[#6FA800] ring-8 ring-[#F6FDEA] dark:bg-lime-500/20 dark:text-lime-300 dark:ring-lime-500/10">
                  <CheckCircle2Icon className="size-9 stroke-[2.2]" />
                </div>
                <h3 className="mt-4 text-[20px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                  {t("Transaksi Berhasil!", "Transaction Successful!")}
                </h3>
                <p className="mt-1 font-mono text-[12.5px] font-semibold text-neutral-500 dark:text-muted-foreground">
                  {completedTx.tx.local_id}
                </p>
              </div>

              <div className="mt-5 space-y-2.5 rounded-[20px] border border-neutral-100 bg-neutral-50/80 p-4 text-[13.5px] dark:border-border dark:bg-muted/30">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500 dark:text-muted-foreground">
                    {t("Metode Pembayaran", "Payment Method")}
                  </span>
                  <span className="rounded-full bg-[#EEF9CE] px-2.5 py-0.5 text-[11.5px] font-bold text-[#3F6212] dark:bg-lime-500/20 dark:text-lime-300">
                    {paymentMethodLabel(completedTx.tx.payment_method)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500 dark:text-muted-foreground">
                    {t("Total Tagihan", "Total Bill")}
                  </span>
                  <span className="font-extrabold text-neutral-950 tabular-nums dark:text-foreground">
                    {formatRupiah(completedTx.tx.total_amount)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500 dark:text-muted-foreground">
                    {t("Dibayar", "Paid")}
                  </span>
                  <span className="font-bold text-neutral-800 tabular-nums dark:text-foreground">
                    {formatRupiah(
                      completedTx.tx.cash_paid ?? completedTx.tx.total_amount
                    )}
                  </span>
                </div>
                {(completedTx.tx.change_amount ?? 0) > 0 && (
                  <div className="flex items-center justify-between border-t border-neutral-200/70 pt-2.5 dark:border-border">
                    <span className="font-bold text-[#4D7C0F] dark:text-lime-300">
                      {t("Kembalian", "Change")}
                    </span>
                    <span className="text-[16px] font-extrabold text-neutral-950 tabular-nums dark:text-foreground">
                      {formatRupiah(completedTx.tx.change_amount ?? 0)}
                    </span>
                  </div>
                )}
                {completedTx.hasTransferProof && (
                  <div className="flex items-center justify-between border-t border-neutral-200/70 pt-2.5 dark:border-border">
                    <span className="text-neutral-500 dark:text-muted-foreground">
                      {t("Bukti Transfer", "Transfer Proof")}
                    </span>
                    <span className="text-[12px] font-bold text-[#6FA800] dark:text-lime-400">
                      {t("Terlampir", "Attached")}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => printReceiptText(completedTx.receiptText)}
                  className="flex h-12 items-center justify-center gap-2 rounded-[14px] border border-neutral-200 bg-white text-[13.5px] font-bold text-neutral-900 transition-colors hover:bg-neutral-50 active:scale-[0.98] dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-accent"
                >
                  <PrinterIcon className="size-4.5 stroke-[2]" />
                  <span>{t("Cetak Struk", "Print Receipt")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const targetId =
                      completedTx.tx.local_id ?? completedTx.tx.id
                    setCompletedTx(null)
                    onViewTransactions?.(targetId)
                  }}
                  className="flex h-12 items-center justify-center gap-2 rounded-[14px] border border-neutral-200 bg-white text-[13.5px] font-bold text-neutral-900 transition-colors hover:bg-neutral-50 active:scale-[0.98] dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-accent"
                >
                  <ReceiptTextIcon className="size-4.5 stroke-[2]" />
                  <span>{t("Lihat Transaksi", "View Transaction")}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setCompletedTx(null)}
                className="mt-2.5 flex h-13 w-full items-center justify-center rounded-[16px] bg-[#A3E60D] text-[15px] font-extrabold text-neutral-950 shadow-[0_6px_18px_rgba(163,230,13,0.3)] transition-colors hover:bg-[#95D60A] active:scale-[0.985]"
              >
                {t("Transaksi Baru", "New Transaction")}
              </button>
            </div>
          )}
        </DrawerContent>
      </Drawer>

      {/* Floating Action Buttons (Mobile): Scan Barcode & Tambah Produk Kustom */}
      {isActive &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className={cn(
              "fixed right-4 z-30 flex flex-col items-center gap-3 transition-[bottom] duration-200 lg:hidden",
              cart.length > 0
                ? "bottom-[calc(11.35rem+env(safe-area-inset-bottom))]"
                : "bottom-[calc(6.125rem+env(safe-area-inset-bottom))]"
            )}
          >
            <button
              type="button"
              onClick={() => setCameraScannerOpen(true)}
              aria-label={t(
                "Scan barcode dengan kamera",
                "Scan barcode with camera"
              )}
              title={t("Scan Barcode", "Scan Barcode")}
              className="flex size-13 items-center justify-center rounded-full border border-[#CBEF78] bg-white text-neutral-950 shadow-[0_8px_22px_rgba(0,0,0,0.16)] transition-transform hover:bg-[#F5FDE6] active:scale-95 dark:border-lime-500/50 dark:bg-card dark:text-foreground"
            >
              <ScanBarcodeIcon className="size-5.5 stroke-[2]" />
            </button>
            <button
              type="button"
              onClick={() => setCustomItemOpen(true)}
              aria-label={t("Tambah produk kustom", "Add custom product")}
              title={t("Produk Kustom", "Custom Product")}
              className="flex size-14 items-center justify-center rounded-full bg-[#A3E60D] text-neutral-950 shadow-[0_8px_24px_rgba(163,230,13,0.42)] transition-transform hover:bg-[#95D60A] active:scale-95"
            >
              <PlusIcon className="size-6.5 stroke-[2.2]" />
            </button>
          </div>,
          document.body
        )}

      {/* Floating Cart Summary Bar (Mobile) - dirender via portal agar tidak terjebak transform PullToRefresh */}
      {isActive &&
        cart.length > 0 &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-x-3 bottom-[calc(6.125rem+env(safe-area-inset-bottom))] z-30 lg:hidden">
            <div className="flex items-center justify-between gap-3 rounded-[24px] border border-neutral-100 bg-white px-4 py-3 shadow-[0_8px_30px_rgba(0,0,0,0.12)] dark:border-border dark:bg-card">
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                  {t("Total Belanja", "Order Total")} (
                  {cart.reduce((sum, i) => sum + i.qty, 0)}{" "}
                  {t("Item", "Items")})
                </p>
                <p className="truncate text-[20px] font-extrabold leading-tight tracking-tight text-neutral-950 tabular-nums dark:text-foreground">
                  {formatRupiah(grandTotal)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={clearCart}
                  aria-label={t("Kosongkan keranjang", "Clear cart")}
                  className="flex size-11 items-center justify-center rounded-[14px] border border-red-200 bg-white text-red-500 transition-colors hover:bg-red-50 active:scale-95 dark:border-red-500/30 dark:bg-card dark:hover:bg-red-500/10"
                >
                  <Trash2Icon className="size-5 stroke-[1.9]" />
                </button>
                <button
                  type="button"
                  onClick={() => setMobileCartOpen(true)}
                  className="h-11 rounded-[14px] bg-[#A3E60D] px-5 text-[14px] font-bold text-neutral-950 shadow-[0_4px_12px_rgba(163,230,13,0.3)] transition-colors hover:bg-[#95D60A] active:scale-95"
                >
                  {t("Cek Detail", "View Cart")}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Drawer Produk Kustom */}
      <Drawer
        showSwipeHandle
        open={customItemOpen}
        onOpenChange={setCustomItemOpen}
      >
        <DrawerContent className="rounded-t-[28px] sm:mx-auto sm:max-w-lg sm:border-x">
          <DrawerHeader className="px-5 pt-3 pb-2 text-left">
            <DrawerTitle className="text-[18px] font-extrabold tracking-tight">
              {t("Tambah Produk Kustom", "Add Custom Product")}
            </DrawerTitle>
            <DrawerDescription>
              {t(
                "Masukkan item manual yang belum terdaftar di katalog produk.",
                "Enter a manual item not listed in the product catalog."
              )}
            </DrawerDescription>
          </DrawerHeader>
          <div className="space-y-4 px-5 pb-2">
            <div className="space-y-1.5">
              <Label htmlFor="custom-product-name">
                {t("Nama Produk", "Product Name")}
              </Label>
              <Input
                id="custom-product-name"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder={t(
                  "Contoh: Biaya Kemasan / Topping Ekstra",
                  "e.g. Packaging Fee / Extra Topping"
                )}
                className="h-11 rounded-xl"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="custom-product-price">
                  {t("Harga (Rp)", "Price (Rp)")}
                </Label>
                <Input
                  id="custom-product-price"
                  type="number"
                  min={0}
                  value={customPrice}
                  onChange={(e) => setCustomPrice(e.target.value)}
                  placeholder="10000"
                  className="h-11 rounded-xl tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="custom-product-qty">
                  {t("Jumlah", "Quantity")}
                </Label>
                <div className="flex h-11 items-center justify-between rounded-xl border px-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    onClick={() => setCustomQty((q) => Math.max(1, q - 1))}
                  >
                    <MinusIcon className="size-4" />
                  </Button>
                  <span className="font-bold tabular-nums">{customQty}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    onClick={() => setCustomQty((q) => q + 1)}
                  >
                    <PlusIcon className="size-4" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
          <DrawerFooter>
            <Button
              type="button"
              onClick={handleAddCustomItem}
              className="h-11 w-full rounded-xl bg-[#A3E60D] font-bold text-neutral-950 hover:bg-[#95D60A]"
            >
              <PlusIcon className="size-4" />
              {t("Tambah ke Keranjang", "Add to Cart")}
            </Button>
            <DrawerClose
              render={
                <Button variant="outline" className="h-10 w-full rounded-xl" />
              }
            >
              {t("Batal", "Cancel")}
            </DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {/* Drawer Detail Keranjang (Mobile) */}
      <Drawer open={mobileCartOpen} onOpenChange={setMobileCartOpen}>
        <DrawerContent className="max-h-[85svh]">
          <DrawerHeader className="border-b pb-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-left">
                <DrawerTitle>{t("Detail Keranjang", "Cart Details")}</DrawerTitle>
                <DrawerDescription>
                  {cart.reduce((sum, i) => sum + i.qty, 0)}{" "}
                  {t("item siap dibayar", "items ready to pay")}
                </DrawerDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                className="h-10 gap-1.5 rounded-full border-red-200 px-3.5 text-[13px] font-bold text-red-500 hover:bg-red-50 hover:text-red-600 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10"
                onClick={() => {
                  clearCart()
                  setMobileCartOpen(false)
                }}
              >
                <Trash2Icon className="size-4 stroke-[2]" />
                {t("Kosongkan", "Clear")}
              </Button>
            </div>
          </DrawerHeader>

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
            {cart.map((item) => (
              <div
                key={item.key}
                className="space-y-2.5 rounded-2xl border border-neutral-100 p-3 dark:border-border"
              >
                <div className="flex items-center justify-between gap-3">
                  {item.image ? (
                    <CachedImage
                      src={item.image}
                      alt={item.name}
                      className="size-12 shrink-0 rounded-xl border border-neutral-100 object-cover dark:border-border"
                    />
                  ) : (
                    <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-400 dark:bg-muted dark:text-muted-foreground">
                      <PackageIcon className="size-5 stroke-[1.8]" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">
                      {item.name}
                      {item.variantName ? ` (${item.variantName})` : ""}
                    </p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {formatRupiah(item.unitPrice)}
                    </p>
                    <p className="mt-1 text-sm font-extrabold text-[#86C900] tabular-nums">
                      {formatRupiah(calcItemNetTotal(item))}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-8 rounded-full"
                      onClick={() => updateCartQty(item.key, -1)}
                    >
                      <MinusIcon className="size-3.5" />
                    </Button>
                    <span className="w-7 text-center text-sm font-bold tabular-nums">
                      {item.qty}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-8 rounded-full"
                      onClick={() => updateCartQty(item.key, 1)}
                    >
                      <PlusIcon className="size-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Diskon per item */}
                <div className="flex items-center justify-between gap-2 border-t border-neutral-100 pt-2 dark:border-border">
                  <span className="text-xs font-medium text-muted-foreground">
                    {t("Diskon item", "Item discount")}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Select
                      value={item.discountType}
                      onValueChange={(val) => {
                        if (val === "nominal" || val === "percent") {
                          updateItemDiscount(item.key, val, item.discountValue)
                        }
                      }}
                    >
                      <SelectTrigger className="h-8 w-16 rounded-xl text-xs">
                        <SelectValue>
                          {item.discountType === "percent" ? "%" : "Rp"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="nominal">Rp</SelectItem>
                        <SelectItem value="percent">%</SelectItem>
                      </SelectContent>
                    </Select>
                    <Input
                      type="text"
                      inputMode="numeric"
                      value={
                        item.discountType === "nominal"
                          ? formatThousandsInput(item.discountValue)
                          : item.discountValue || ""
                      }
                      onChange={(e) =>
                        updateItemDiscount(
                          item.key,
                          item.discountType,
                          item.discountType === "nominal"
                            ? parseThousandsInput(e.target.value)
                            : Math.max(
                                0,
                                Number(e.target.value.replace(/[^\d.]/g, "")) || 0
                              )
                        )
                      }
                      placeholder="0"
                      className="h-8 w-24 rounded-xl text-right text-xs tabular-nums"
                    />
                  </div>
                </div>
              </div>
            ))}

            <Separator />

            <div className="space-y-2.5 text-sm">
              {/* Diskon Transaksi (Global) */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">
                  {t("Diskon Transaksi", "Transaction Discount")}
                </span>
                <div className="flex items-center gap-1.5">
                  <Select
                    value={globalDiscountType}
                    onValueChange={(val) => {
                      if (val === "nominal" || val === "percent") {
                        setGlobalDiscountType(val)
                      }
                    }}
                  >
                    <SelectTrigger className="h-9 w-16 rounded-xl text-xs font-bold">
                      <SelectValue>
                        {globalDiscountType === "percent" ? "%" : "Rp"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="nominal">Rp</SelectItem>
                      <SelectItem value="percent">%</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input
                    type="text"
                    inputMode="numeric"
                    value={
                      globalDiscountType === "nominal"
                        ? formatThousandsInput(globalDiscountValue)
                        : globalDiscountValue || ""
                    }
                    onChange={(e) =>
                      setGlobalDiscountValue(
                        globalDiscountType === "nominal"
                          ? parseThousandsInput(e.target.value)
                          : Math.max(
                              0,
                              Number(e.target.value.replace(/[^\d.]/g, "")) || 0
                            )
                      )
                    }
                    placeholder="0"
                    className="h-9 w-28 rounded-xl text-right font-semibold tabular-nums"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between">
                <label className="flex cursor-pointer items-center gap-2 text-muted-foreground">
                  <Checkbox
                    checked={taxEnabled}
                    onCheckedChange={(checked) =>
                      updateTaxEnabled(Boolean(checked))
                    }
                  />
                  <span>
                    {t("Pajak", "Tax")}{" "}
                    {taxMode === "inclusive"
                      ? `(${t("Inklusif", "Inclusive")} `
                      : "("}
                    {taxRate}%)
                  </span>
                </label>
                <span className="tabular-nums">{formatRupiah(taxAmount)}</span>
              </div>

              <Separator />

              <div className="flex items-center justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatRupiah(subtotal)}</span>
              </div>
              {globalDiscountAmount > 0 && (
                <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400">
                  <span>{t("Diskon Global", "Global Discount")}</span>
                  <span className="tabular-nums">
                    -{formatRupiah(globalDiscountAmount)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between pt-1 text-base font-extrabold">
                <span>{t("Total Belanja", "Order Total")}</span>
                <span className="tabular-nums">{formatRupiah(grandTotal)}</span>
              </div>
            </div>
          </div>

          <DrawerFooter className="border-t pt-3">
            <div className="grid grid-cols-[auto_1fr] gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setMobileCartOpen(false)
                  setHoldSheetOpen(true)
                }}
                className="h-12 gap-2 rounded-2xl px-4 text-[14px] font-bold"
              >
                <PauseCircleIcon className="size-4.5 stroke-[2]" />
                Hold ({holdBills.length})
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setMobileCartOpen(false)
                  openCheckout()
                }}
                className="h-12 w-full rounded-2xl bg-[#A3E60D] text-[15px] font-bold text-neutral-950 hover:bg-[#95D60A]"
              >
                <CheckCircle2Icon className="size-4.5" />
                {t("Bayar", "Pay")} ({formatRupiah(grandTotal)})
              </Button>
            </div>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      <CameraCaptureSheet
        open={transferCameraOpen}
        onOpenChange={setTransferCameraOpen}
        title={t("Foto Bukti Transfer", "Transfer Proof Photo")}
        onCapture={(dataUrl) => {
          setTransferProofUrl(dataUrl)
          toast.success(
            t(
              "Foto bukti transfer berhasil diambil",
              "Transfer proof photo captured"
            )
          )
        }}
      />

      <BarcodeCameraSheet
        open={cameraScannerOpen}
        onOpenChange={setCameraScannerOpen}
        onDetected={processScannedCode}
        title="Scan SKU / Barcode"
        showSessionPanel
        sessionItems={scanSessionItems}
        onUpdateSessionQty={(key, delta) => {
          updateCartQty(key, delta)
          setScanSessionItems((prev) =>
            prev
              .map((item) => {
                if (item.key !== key) return item
                const nextQty = item.qty + delta
                return nextQty > 0 ? { ...item, qty: nextQty } : null
              })
              .filter((item): item is BarcodeSessionItem => item !== null)
          )
        }}
      />
    </div>
  )
}
