import * as React from "react"
import { toast } from "sonner"
import { BarcodeCameraSheet } from "@/components/barcode-camera-sheet"
import { useBarcodeScanner } from "@/hooks/use-barcode-scanner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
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
  BanknoteIcon,
  BarcodeIcon,
  CameraIcon,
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
  SearchIcon,
  ShoppingCartIcon,
  SplitIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"

export function PosCashierView({
  products,
  setProducts,
  categories,
  onStockSale,
}: {
  products: PosProduct[]
  setProducts: React.Dispatch<React.SetStateAction<PosProduct[]>>
  categories: string[]
  onStockSale?: (movements: PosStockMovement[]) => void
}) {
  const [searchQuery, setSearchQuery] = React.useState("")
  const [activeCategory, setActiveCategory] = React.useState<string>("Semua")
  const [cart, setCart] = React.useState<PosCartItem[]>([])

  // Diskon global & pajak
  const [globalDiscountType, setGlobalDiscountType] = React.useState<
    "nominal" | "percent"
  >("nominal")
  const [globalDiscountValue, setGlobalDiscountValue] = React.useState(0)
  const [taxEnabled, setTaxEnabled] = React.useState(true)

  // Hold bills
  const [holdBills, setHoldBills] = React.useState<PosHoldBill[]>([
    {
      id: "HOLD-001",
      label: "Meja 2 - Budi",
      createdAt: "21:20",
      items: [
        {
          key: "prod-1:var-1a",
          productId: "prod-1",
          variantId: "var-1a",
          name: "Kopi Susu Gula Aren",
          variantName: "Regular (Ice)",
          sku: "KOP-001-R",
          image: "/products/kopi-susu.svg",
          unitPrice: 22000,
          qty: 2,
          discountType: "nominal",
          discountValue: 0,
          maxStock: 18,
        },
        {
          key: "prod-7",
          productId: "prod-7",
          name: "Croissant Butter",
          sku: "SNK-001",
          image: "/products/croissant.svg",
          unitPrice: 24000,
          qty: 1,
          discountType: "nominal",
          discountValue: 0,
          maxStock: 9,
        },
      ],
      globalDiscountType: "nominal",
      globalDiscountValue: 0,
      taxEnabled: true,
    },
  ])
  const [holdSheetOpen, setHoldSheetOpen] = React.useState(false)
  const [holdLabel, setHoldLabel] = React.useState("")

  // Variant picker
  const [variantProduct, setVariantProduct] = React.useState<PosProduct | null>(
    null
  )

  // Checkout / Payment sheet
  const [checkoutOpen, setCheckoutOpen] = React.useState(false)
  const [cameraScannerOpen, setCameraScannerOpen] = React.useState(false)
  const [expandCartItems, setExpandCartItems] = React.useState(false)
  const [currentPage, setCurrentPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(6)
  const [paymentMode, setPaymentMode] = React.useState<
    "tunai" | "qris" | "kartu" | "split"
  >("tunai")
  const [cashReceived, setCashReceived] = React.useState<number>(0)
  const [paymentRef, setPaymentRef] = React.useState("")
  const [splitLines, setSplitLines] = React.useState<SplitPaymentLine[]>([])
  const [autoPrint, setAutoPrint] = React.useState(true)
  const [autoDrawer, setAutoDrawer] = React.useState(true)

  const filteredProducts = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return products.filter((p) => {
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
  }, [products, activeCategory, searchQuery])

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

  // Kalkulasi keranjang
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
  const taxAmount = taxEnabled ? Math.round(afterDiscount * 0.11) : 0
  const grandTotal = afterDiscount + taxAmount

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
          toast.success(`Scan berhasil: ${product.name}`)
          return true
        }
        const matchedVariant = product.variants?.find(
          (v) => v.barcode.toLowerCase() === q || v.sku.toLowerCase() === q
        )
        if (matchedVariant) {
          addToCart(product, matchedVariant)
          toast.success(
            `Scan berhasil: ${product.name} (${matchedVariant.name})`
          )
          return true
        }
      }

      toast.error(`Barcode / SKU "${rawCode}" tidak ditemukan`)
      return false
    },
    [products, addToCart, handleProductClick]
  )

  useBarcodeScanner({
    enabled:
      !checkoutOpen &&
      !holdSheetOpen &&
      !cameraScannerOpen &&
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
        method: "QRIS / Transfer",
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

    // Catat mutasi stok penjualan
    if (onStockSale) {
      const now = new Date()
      const timestamp = now.toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      })
      const saleMovements: PosStockMovement[] = cart.map((item, idx) => {
        const prod = products.find((p) => p.id === item.productId)
        const variant = item.variantId
          ? prod?.variants?.find((v) => v.id === item.variantId)
          : undefined
        const beforeStock = variant ? variant.stock : (prod?.stock ?? 0)
        return {
          id: `MOV-${Date.now()}-${idx}`,
          timestamp,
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
      onStockSale(saleMovements)
    }

    // Potong stok lokal
    setProducts((prev) =>
      prev.map((product) => {
        const matchingItems = cart.filter((c) => c.productId === product.id)
        if (matchingItems.length === 0) return product

        if (product.variants && product.variants.length > 0) {
          const updatedVariants = product.variants.map((v) => {
            const matched = matchingItems.find((c) => c.variantId === v.id)
            return matched
              ? { ...v, stock: v.stock - matched.qty }
              : v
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

    const hwNotes: string[] = []
    if (autoPrint) hwNotes.push("Struk dicetak")
    if (
      autoDrawer &&
      (paymentMode === "tunai" ||
        (paymentMode === "split" &&
          splitLines.some((s) => s.method === "Tunai" && s.amount > 0)))
    ) {
      hwNotes.push("Laci kas dibuka")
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
    <div className="grid grid-cols-1 gap-4 px-4 lg:grid-cols-12 lg:px-6">
      {/* Panel Kiri: Katalog & Pencarian Cepat */}
      <div className="flex flex-col gap-4 lg:col-span-7">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">Katalog Produk</CardTitle>
                <CardDescription>
                  Klik produk atau pindai barcode untuk menambah ke keranjang
                </CardDescription>
              </div>
              <Badge variant="outline" className="w-fit gap-1.5">
                <BarcodeIcon className="size-3.5" />
                <span>Scanner HID Aktif</span>
              </Badge>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <div className="relative flex-1">
                <SearchIcon className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleBarcodeEnter}
                  placeholder="Cari nama produk, SKU, atau pindai barcode lalu tekan Enter..."
                  className="pl-9"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCameraScannerOpen(true)}
                className="shrink-0 gap-1.5"
              >
                <CameraIcon className="size-4" />
                <span>Scan Kamera</span>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <Tabs value={activeCategory} onValueChange={setActiveCategory}>
              <TabsList className="flex-wrap">
                {["Semua", ...categories].map((cat) => (
                  <TabsTrigger key={cat} value={cat}>
                    {cat}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {paginatedProducts.length === 0 ? (
                <div className="col-span-full rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
                  Produk tidak ditemukan. Coba kata kunci atau SKU lain.
                </div>
              ) : (
                paginatedProducts.map((product) => {
                  const isOut = product.stock <= 0
                  const isLow =
                    product.stock > 0 && product.stock <= product.minStock
                  const hasVariants =
                    Boolean(product.variants) &&
                    (product.variants?.length ?? 0) > 0

                  return (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => handleProductClick(product)}
                      className="flex flex-col justify-between rounded-xl border bg-card p-3 text-left transition-colors hover:border-primary hover:bg-accent/40"
                    >
                      <div className="space-y-2">
                        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-muted/40">
                          {product.image ? (
                            <img
                              src={product.image}
                              alt={product.name}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                              <PackageIcon className="size-8" />
                            </div>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <Badge variant="secondary" className="text-[10px]">
                            {product.category}
                          </Badge>
                          <Badge
                            variant={
                              isOut
                                ? "destructive"
                                : isLow
                                  ? "outline"
                                  : "secondary"
                            }
                            className="text-[10px] tabular-nums"
                          >
                            {`Stok ${product.stock}`}
                          </Badge>
                        </div>
                        <div className="line-clamp-2 text-sm font-medium leading-snug">
                          {product.name}
                        </div>
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {product.sku}
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-between pt-2 border-t">
                        <span className="text-sm font-semibold tabular-nums">
                          {hasVariants
                            ? `${formatRupiah(product.price)}+`
                            : formatRupiah(product.price)}
                        </span>
                        {hasVariants && (
                          <span className="text-[11px] text-muted-foreground">
                            {product.variants?.length} varian
                          </span>
                        )}
                      </div>
                    </button>
                  )
                })
              )}
            </div>

            {filteredProducts.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
                <div className="flex items-center gap-2">
                  <span>
                    Menampilkan {startItem}–{endItem} dari{" "}
                    {filteredProducts.length} produk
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
                    className="size-7"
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
                        className="size-7 text-xs tabular-nums"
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
                    className="size-7"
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
          </CardContent>
        </Card>
      </div>

      {/* Panel Kanan: Keranjang & Hitung Transaksi */}
      <div className="flex flex-col gap-4 lg:col-span-5 lg:sticky lg:top-4 lg:self-start">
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
                            <img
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
                  <span>Pajak PPN (11%)</span>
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
                setPaymentMode(v as "tunai" | "qris" | "kartu" | "split")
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
                <TabsTrigger value="kartu" className="gap-1 text-xs">
                  <CreditCardIcon className="size-3.5" />
                  Kartu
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
                    Nomor Referensi QRIS / Transfer
                  </Label>
                  <Input
                    id="qris-ref"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="Contoh: QRIS-982341 / BCA"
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

              <TabsContent value="kartu" className="space-y-3 pt-3">
                <div className="space-y-1.5">
                  <Label htmlFor="card-ref">
                    Approval Code / 4 Digit Terakhir Kartu
                  </Label>
                  <Input
                    id="card-ref"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="Contoh: EDC-4421"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Tagihan kartu sebesar{" "}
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
                            <SelectItem value="QRIS / Transfer">
                              QRIS / Transfer
                            </SelectItem>
                            <SelectItem value="Kartu">Kartu</SelectItem>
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

      <BarcodeCameraSheet
        open={cameraScannerOpen}
        onOpenChange={setCameraScannerOpen}
        onDetected={processScannedCode}
      />
    </div>
  )
}
