export type PosCategory = string

export const UNCATEGORIZED_CATEGORY: PosCategory = "uncategorized"

export const INITIAL_POS_CATEGORIES: PosCategory[] = [
  "Minuman",
  "Makanan",
  "Snack",
  "Paket",
  UNCATEGORIZED_CATEGORY,
]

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

export const INITIAL_POS_PRODUCTS: PosProduct[] = [
  {
    id: "prod-1",
    name: "Kopi Susu Gula Aren",
    category: "Minuman",
    sku: "KOP-001",
    barcode: "899100100001",
    price: 22000,
    stock: 28,
    minStock: 10,
    image: "/products/kopi-susu.svg",
    variants: [
      {
        id: "var-1a",
        name: "Regular (Ice)",
        sku: "KOP-001-R",
        barcode: "8991001000011",
        price: 22000,
        stock: 18,
      },
      {
        id: "var-1b",
        name: "Large (Ice)",
        sku: "KOP-001-L",
        barcode: "8991001000012",
        price: 27000,
        stock: 10,
      },
    ],
  },
  {
    id: "prod-2",
    name: "Americano",
    category: "Minuman",
    sku: "KOP-002",
    barcode: "899100100002",
    price: 18000,
    stock: 35,
    minStock: 10,
    image: "/products/americano.svg",
    variants: [
      {
        id: "var-2a",
        name: "Hot",
        sku: "KOP-002-H",
        barcode: "8991001000021",
        price: 18000,
        stock: 15,
      },
      {
        id: "var-2b",
        name: "Ice",
        sku: "KOP-002-I",
        barcode: "8991001000022",
        price: 20000,
        stock: 20,
      },
    ],
  },
  {
    id: "prod-3",
    name: "Matcha Latte",
    category: "Minuman",
    sku: "MIN-003",
    barcode: "899100100003",
    price: 26000,
    stock: 14,
    minStock: 8,
    image: "/products/matcha-latte.svg",
  },
  {
    id: "prod-4",
    name: "Teh Tarik Botol 330ml",
    category: "Minuman",
    sku: "TEH-002",
    barcode: "899100100004",
    price: 15000,
    stock: 5,
    minStock: 15,
    image: "/products/teh-tarik.svg",
  },
  {
    id: "prod-5",
    name: "Nasi Goreng Spesial",
    category: "Makanan",
    sku: "MAK-001",
    barcode: "899100200001",
    price: 32000,
    stock: 20,
    minStock: 5,
    image: "/products/nasi-goreng.svg",
  },
  {
    id: "prod-6",
    name: "Rice Bowl Chicken Teriyaki",
    category: "Makanan",
    sku: "MAK-002",
    barcode: "899100200002",
    price: 35000,
    stock: 16,
    minStock: 5,
    image: "/products/rice-bowl.svg",
  },
  {
    id: "prod-7",
    name: "Croissant Butter",
    category: "Snack",
    sku: "SNK-001",
    barcode: "899100300001",
    price: 24000,
    stock: 9,
    minStock: 6,
    image: "/products/croissant.svg",
  },
  {
    id: "prod-8",
    name: "Kentang Goreng",
    category: "Snack",
    sku: "SNK-002",
    barcode: "899100300002",
    price: 20000,
    stock: 22,
    minStock: 8,
    image: "/products/kentang-goreng.svg",
  },
  {
    id: "prod-9",
    name: "Paket Sarapan (Kopi + Croissant)",
    category: "Paket",
    sku: "PKT-001",
    barcode: "899100400001",
    price: 42000,
    stock: 12,
    minStock: 5,
    image: "/products/paket-sarapan.svg",
  },
  {
    id: "prod-10",
    name: "Air Mineral 600ml",
    category: "Minuman",
    sku: "MIN-010",
    barcode: "899100100010",
    price: 6000,
    stock: 48,
    minStock: 12,
    image: "/products/air-mineral.svg",
  },
]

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

export const INITIAL_STOCK_MOVEMENTS: PosStockMovement[] = [
  {
    id: "MOV-001",
    timestamp: "09:15",
    productId: "prod-1",
    variantId: "var-1a",
    productName: "Kopi Susu Gula Aren",
    variantName: "Regular (Ice)",
    sku: "KOP-001-R",
    type: "Restock",
    delta: 20,
    beforeStock: 0,
    afterStock: 20,
    note: "Stok awal shift pagi",
  },
  {
    id: "MOV-002",
    timestamp: "13:40",
    productId: "prod-4",
    productName: "Teh Tarik Botol 330ml",
    sku: "TEH-002",
    type: "Penjualan",
    delta: -10,
    beforeStock: 15,
    afterStock: 5,
    note: "Penjualan harian kasir",
  },
  {
    id: "MOV-003",
    timestamp: "17:05",
    productId: "prod-7",
    productName: "Croissant Butter",
    sku: "SNK-001",
    type: "Opname",
    delta: -1,
    beforeStock: 10,
    afterStock: 9,
    note: "Opname sore (1 produk rusak)",
  },
]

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
