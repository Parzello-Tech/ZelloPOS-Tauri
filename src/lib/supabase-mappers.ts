/**
 * Adapter / Mapper dua arah antara model UI lokal Tauri POS
 * dan skema database Supabase (src/types/database.ts).
 */

import {
  type PosProduct,
  type PosStockMovement,
  type StockMovementType,
} from "@/lib/pos-catalog"
import { type PosReceiptSettings } from "@/lib/pos-receipt"
import { type PosStoreSettings } from "@/lib/pos-settings"
import { type PosUser } from "@/lib/pos-users"
import { type BusinessCategoryId } from "@/components/pos-create-store-view"
import {
  type AppUser,
  type Product,
  type ReceiptSettingsJson,
  type StockChangeType,
  type StockHistory,
  type Store,
  type StoreSettingsJson,
} from "@/types/database"

// ============================================================
// 1. PRODUCT MAPPERS (PosProduct <-> public.products)
// ============================================================

export function mapDbProductToUi(row: Product): PosProduct {
  return {
    id: row.id,
    name: row.name,
    category: row.category ?? "uncategorized",
    categoryId: row.category_id ?? undefined,
    description: row.description ?? undefined,
    sku: row.sku ?? "",
    barcode: row.barcode ?? "",
    price: Number(row.price),
    costPrice:
      row.cost_price != null
        ? Number(row.cost_price)
        : row.modal_price != null
          ? Number(row.modal_price)
          : undefined,
    stock: row.stock_quantity ?? 0,
    minStock: row.min_stock_level ?? 0,
    isInfiniteStock: Boolean(row.is_infinite_stock),
    preparationArea: row.preparation_area ?? "Kitchen",
    discountId: row.discount_id ?? undefined,
    image: row.image_url ?? undefined,
    archived: Boolean(row.deleted_at),
    variants: Array.isArray(row.variants)
      ? row.variants.map((v, idx) => ({
          id: typeof v.id === "string" ? v.id : `${row.id}-v${idx}`,
          name: typeof v.name === "string" ? v.name : "Varian",
          sku: typeof v.sku === "string" ? v.sku : "",
          barcode: typeof v.barcode === "string" ? v.barcode : "",
          price: Number(v.price ?? row.price),
          stock: Number(v.stock ?? 0),
        }))
      : undefined,
  }
}

export function mapUiProductToDb(
  item: PosProduct,
  storeId: string
): Partial<Product> {
  return {
    id: item.id,
    store_id: storeId,
    name: item.name,
    category: item.category,
    category_id: item.categoryId ?? null,
    description: item.description ?? null,
    sku: item.sku || null,
    barcode: item.barcode || null,
    price: item.price,
    cost_price: item.costPrice ?? 0,
    stock_quantity: item.stock,
    min_stock_level: item.minStock,
    is_infinite_stock: Boolean(item.isInfiniteStock),
    preparation_area: item.preparationArea ?? "Kitchen",
    discount_id: item.discountId ?? null,
    image_url: item.image ?? null,
    deleted_at: item.archived ? new Date().toISOString() : null,
    variants: item.variants
      ? item.variants.map((v) => ({
          id: v.id,
          name: v.name,
          sku: v.sku,
          barcode: v.barcode,
          price: v.price,
          stock: v.stock,
        }))
      : [],
  }
}

// ============================================================
// 2. STOCK HISTORY MAPPERS (StockMovementType <-> change_type)
// ============================================================

export function mapUiStockTypeToDb(type: StockMovementType): StockChangeType {
  switch (type) {
    case "Penjualan":
      return "sale"
    case "Restock":
    case "Retur":
      return "manual_addition"
    case "Rusak / Hilang":
      return "manual_reduction"
    case "Opname":
    case "Transfer":
    default:
      return "manual_adjustment"
  }
}

export function mapDbStockTypeToUi(
  changeType: StockChangeType
): StockMovementType {
  switch (changeType) {
    case "sale":
      return "Penjualan"
    case "manual_addition":
      return "Restock"
    case "manual_reduction":
      return "Rusak / Hilang"
    case "manual_adjustment":
    default:
      return "Opname"
  }
}

export function mapDbStockHistoryToUi(
  row: StockHistory & { local_note?: string | null }
): PosStockMovement {
  return {
    id: row.id,
    timestamp: row.created_at ?? new Date().toISOString(),
    productId: row.product_id ?? "",
    productName: row.product_name,
    sku: "",
    type: mapDbStockTypeToUi(row.change_type),
    delta: row.quantity_change,
    beforeStock: row.old_stock,
    afterStock: row.new_stock,
    note: row.local_note || (row.reference_id ? `Ref: ${row.reference_id}` : ""),
  }
}

// ============================================================
// 3. USER MAPPERS (PosUser <-> public.users)
// ============================================================

export function mapDbUserToUi(row: AppUser): PosUser {
  return {
    id: row.id,
    name: row.full_name,
    username: row.email,
    role: row.role ?? "Karyawan",
    pin: "",
    active: true,
    lastLogin: row.created_at ?? "-",
  }
}

// ============================================================
// 4. STORE & SETTINGS MAPPERS (PosStoreSettings <-> public.stores)
// ============================================================

export function mapBusinessCategoryToDb(
  category: BusinessCategoryId
): string {
  switch (category) {
    case "fnb":
      return "RESTAURANT"
    case "cafe":
      return "CAFE"
    case "retail":
    default:
      return "RETAIL"
  }
}

