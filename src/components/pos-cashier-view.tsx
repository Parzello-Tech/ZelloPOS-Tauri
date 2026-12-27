import * as React from "react"
import { toast } from "sonner"
import { CachedImage } from "@/components/cached-image"
import {
  BarcodeCameraSheet,
  type BarcodeSessionItem,
} from "@/components/barcode-camera-sheet"
import { useBarcodeScanner } from "@/hooks/use-barcode-scanner"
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  calcItemNetTotal,
  formatRupiah,
  type PaymentMethodType,
  type PosCartItem,
  type PosHoldBill,
  type PosProduct,
  type PosProductVariant,
  type PosStockMovement,
  type SplitPaymentLine,
} from "@/lib/pos-catalog"
import {
  ArrowUpDownIcon,
  BanknoteIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  CreditCardIcon,
  MinusIcon,
  PackageIcon,
  PauseCircleIcon,
  PlusIcon,
  PrinterIcon,
  QrCodeIcon,
  ScanBarcodeIcon,
  SearchIcon,
  ShoppingCartIcon,
  SplitIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"
import { cn } from "@/lib/utils"

import { invoke, isTauri } from "@tauri-apps/api/core"
import { generateUuid, isValidUuid } from "@/lib/local-db"
import { localDb } from "@/lib/local-db-store"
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

export function PosCashierView({
  products,
  setProducts,
  categories,
  storeId = "default",
  storeSettings = DEFAULT_STORE_SETTINGS,
  hardware,
  currentUserId = null,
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
  onStockSale?: (movements: PosStockMovement[]) => void
  onTransactionSaved?: (tx: Transaction, items: TransactionItem[]) => void
}) {
  const [searchQuery, setSearchQuery] = React.useState("")
  const [activeCategory, setActiveCategory] = React.useState<string>("Semua")
  const [sortOrder, setSortOrder] = React.useState<
    "default" | "name_asc" | "price_asc" | "price_desc"
  >("default")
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
  const [taxEnabled, setTaxEnabled] = React.useState(
    () => storeSettings.taxEnabled
  )

  React.useEffect(() => {
    setTaxEnabled(storeSettings.taxEnabled)
  }, [storeSettings.taxEnabled])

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
  const [currentPage, setCurrentPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(12)
  const [paymentMode, setPaymentMode] = React.useState<
    "tunai" | "qris" | "transfer" | "split"
  >("tunai")
  const [cashReceived, setCashReceived] = React.useState<number>(0)
  const [paymentRef, setPaymentRef] = React.useState("")
  const [splitLines, setSplitLines] = React.useState<SplitPaymentLine[]>([])
  const [autoPrint, setAutoPrint] = React.useState(
    () => storeSettings.autoPrintReceipt
  )
  const [autoDrawer, setAutoDrawer] = React.useState(
    () => storeSettings.autoOpenDrawer
  )

  React.useEffect(() => {
    setAutoPrint(storeSettings.autoPrintReceipt)
  }, [storeSettings.autoPrintReceipt])

  React.useEffect(() => {
    setAutoDrawer(storeSettings.autoOpenDrawer)
  }, [storeSettings.autoOpenDrawer])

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
      return [...list].sort((a, b) => a.name.localeCompare(b.name, "id"))
    }
    if (sortOrder === "price_asc") {
      return [...list].sort((a, b) => a.price - b.price)
    }
    if (sortOrder === "price_desc") {
      return [...list].sort((a, b) => b.price - a.price)
    }
    return list
  }, [products, activeCategory, searchQuery, sortOrder])

  const cartQtyByProduct = React.useMemo(() => {
    const map: Record<string, number> = {}
    for (const item of cart) {
      map[item.productId] = (map[item.productId] ?? 0) + item.qty
    }
    return map
  }, [cart])

  const cycleSortOrder = () => {
    const nextMap: Record<typeof sortOrder, typeof sortOrder> = {
      default: "name_asc",
      name_asc: "price_asc",
      price_asc: "price_desc",
      price_desc: "default",
    }
    const labelMap: Record<typeof sortOrder, string> = {
      default: "Urutan default",
      name_asc: "Urutkan: Nama A–Z",
      price_asc: "Urutkan: Harga terendah",
      price_desc: "Urutkan: Harga tertinggi",
    }
    const next = nextMap[sortOrder]
    setSortOrder(next)
    toast.info(labelMap[next])
  }

  const handleAddCustomItem = () => {
    const name = customName.trim()
    const price = Number(customPrice)
    const qty = Math.max(1, Number(customQty) || 1)
    if (!name) {
      toast.error("Masukkan nama produk kustom")
      return
    }
    if (!Number.isFinite(price) || price <= 0) {
      toast.error("Masukkan harga produk kustom yang valid")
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
    toast.success(`${name} ditambahkan ke keranjang`)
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
          toast.success(`Scan berhasil: ${product.name}`)
          return true
        }
        const matchedVariant = product.variants?.find(
          (v) => v.barcode.toLowerCase() === q || v.sku.toLowerCase() === q
        )
        if (matchedVariant) {
          addToCart(product, matchedVariant)
          recordScanSessionItem(product, matchedVariant)
          toast.success(
            `Scan berhasil: ${product.name} (${matchedVariant.name})`
          )
          return true
        }
      }

      toast.error(`Barcode / SKU "${rawCode}" tidak ditemukan`)
      return false
    },
    [products, addToCart, handleProductClick, recordScanSessionItem]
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
      toast.error("Keranjang masih kosong")
      return
    }
    const now = new Date()
    const timeStr = now.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    })
    const newHold: PosHoldBill = {
      id: `HOLD-${String(holdBills.length + 1).padStart(3, "0")}`,
      label: holdLabel.trim() || `Tagihan ${timeStr}`,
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
    toast.success(`Tagihan "${newHold.label}" disimpan ke Hold Bill`)
  }

  const handleResumeHoldBill = (bill: PosHoldBill) => {
    setCart(bill.items)
    setGlobalDiscountType(bill.globalDiscountType)
    setGlobalDiscountValue(bill.globalDiscountValue)
    setTaxEnabled(bill.taxEnabled)
    setHoldBills((prev) => prev.filter((b) => b.id !== bill.id))
    setHoldSheetOpen(false)
    toast.info(`Tagihan "${bill.label}" dipanggil ke keranjang`)
  }

  const openCheckout = () => {
    if (cart.length === 0) {
      toast.error("Tambahkan item ke keranjang terlebih dahulu")
      return
    }
    setPaymentMode("tunai")
    setCashReceived(grandTotal)
    setPaymentRef("")
    setSplitLines([
      {
        id: "split-1",
        method: "Tunai",
        amount: Math.floor(grandTotal / 2),
        reference: "",
      },
      {
        id: "split-2",
        method: "QRIS",
        amount: grandTotal - Math.floor(grandTotal / 2),
        reference: "",
      },
    ])
    setCheckoutOpen(true)
  }

  const totalSplitPaid = React.useMemo(
    () => splitLines.reduce((sum, l) => sum + (l.amount || 0), 0),
    [splitLines]
  )

  const isPaymentValid = React.useMemo(() => {
    if (grandTotal <= 0) return cart.length > 0
    if (paymentMode === "tunai") return cashReceived >= grandTotal
    if (paymentMode === "split") return totalSplitPaid >= grandTotal
    return true
  }, [cart.length, grandTotal, paymentMode, cashReceived, totalSplitPaid])

  const completeTransaction = () => {
    if (!isPaymentValid) {
      toast.error("Nominal pembayaran belum mencukupi grand total")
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
      paymentMode === "tunai"
        ? Math.max(0, cashReceived - grandTotal)
        : paymentMode === "split"
          ? Math.max(0, totalSplitPaid - grandTotal)
          : 0

    const mappedMethod: Transaction["payment_method"] =
      paymentMode === "tunai"
        ? "Tunai"
        : paymentMode === "qris"
          ? "QRIS"
          : paymentMode === "transfer"
            ? "Transfer"
            : splitLines.some((s) => s.method === "Tunai" && s.amount > 0)
              ? "Tunai"
              : "QRIS"

    const localReceiptNo = `INV-${nowIso.slice(0, 10).replace(/-/g, "")}-${String(Date.now()).slice(-4)}`

    const voucherInfo: Record<string, unknown> = {
      ...(paymentMode === "split" ? { split_lines: splitLines } : {}),
      ...(taxAmount > 0 ? { tax_amount: taxAmount, tax_rate: taxRate, tax_mode: taxMode } : {}),
    }

    const txRecord: Transaction = {
      id: txId,
      local_id: localReceiptNo,
      store_id: storeId,
      cashier_id: isValidUuid(currentUserId) ? currentUserId : null,
      table_id: null,
      customer_id: null,
      total_amount: grandTotal,
      discount_total: globalDiscountAmount,
      voucher_info: voucherInfo,
      payment_method: mappedMethod,
      cash_paid:
        paymentMode === "tunai"
          ? cashReceived
          : paymentMode === "split"
            ? totalSplitPaid
            : grandTotal,
      change_amount: change,
      status: "Berhasil",
      notes: paymentRef.trim() || null,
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

    // Cetak struk nyata di Tauri jika autoPrint aktif dan printer terkonfigurasi
    const hwNotes: string[] = []
    if (autoPrint && hardware?.printerEnabled && isTauri()) {
      const receiptText = [
        storeSettings.storeName || "ZelloPOS",
        storeSettings.address || "",
        storeSettings.phone ? `Telp: ${storeSettings.phone}` : "",
        "------------------------",
        `No: ${localReceiptNo}`,
        `Metode: ${mappedMethod}`,
        "------------------------",
        ...cartSnapshot.map(
          (i) =>
            `${i.name}${i.variantName ? ` (${i.variantName})` : ""}\n${i.qty} x ${formatRupiah(i.unitPrice)}  ${formatRupiah(calcItemNetTotal(i))}`
        ),
        "------------------------",
        taxAmount > 0 ? `Pajak (${taxRate}%): ${formatRupiah(taxAmount)}` : "",
        `Total: ${formatRupiah(grandTotal)}`,
        `Bayar: ${formatRupiah(txRecord.cash_paid ?? grandTotal)}`,
        `Kembali: ${formatRupiah(change)}`,
        storeSettings.receiptFooter || "",
      ]
        .filter(Boolean)
        .join("\n")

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

      if (printPromise) {
        hwNotes.push("Mengirim ke printer")
        void printPromise.catch((err) => {
          toast.error(
            `Cetak otomatis gagal: ${typeof err === "string" ? err : err instanceof Error ? err.message : "Error printer"}`
          )
        })
      }
    }

    if (
      autoDrawer &&
      hardware?.drawerEnabled &&
      isTauri() &&
      (paymentMode === "tunai" ||
        (paymentMode === "split" &&
          splitLines.some((s) => s.method === "Tunai" && s.amount > 0)))
    ) {
      const target =
        hardware.printerConnection === "LAN"
          ? hardware.printerIp
          : hardware.printerNameOrPort
      if (target) {
        hwNotes.push("Membuka laci kas")
        void invoke("open_cash_drawer", {
          connection: hardware.printerConnection,
          target,
          port: hardware.printerPort,
          pin: hardware.drawerPin === "pin5" ? 5 : 2,
        }).catch((err) => {
          toast.error(
            `Gagal membuka laci kas: ${typeof err === "string" ? err : err instanceof Error ? err.message : "Error drawer"}`
          )
        })
      }
    }

    clearCart()
    setCheckoutOpen(false)
    toast.success(
      `Transaksi selesai (${formatRupiah(grandTotal)})${
        change > 0 ? ` • Kembalian ${formatRupiah(change)}` : ""
      }${hwNotes.length > 0 ? ` • ${hwNotes.join(" & ")}` : ""}`
    )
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
        {/* Baris Pencarian + Scan + Tambah Kustom */}
        <div className="flex items-center gap-2.5">
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-neutral-900 dark:text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleBarcodeEnter}
              placeholder="Cari produk..."
              className="h-12 rounded-full border border-neutral-200/80 bg-white pr-10 pl-11 text-[15px] shadow-[0_2px_10px_rgba(0,0,0,0.02)] placeholder:text-neutral-500 focus-visible:border-[#A3E60D] focus-visible:ring-[#A3E60D]/30 dark:border-border dark:bg-card"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Hapus pencarian"
                className="absolute top-1/2 right-3 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 active:scale-95 dark:hover:bg-muted dark:hover:text-foreground"
              >
                <XIcon className="size-3.5 stroke-[2.2]" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCameraScannerOpen(true)}
            aria-label="Scan barcode dengan kamera"
            title="Scan Barcode"
            className="flex size-12 shrink-0 items-center justify-center rounded-full border border-[#CBEF78] bg-white text-neutral-900 shadow-[0_2px_10px_rgba(0,0,0,0.02)] transition-all hover:bg-[#F5FDE6] active:scale-95 dark:border-lime-500/40 dark:bg-card dark:text-foreground"
          >
            <ScanBarcodeIcon className="size-5 stroke-[1.9]" />
          </button>
          <button
            type="button"
            onClick={() => setCustomItemOpen(true)}
            aria-label="Tambah produk kustom"
            title="Produk Kustom"
            className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[#A3E60D] text-neutral-950 shadow-[0_4px_14px_rgba(163,230,13,0.32)] transition-all hover:bg-[#95D60A] active:scale-95"
          >
            <PlusIcon className="size-6 stroke-[2]" />
          </button>
        </div>

        {/* Baris Sortir & Chip Kategori */}
        <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-0.5 lg:mx-0 lg:px-0">
          <button
            type="button"
            onClick={cycleSortOrder}
            aria-label="Urutkan produk"
            title="Urutkan produk"
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-full border transition-all active:scale-95",
              sortOrder !== "default"
                ? "border-[#A3E60D] bg-[#F2FBE0] text-neutral-950 dark:bg-lime-500/20 dark:text-lime-300"
                : "border-neutral-200/70 bg-[#F5F6F5] text-neutral-800 hover:bg-neutral-200/70 dark:border-border dark:bg-muted dark:text-foreground"
            )}
          >
            <ArrowUpDownIcon className="size-4 stroke-[2]" />
          </button>
          {["Semua", ...categories].map((cat) => {
            const isActive = activeCategory === cat
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={cn(
                  "h-10 shrink-0 rounded-full px-5 text-[13.5px] whitespace-nowrap transition-all active:scale-95",
                  isActive
                    ? "bg-[#A3E60D] font-bold text-neutral-950 shadow-[0_3px_10px_rgba(163,230,13,0.28)]"
                    : "border border-neutral-200/60 bg-[#F5F6F5] font-semibold text-neutral-800 hover:bg-neutral-200/60 dark:border-border dark:bg-muted dark:text-foreground"
                )}
              >
                {cat}
              </button>
            )
          })}
        </div>

        {/* Grid Produk 2 Kolom (3 di desktop/tablet) */}
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
          {/* Kartu Produk Kustom */}
          <button
            type="button"
            onClick={() => setCustomItemOpen(true)}
            className="group flex flex-col overflow-hidden rounded-[22px] border-[1.5px] border-[#C6EC74] bg-white text-left shadow-[0_2px_12px_rgba(0,0,0,0.025)] transition-all hover:border-[#A3E60D] active:scale-[0.985] dark:border-lime-500/40 dark:bg-card"
          >
            <div className="flex aspect-square w-full items-center justify-center bg-[#F6FDEA] dark:bg-lime-500/10">
              <div className="flex size-16 items-center justify-center rounded-full bg-[#A3E60D] text-neutral-950 shadow-[0_6px_18px_rgba(163,230,13,0.35)] transition-transform group-hover:scale-105">
                <PlusIcon className="size-8 stroke-[1.9]" />
              </div>
            </div>
            <div className="flex flex-1 flex-col justify-center px-3.5 py-3">
              <p className="truncate text-[14px] font-extrabold leading-tight text-neutral-950 dark:text-foreground">
                Produk Kustom
              </p>
              <p className="mt-1 truncate text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                Tambah Produk Kustom
              </p>
            </div>
          </button>

          {paginatedProducts.length === 0 ? (
            <div className="col-span-full rounded-[22px] border border-dashed py-10 text-center text-sm text-muted-foreground">
              Produk tidak ditemukan. Coba kata kunci atau SKU lain.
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
                    "group flex flex-col overflow-hidden rounded-[22px] border bg-white text-left shadow-[0_3px_14px_rgba(0,0,0,0.03)] transition-all active:scale-[0.985] dark:bg-card",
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
                        <PackageIcon className="size-10" />
                      </div>
                    )}
                    {qtyInCart > 0 && (
                      <span className="absolute top-2.5 right-2.5 flex size-8 items-center justify-center rounded-full bg-[#A3E60D] text-[13px] font-extrabold text-neutral-950 shadow-[0_3px_10px_rgba(0,0,0,0.16)] tabular-nums">
                        {qtyInCart}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col justify-between px-3.5 py-3">
                    <p className="line-clamp-1 text-[14px] font-bold leading-snug text-neutral-950 dark:text-foreground">
                      {product.name}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-1.5">
                      <span className="truncate text-[14.5px] font-extrabold tracking-tight text-[#96D600] tabular-nums">
                        {hasVariants
                          ? `${formatRupiah(product.price)}`
                          : formatRupiah(product.price)}
                      </span>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
                          isOut
                            ? "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400"
                            : "bg-[#F2F3F2] text-neutral-700 dark:bg-muted dark:text-muted-foreground"
                        )}
                      >
                        {product.stock} pcs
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
                {startItem}–{endItem} dari {filteredProducts.length} produk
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
                  <SelectItem value="6">6 / hal</SelectItem>
                  <SelectItem value="9">9 / hal</SelectItem>
                  <SelectItem value="12">12 / hal</SelectItem>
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
                aria-label="Halaman sebelumnya"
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
                aria-label="Halaman berikutnya"
              >
                <ChevronRightIcon className="size-3.5" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Panel Kanan: Keranjang & Hitung Transaksi (Desktop) */}
      <div className="hidden flex-col gap-4 lg:sticky lg:top-4 lg:col-span-5 lg:flex lg:self-start">
        <Card className="flex flex-col">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShoppingCartIcon className="size-5 text-primary" />
                <CardTitle className="text-base">Keranjang Transaksi</CardTitle>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setHoldSheetOpen(true)}
                >
                  <PauseCircleIcon className="size-4" />
                  Hold ({holdBills.length})
                </Button>
                {cart.length > 0 && (
                  <Button variant="ghost" size="sm" onClick={clearCart}>
                    <Trash2Icon className="size-4" />
                    Kosongkan
                  </Button>
                )}
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-3">
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12 text-center">
                <ShoppingCartIcon className="mb-2 size-8 text-muted-foreground/60" />
                <p className="text-sm font-medium">Keranjang masih kosong</p>
                <p className="text-xs text-muted-foreground">
                  Pilih produk di sebelah kiri atau pindai barcode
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
                    className="rounded-lg border p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <div className="size-10 shrink-0 overflow-hidden rounded-md border bg-muted/40">
                          {item.image ? (
                            <CachedImage
                              src={item.image}
                              alt={item.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                              <PackageIcon className="size-4" />
                            </div>
                          )}
                        </div>
                        <div>
                          <div className="text-sm font-medium leading-tight">
                            {item.name}
                            {item.variantName && (
                              <span className="ml-1.5 text-xs text-muted-foreground">
                                ({item.variantName})
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground tabular-nums">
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
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 text-muted-foreground hover:text-destructive"
                        onClick={() => updateCartQty(item.key, -item.qty)}
                      >
                        <Trash2Icon className="size-3.5" />
                      </Button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-7"
                          onClick={() => updateCartQty(item.key, -1)}
                        >
                          <MinusIcon className="size-3.5" />
                        </Button>
                        <span className="w-7 text-center text-sm font-medium tabular-nums">
                          {item.qty}
                        </span>
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-7"
                          onClick={() => updateCartQty(item.key, 1)}
                        >
                          <PlusIcon className="size-3.5" />
                        </Button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-muted-foreground">
                          Diskon:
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
                          <SelectTrigger className="h-7 w-16 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="nominal">Rp</SelectItem>
                            <SelectItem value="percent">%</SelectItem>
                          </SelectContent>
                        </Select>
                        <Input
                          type="number"
                          min={0}
                          value={item.discountValue || ""}
                          onChange={(e) =>
                            updateItemDiscount(
                              item.key,
                              item.discountType,
                              Number(e.target.value) || 0
                            )
                          }
                          placeholder="0"
                          className="h-7 w-20 text-right text-xs tabular-nums"
                        />
                      </div>

                      <div className="text-sm font-semibold tabular-nums">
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
                      ? "Ringkas daftar item"
                      : "Tampilkan semua item"
                  }
                  aria-label={
                    expandCartItems
                      ? "Ringkas daftar item"
                      : "Tampilkan semua item"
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
                <span className="text-muted-foreground">Diskon Transaksi</span>
                <div className="flex items-center gap-1.5">
                  <Select
                    value={globalDiscountType}
                    onValueChange={(val) => {
                      if (val === "nominal" || val === "percent") {
                        setGlobalDiscountType(val)
                      }
                    }}
                  >
                    <SelectTrigger className="h-8 w-16 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="nominal">Rp</SelectItem>
                      <SelectItem value="percent">%</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input
                    type="number"
                    min={0}
                    value={globalDiscountValue || ""}
                    onChange={(e) =>
                      setGlobalDiscountValue(
                        Math.max(0, Number(e.target.value) || 0)
                      )
                    }
                    placeholder="0"
                    className="h-8 w-24 text-right tabular-nums"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between">
                <label className="flex cursor-pointer items-center gap-2 text-muted-foreground">
                  <Checkbox
                    checked={taxEnabled}
                    onCheckedChange={(checked) =>
                      setTaxEnabled(Boolean(checked))
                    }
                  />
                  <span>
                    Pajak {taxMode === "inclusive" ? "(Inklusif " : "("}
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
                  <span>Diskon Global</span>
                  <span className="tabular-nums">
                    -{formatRupiah(globalDiscountAmount)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-lg font-bold">
                <span>Grand Total</span>
                <span className="tabular-nums">{formatRupiah(grandTotal)}</span>
              </div>
            </div>
          </CardContent>

          <CardFooter className="grid grid-cols-2 gap-2 pt-2">
            <Button
              variant="outline"
              disabled={cart.length === 0}
              onClick={() => setHoldSheetOpen(true)}
            >
              <PauseCircleIcon className="size-4" />
              Hold Bill
            </Button>
            <Button disabled={cart.length === 0} onClick={openCheckout}>
              <BanknoteIcon className="size-4" />
              Bayar
            </Button>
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
            <DrawerTitle>Pilih Varian — {variantProduct?.name}</DrawerTitle>
            <DrawerDescription>
              Pilih varian produk untuk ditambahkan ke keranjang.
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
              <span className="sr-only">Tutup</span>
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
                    {variant.sku} • Stok {variant.stock}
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
        <DrawerContent className="sm:mx-auto sm:max-w-lg sm:border-x">
          <DrawerHeader className="relative pr-10 text-left">
            <DrawerTitle>Hold Bill (Tagihan Sementara)</DrawerTitle>
            <DrawerDescription>
              Simpan keranjang aktif atau panggil kembali tagihan yang tertahan.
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
              <span className="sr-only">Tutup</span>
            </DrawerClose>
          </DrawerHeader>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
            {cart.length > 0 && (
              <div className="space-y-2 rounded-lg border p-3">
                <Label htmlFor="hold-label">Simpan Keranjang Saat Ini</Label>
                <div className="flex gap-2">
                  <Input
                    id="hold-label"
                    value={holdLabel}
                    onChange={(e) => setHoldLabel(e.target.value)}
                    placeholder="Contoh: Meja 4 / Nama Pelanggan"
                  />
                  <Button onClick={handleSaveHoldBill}>Simpan</Button>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="text-sm font-medium">
                Daftar Hold Bill ({holdBills.length})
              </div>
              {holdBills.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Belum ada tagihan yang disimpan.
                </p>
              ) : (
                holdBills.map((bill) => {
                  const billTotal = bill.items.reduce(
                    (sum, item) => sum + calcItemNetTotal(item),
                    0
                  )
                  return (
                    <div
                      key={bill.id}
                      className="flex items-center justify-between gap-2 rounded-lg border p-3"
                    >
                      <div>
                        <div className="text-sm font-medium">{bill.label}</div>
                        <div className="text-xs text-muted-foreground">
                          {bill.createdAt} • {bill.items.length} item •{" "}
                          {formatRupiah(billTotal)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleResumeHoldBill(bill)}
                        >
                          Panggil
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-8 text-destructive"
                          onClick={() =>
                            setHoldBills((prev) =>
                              prev.filter((b) => b.id !== bill.id)
                            )
                          }
                        >
                          <Trash2Icon className="size-4" />
                        </Button>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </DrawerContent>
      </Drawer>

      {/* Drawer Multi-Metode Pembayaran (Bottom) */}
      <Drawer
        showSwipeHandle
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
      >
        <DrawerContent className="sm:mx-auto sm:max-w-lg sm:border-x">
          <DrawerHeader className="relative pr-10 text-left">
            <DrawerTitle>Pembayaran Transaksi</DrawerTitle>
            <DrawerDescription>
              Total tagihan:{" "}
              <span className="font-semibold text-foreground">
                {formatRupiah(grandTotal)}
              </span>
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
              <span className="sr-only">Tutup</span>
            </DrawerClose>
          </DrawerHeader>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
            <Tabs
              value={paymentMode}
              onValueChange={(v) =>
                setPaymentMode(v as "tunai" | "qris" | "transfer" | "split")
              }
            >
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="tunai" className="gap-1 text-xs">
                  <BanknoteIcon className="size-3.5" />
                  Tunai
                </TabsTrigger>
                <TabsTrigger value="qris" className="gap-1 text-xs">
                  <QrCodeIcon className="size-3.5" />
                  QRIS
                </TabsTrigger>
                <TabsTrigger value="transfer" className="gap-1 text-xs">
                  <CreditCardIcon className="size-3.5" />
                  Transfer
                </TabsTrigger>
                <TabsTrigger value="split" className="gap-1 text-xs">
                  <SplitIcon className="size-3.5" />
                  Split
                </TabsTrigger>
              </TabsList>

              <TabsContent value="tunai" className="space-y-3 pt-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cash-input">Uang Diterima (Rp)</Label>
                  <Input
                    id="cash-input"
                    type="number"
                    min={0}
                    value={cashReceived || ""}
                    onChange={(e) =>
                      setCashReceived(Number(e.target.value) || 0)
                    }
                    className="text-lg font-semibold tabular-nums"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[grandTotal, 50000, 100000, 200000].map((preset, idx) => (
                    <Button
                      key={`${preset}-${idx}`}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setCashReceived(preset)}
                    >
                      {idx === 0 ? "Uang Pas" : formatRupiah(preset)}
                    </Button>
                  ))}
                </div>
                <div className="flex items-center justify-between rounded-lg bg-muted p-3">
                  <span className="text-sm font-medium">
                    {cashReceived >= grandTotal ? "Kembalian" : "Kurang"}
                  </span>
                  <span className="text-lg font-bold tabular-nums">
                    {formatRupiah(Math.abs(cashReceived - grandTotal))}
                  </span>
                </div>
              </TabsContent>

              <TabsContent value="qris" className="space-y-3 pt-3">
                <div className="space-y-1.5">
                  <Label htmlFor="qris-ref">
                    Nomor Referensi QRIS
                  </Label>
                  <Input
                    id="qris-ref"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="Contoh: QRIS-982341"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Nominal diterima otomatis sebesar{" "}
                  <span className="font-medium text-foreground">
                    {formatRupiah(grandTotal)}
                  </span>
                  .
                </p>
              </TabsContent>

              <TabsContent value="transfer" className="space-y-3 pt-3">
                <div className="space-y-1.5">
                  <Label htmlFor="transfer-ref">
                    Nomor Referensi / Bank Pengirim
                  </Label>
                  <Input
                    id="transfer-ref"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="Contoh: TRF-BCA-4421"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Tagihan transfer sebesar{" "}
                  <span className="font-medium text-foreground">
                    {formatRupiah(grandTotal)}
                  </span>
                  .
                </p>
              </TabsContent>

              <TabsContent value="split" className="space-y-3 pt-3">
                <div className="space-y-2">
                  {splitLines.map((line, index) => (
                    <div
                      key={line.id}
                      className="space-y-2 rounded-lg border p-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <Select
                          value={line.method}
                          onValueChange={(val) => {
                            if (!val) return
                            setSplitLines((prev) =>
                              prev.map((l) =>
                                l.id === line.id
                                  ? { ...l, method: val as PaymentMethodType }
                                  : l
                              )
                            )
                          }}
                        >
                          <SelectTrigger className="h-8 flex-1 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Tunai">Tunai</SelectItem>
                            <SelectItem value="QRIS">QRIS</SelectItem>
                            <SelectItem value="Transfer">Transfer</SelectItem>
                          </SelectContent>
                        </Select>
                        <Input
                          type="number"
                          min={0}
                          value={line.amount || ""}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 0
                            setSplitLines((prev) =>
                              prev.map((l) =>
                                l.id === line.id ? { ...l, amount: val } : l
                              )
                            )
                          }}
                          className="h-8 w-28 text-right text-xs tabular-nums"
                        />
                        {splitLines.length > 2 && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8"
                            onClick={() =>
                              setSplitLines((prev) =>
                                prev.filter((_, i) => i !== index)
                              )
                            }
                          >
                            <Trash2Icon className="size-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() =>
                      setSplitLines((prev) => [
                        ...prev,
                        {
                          id: `split-${Date.now()}`,
                          method: "Tunai",
                          amount: Math.max(0, grandTotal - totalSplitPaid),
                          reference: "",
                        },
                      ])
                    }
                  >
                    <PlusIcon className="size-3.5" />
                    Tambah Metode Pembayaran
                  </Button>
                </div>
                <div className="space-y-1 rounded-lg bg-muted p-3 text-sm">
                  <div className="flex justify-between">
                    <span>Total Dibayar</span>
                    <span className="font-semibold tabular-nums">
                      {formatRupiah(totalSplitPaid)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>
                      {totalSplitPaid >= grandTotal
                        ? "Kembalian"
                        : "Sisa Tagihan"}
                    </span>
                    <span className="font-bold tabular-nums">
                      {formatRupiah(Math.abs(totalSplitPaid - grandTotal))}
                    </span>
                  </div>
                </div>
              </TabsContent>
            </Tabs>

            <Separator />

            <div className="space-y-2 text-sm">
              <label className="flex cursor-pointer items-center gap-2">
                <Checkbox
                  checked={autoPrint}
                  onCheckedChange={(c) => setAutoPrint(Boolean(c))}
                />
                <PrinterIcon className="size-4 text-muted-foreground" />
                <span>Cetak struk otomatis (ESC/POS)</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <Checkbox
                  checked={autoDrawer}
                  onCheckedChange={(c) => setAutoDrawer(Boolean(c))}
                />
                <BanknoteIcon className="size-4 text-muted-foreground" />
                <span>Buka laci kas otomatis untuk pembayaran tunai</span>
              </label>
            </div>
          </div>

          <DrawerFooter className="border-t pt-3">
            <Button
              className="w-full"
              disabled={!isPaymentValid}
              onClick={completeTransaction}
            >
              <CheckCircle2Icon className="size-4" />
              Selesaikan Transaksi ({formatRupiah(grandTotal)})
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {/* Floating Cart Summary Bar (Mobile) */}
      {cart.length > 0 && (
        <div className="fixed inset-x-3 bottom-[calc(5.85rem+env(safe-area-inset-bottom))] z-20 lg:hidden">
          <div className="flex items-center justify-between gap-3 rounded-[24px] border border-neutral-100 bg-white px-4 py-3 shadow-[0_8px_30px_rgba(0,0,0,0.12)] dark:border-border dark:bg-card">
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                Total Belanja
              </p>
              <p className="truncate text-[20px] font-extrabold leading-tight tracking-tight text-neutral-950 tabular-nums dark:text-foreground">
                {formatRupiah(grandTotal)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              <button
                type="button"
                onClick={clearCart}
                aria-label="Kosongkan keranjang"
                className="flex size-11 items-center justify-center rounded-[14px] border border-red-200 bg-white text-red-500 transition-colors hover:bg-red-50 active:scale-95 dark:border-red-500/30 dark:bg-card dark:hover:bg-red-500/10"
              >
                <Trash2Icon className="size-5 stroke-[1.9]" />
              </button>
              <button
                type="button"
                onClick={() => setMobileCartOpen(true)}
                className="h-11 rounded-[14px] bg-[#A3E60D] px-5 text-[14px] font-bold text-neutral-950 shadow-[0_4px_12px_rgba(163,230,13,0.3)] transition-colors hover:bg-[#95D60A] active:scale-95"
              >
                Cek Detail
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Drawer Produk Kustom */}
      <Drawer open={customItemOpen} onOpenChange={setCustomItemOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Tambah Produk Kustom</DrawerTitle>
            <DrawerDescription>
              Masukkan item manual yang belum terdaftar di katalog produk.
            </DrawerDescription>
          </DrawerHeader>
          <div className="space-y-4 px-4 pb-2">
            <div className="space-y-1.5">
              <Label htmlFor="custom-product-name">Nama Produk</Label>
              <Input
                id="custom-product-name"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Contoh: Biaya Kemasan / Topping Ekstra"
                className="h-11 rounded-xl"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="custom-product-price">Harga (Rp)</Label>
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
                <Label htmlFor="custom-product-qty">Jumlah</Label>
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
              Tambah ke Keranjang
            </Button>
            <DrawerClose
              render={
                <Button variant="outline" className="h-10 w-full rounded-xl" />
              }
            >
              Batal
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
                <DrawerTitle>Detail Keranjang</DrawerTitle>
                <DrawerDescription>
                  {cart.reduce((sum, i) => sum + i.qty, 0)} item siap dibayar
                </DrawerDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => {
                  setMobileCartOpen(false)
                  setHoldSheetOpen(true)
                }}
              >
                <PauseCircleIcon className="size-4" />
                Hold ({holdBills.length})
              </Button>
            </div>
          </DrawerHeader>

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
            {cart.map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-100 p-3 dark:border-border"
              >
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
            ))}

            <Separator />

            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <label className="flex cursor-pointer items-center gap-2 text-muted-foreground">
                  <Checkbox
                    checked={taxEnabled}
                    onCheckedChange={(checked) =>
                      setTaxEnabled(Boolean(checked))
                    }
                  />
                  <span>
                    Pajak {taxMode === "inclusive" ? "(Inklusif " : "("}
                    {taxRate}%)
                  </span>
                </label>
                <span className="tabular-nums">{formatRupiah(taxAmount)}</span>
              </div>
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatRupiah(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between pt-1 text-base font-extrabold">
                <span>Total Belanja</span>
                <span className="tabular-nums">{formatRupiah(grandTotal)}</span>
              </div>
            </div>
          </div>

          <DrawerFooter className="border-t pt-3">
            <Button
              type="button"
              onClick={() => {
                setMobileCartOpen(false)
                openCheckout()
              }}
              className="h-12 w-full rounded-2xl bg-[#A3E60D] text-[15px] font-bold text-neutral-950 hover:bg-[#95D60A]"
            >
              <CheckCircle2Icon className="size-4" />
              Bayar Sekarang ({formatRupiah(grandTotal)})
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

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
