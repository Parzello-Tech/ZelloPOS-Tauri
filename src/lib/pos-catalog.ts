export type PosCategory = string

export const UNCATEGORIZED_CATEGORY: PosCategory = "uncategorized"

export const INITIAL_POS_CATEGORIES: PosCategory[] = [UNCATEGORIZED_CATEGORY]

export const PRODUCT_IMAGE_PRESETS = [
  { label: "Kopi Susu", path: "/products/kopi-susu.svg" },
  { label: "Americano", path: "/products/americano.svg" },
  { label: "Matcha Latte", path: "/products/matcha-latte.svg" },
  { label: "Teh Tarik", path: "/products/teh-tarik.svg" },
  { label: "Nasi Goreng", path: "/products/nasi-goreng.svg" },
  { label: "Rice Bowl", path: "/products/rice-bowl.svg" },
  { label: "Croissant", path: "/products/croissant.svg" },
  { label: "Kentang Goreng", path: "/products/kentang-goreng.svg" },
  { label: "Paket Sarapan", path: "/products/paket-sarapan.svg" },
  { label: "Air Mineral", path: "/products/air-mineral.svg" },
]

export interface PosProductVariant {
  id: string
  name: string
  sku: string
  barcode: string
  price: number
  stock: number
}

export interface PosProduct {
  id: string
  name: string
  category: PosCategory
  categoryId?: string
  description?: string
  sku: string
  barcode: string
  price: number
  costPrice?: number
  stock: number
  minStock: number
  isInfiniteStock?: boolean
  preparationArea?: "Kitchen" | "Bar"
  discountId?: string
  image?: string
  archived?: boolean
  variants?: PosProductVariant[]
}

export interface PosCartItem {
  key: string
  productId: string
  variantId?: string
  name: string
  variantName?: string
  sku: string
  image?: string
  unitPrice: number
  qty: number
  discountType: "nominal" | "percent"
  discountValue: number
  maxStock: number
}

export interface PosHoldBill {
  id: string
  label: string
  createdAt: string
  items: PosCartItem[]
  globalDiscountType: "nominal" | "percent"
  globalDiscountValue: number
  taxEnabled: boolean
}

/** Mengikuti CHECK constraint Supabase: public.transactions.payment_method */
export type PaymentMethodType = "Tunai" | "QRIS" | "Transfer" | "Pending"

export interface SplitPaymentLine {
  id: string
  method: PaymentMethodType
  amount: number
  reference: string
}

export const INITIAL_POS_PRODUCTS: PosProduct[] = []

export type StockMovementType =
  | "Restock"
  | "Opname"
  | "Penjualan"
  | "Retur"
  | "Rusak / Hilang"
  | "Transfer"

export interface PosStockMovement {
  id: string
  timestamp: string
  productId: string
  variantId?: string
  productName: string
  variantName?: string
  sku: string
  type: StockMovementType
  delta: number
  beforeStock: number
  afterStock: number
  note: string
}

export const INITIAL_STOCK_MOVEMENTS: PosStockMovement[] = []

export function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString("id-ID")}`
}

export function calcItemNetTotal(item: PosCartItem): number {
  const gross = item.unitPrice * item.qty
  const discount =
    item.discountType === "percent"
      ? Math.min(gross, (gross * item.discountValue) / 100)
      : Math.min(gross, item.discountValue)
  return Math.max(0, gross - discount)
}