export function mapDbStoreToSettings(
  store: Store,
  defaults: PosStoreSettings
): PosStoreSettings {
  const settings: StoreSettingsJson = store.settings ?? {}
  return {
    ...defaults,
    storeName: store.name ?? "",
    address: store.address ?? "",
    phone: store.phone ?? "",
    logo: store.logo_url ?? "",
    businessType: store.business_type ?? defaults.businessType,
    province: store.province ?? "",
    city: store.city ?? "",
    taxEnabled: settings.financial?.tax_enabled ?? defaults.taxEnabled,
    taxRate: settings.financial?.tax_rate ?? defaults.taxRate,
    taxMode: settings.financial?.tax_mode ?? defaults.taxMode,
    roundingMode: settings.financial?.rounding_mode ?? defaults.roundingMode,
    allowOverstock:
      settings.operational?.allow_overstock ?? defaults.allowOverstock,
    autoPrintReceipt:
      settings.operational?.auto_print ?? defaults.autoPrintReceipt,
    autoOpenDrawer:
      settings.operational?.auto_open_drawer ?? defaults.autoOpenDrawer,
    operatingDays:
      Array.isArray(settings.operational?.operating_days) &&
      settings.operational.operating_days.length > 0
        ? settings.operational.operating_days
        : defaults.operatingDays,
    openTime: settings.operational?.open_time ?? defaults.openTime,
    closeTime: settings.operational?.close_time ?? defaults.closeTime,
    qrisImage: settings.payment?.qris_image_url ?? defaults.qrisImage ?? "",
  }
}

export function mapSettingsToStorePatch(
  ui: PosStoreSettings
): Partial<Store> {
  return {
    name: ui.storeName,
    address: ui.address || null,
    phone: ui.phone || null,
    logo_url: ui.logo || null,
    business_type: ui.businessType ?? null,
    province: ui.province ?? null,
    city: ui.city ?? null,
    settings: {
      financial: {
        tax_enabled: ui.taxEnabled,
        tax_rate: ui.taxRate,
        tax_mode: ui.taxMode,
        rounding_mode: ui.roundingMode,
      },
      operational: {
        auto_print: ui.autoPrintReceipt,
        auto_open_drawer: ui.autoOpenDrawer,
        allow_overstock: ui.allowOverstock,
        operating_days: ui.operatingDays,
        open_time: ui.openTime,
        close_time: ui.closeTime,
      },
      payment: {
        qris_image_url: ui.qrisImage || "",
      },
    },
  }
}

// ============================================================
// 5. RECEIPT SETTINGS MAPPERS (PosReceiptSettings <-> stores.settings.receipt)
// ============================================================

export function mapDbReceiptToUi(
  receipt:
    | ReceiptSettingsJson
    | (Partial<ReceiptSettingsJson> & Record<string, unknown>)
    | null
    | undefined,
  defaults: PosReceiptSettings
): PosReceiptSettings {
  if (!receipt) return defaults
  const raw = receipt as Record<string, unknown>
  const rawPaper =
    typeof raw.paper_width === "string" ? raw.paper_width : undefined
  const normalizedPaper: PosReceiptSettings["paperWidth"] =
    rawPaper === "58" || rawPaper === "58mm"
      ? "58mm"
      : rawPaper === "80" || rawPaper === "80mm"
        ? "80mm"
        : defaults.paperWidth

  return {
    showLogo: receipt.show_logo ?? defaults.showLogo,
    storeName:
      (typeof receipt.store_name === "string" && receipt.store_name) ||
      defaults.storeName,
    showAddress: receipt.show_address ?? defaults.showAddress,
    storeAddress:
      receipt.store_address ??
      (typeof raw.address === "string" ? raw.address : undefined) ??
      defaults.storeAddress,
    showPhone: receipt.show_phone ?? defaults.showPhone,
    storePhone:
      receipt.store_phone ??
      (typeof raw.phone === "string" ? raw.phone : undefined) ??
      defaults.storePhone,
    showHeaderMessage:
      receipt.show_header_message ?? defaults.showHeaderMessage,
    headerMessage: receipt.header_message ?? defaults.headerMessage,
    showFooterMessage:
      receipt.show_footer_message ?? defaults.showFooterMessage,
    footerMessage: receipt.footer_message ?? defaults.footerMessage,
    website:
      receipt.website ??
      (typeof raw.website_url === "string" ? raw.website_url : undefined) ??
      defaults.website,
    freeSection:
      receipt.free_section ??
      (typeof raw.free_text === "string" ? raw.free_text : undefined) ??
      defaults.freeSection,
    showQrCode: receipt.show_qr_code ?? defaults.showQrCode,
    showCashier: receipt.show_cashier ?? defaults.showCashier,
    showPaymentMethod:
      receipt.show_payment_method ?? defaults.showPaymentMethod,
    showWatermark: receipt.show_watermark ?? defaults.showWatermark,
    receiptPrefix:
      receipt.receipt_prefix ??
      (typeof raw.receipt_number_prefix === "string"
        ? raw.receipt_number_prefix
        : undefined) ??
      defaults.receiptPrefix,
    paperWidth: normalizedPaper,
  }
}

export function mapUiReceiptToDb(
  ui: PosReceiptSettings
): ReceiptSettingsJson {
  return {
    show_logo: ui.showLogo,
    store_name: ui.storeName,
    show_address: ui.showAddress,
    store_address: ui.storeAddress,
    show_phone: ui.showPhone,
    store_phone: ui.storePhone,
    show_header_message: ui.showHeaderMessage,
    header_message: ui.headerMessage,
    show_footer_message: ui.showFooterMessage,
    footer_message: ui.footerMessage,
    website: ui.website,
    free_section: ui.freeSection,
    show_qr_code: ui.showQrCode,
    show_cashier: ui.showCashier,
    show_payment_method: ui.showPaymentMethod,
    show_watermark: ui.showWatermark,
    receipt_prefix: ui.receiptPrefix,
    paper_width: ui.paperWidth,
  }
}
