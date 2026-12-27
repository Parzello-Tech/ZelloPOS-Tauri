/**
 * Model Data TypeScript mengikuti skema Supabase project:
 * Point of Sale Skripsi (nolawradcdkemdyumoqs)
 * Postgres 17.11 — schema: public
 *
 * File ini siap dipakai langsung saat aplikasi dihubungkan ke @supabase/supabase-js.
 */

export type UUID = string
export type ISODateString = string

// ============================================================
// CHECK CONSTRAINT / ENUM UNION TYPES
// ============================================================

export type UserRole = "Owner" | "Karyawan" | "Pelanggan"
export type StoreMemberStatus = "active" | "pending"
export type PreparationArea = "Kitchen" | "Bar"
export type PaymentMethod = "Tunai" | "QRIS" | "Transfer" | "Pending"
export type TransactionStatus = "Berhasil" | "Pending" | "Dibatalkan"
export type TransactionItemStatus = "Pending" | "Cooking" | "Ready" | "Served"
export type DiscountType = "percentage" | "fixed"
export type TableStatus = "available" | "occupied" | "cleaning" | "reserved"
export type ReservationStatus =
  | "Pending"
  | "Confirmed"
  | "Cancelled"
  | "Completed"
export type SubscriptionStatus = "active" | "expired" | "trial"
export type StockChangeType =
  | "sale"
  | "manual_addition"
  | "manual_reduction"
  | "manual_adjustment"

// ============================================================
// JSONB SHAPES
// ============================================================

export interface ReceiptSettingsJson {
  show_logo?: boolean
  store_name?: string
  show_address?: boolean
  store_address?: string
  show_phone?: boolean
  store_phone?: string
  show_header_message?: boolean
  header_message?: string
  show_footer_message?: boolean
  footer_message?: string
  website?: string
  free_section?: string
  show_qr_code?: boolean
  show_cashier?: boolean
  show_payment_method?: boolean
  show_watermark?: boolean
  receipt_prefix?: string
  paper_width?: "58mm" | "80mm"
}

export interface StoreSettingsJson {
  features?: {
    kds?: boolean
    tables?: boolean
    customers?: boolean
    promotions?: boolean
    reservations?: boolean
  }
  financial?: {
    tax_rate?: number
    tax_enabled?: boolean
    tax_mode?: "exclusive" | "inclusive"
    rounding_mode?: "none" | "100" | "500" | "1000"
    service_charge_rate?: number
    service_charge_enabled?: boolean
  }
  operational?: {
    auto_print?: boolean
    auto_open_drawer?: boolean
    allow_overstock?: boolean
    business_model?: string
    low_stock_threshold?: number
    operating_days?: string[]
    open_time?: string
    close_time?: string
  }
  payment?: {
    qris_image_url?: string
  }
  receipt?: ReceiptSettingsJson
}

/**
 * Standar struktur tiap elemen pada public.products.variants (jsonb[]).
 * Disimpan sebagai JSONB agar ringkas untuk sinkronisasi offline-first.
 */
export interface ProductVariantJson {
  id: string
  name: string
  sku: string
  barcode: string
  price: number
  stock: number
}

/**
 * Standar struktur varian terpilih pada public.transaction_items.selected_variants (jsonb).
 */
export interface SelectedVariantJson {
  id: string
  name: string
  sku?: string
  price: number
}

export interface DiscountAppliedJson {
  id?: UUID
  name?: string
  type?: DiscountType
  value?: number
  amount?: number
  [key: string]: unknown
}

export interface VoucherInfoJson {
  id?: UUID
  code?: string
  type?: DiscountType
  value?: number
  discount_amount?: number
  [key: string]: unknown
}

// ============================================================
// AUTH & USER TABLES
// ============================================================

/** public.profiles — 1:1 dengan auth.users (diisi trigger handle_new_user) */
export interface Profile {
  id: UUID
  email: string | null
  full_name: string | null
  avatar_url: string | null
  created_at: ISODateString
}

/** public.users — data user aplikasi & toko aktif */
export interface AppUser {
  id: UUID
  store_id: UUID | null
  full_name: string
  email: string
  role: UserRole | null
  is_admin: boolean | null
  created_at: ISODateString | null
}

/** public.user_fcm_tokens — token push notification perangkat */
export interface UserFcmToken {
  id: UUID
  user_id: UUID | null
  fcm_token: string
  device_info: string | null
  created_at: ISODateString
  updated_at: ISODateString
}

// ============================================================
// STORE & MEMBERSHIP TABLES
// ============================================================

/** public.stores */
export interface Store {
  id: UUID
  owner_id: UUID | null
  name: string
  address: string | null
  phone: string | null
  email: string | null
  business_type: string | null
  country: string | null
  province: string | null
  city: string | null
  is_public: boolean | null
  invite_code: string | null
  logo_url: string | null
  settings: StoreSettingsJson | null
  created_at: ISODateString | null
  deleted_at: ISODateString | null
}

/** public.store_members — relasi N:M antara users dan stores */
export interface StoreMember {
  id: UUID
  user_id: UUID
  store_id: UUID
  role: UserRole
  status: StoreMemberStatus | null
  created_at: ISODateString | null
}

// ============================================================
// CATALOG & STOCK TABLES
// ============================================================

/** public.categories (relasi FK aktif dari products.category_id) */
export interface Category {
  id: UUID
  store_id: UUID
  name: string
  created_at: ISODateString
}

/** public.product_categories (tabel kategori alternatif/legacy) */
export interface ProductCategory {
  id: UUID
  store_id: UUID | null
  name: string
  created_at: ISODateString | null
}

/** public.products */
export interface Product {
  id: UUID
  store_id: UUID | null
  category_id: UUID | null
  category: string | null
  discount_id: UUID | null
  name: string
  description: string | null
  price: number
  modal_price: number | null
  cost_price: number | null
  image_url: string | null
  stock_quantity: number | null
  min_stock_level: number | null
  is_infinite_stock: boolean | null
  sku: string | null
  barcode: string | null
  variants: ProductVariantJson[] | null
  discount_applied: DiscountAppliedJson | null
  preparation_area: PreparationArea | null
  created_at: ISODateString | null
  updated_at: ISODateString | null
  deleted_at: ISODateString | null
}

/** public.stock_history */
export interface StockHistory {
  id: UUID
  store_id: UUID
  product_id: UUID | null
  product_name: string
  change_type: StockChangeType
  quantity_change: number
  old_stock: number
  new_stock: number
  reference_id: UUID | null
  cashier_id: UUID | null
  created_at: ISODateString | null
}

// ============================================================
// PROMOTION, CUSTOMER, TABLE & RESERVATION TABLES
// ============================================================

/** public.customers */
export interface Customer {
  id: UUID
  store_id: UUID | null
  name: string
  phone: string | null
  email: string | null
  notes: string | null
  created_at: ISODateString | null
  updated_at: ISODateString | null
}

/** public.discounts */
export interface Discount {
  id: UUID
  store_id: UUID | null
  name: string
  description: string | null
  type: DiscountType
  value: number
  start_date: ISODateString | null
  end_date: ISODateString | null
  is_active: boolean | null
  created_at: ISODateString | null
}

/** public.vouchers */
export interface Voucher {
  id: UUID
  store_id: UUID | null
  code: string
  description: string | null
  type: DiscountType
  value: number
  min_purchase: number | null
  max_discount: number | null
  usage_limit: number | null
  used_count: number | null
  starts_at: ISODateString | null
  expires_at: ISODateString | null
  is_active: boolean | null
  created_at: ISODateString | null
}

/** public.tables */
export interface DiningTable {
  id: UUID
  store_id: UUID
  name: string
  capacity: number | null
  status: TableStatus | null
  merged_to: UUID | null
  created_at: ISODateString | null
  updated_at: ISODateString | null
}

/** public.reservations */
export interface Reservation {
  id: UUID
  store_id: UUID
  table_id: UUID | null
  customer_name: string
  customer_phone: string | null
  reservation_date: string // YYYY-MM-DD
  reservation_time: string // HH:mm:ss
  number_of_guests: number
  status: ReservationStatus
  notes: string | null
  created_at: ISODateString | null
  updated_at: ISODateString | null
}

// ============================================================
// TRANSACTION TABLES
// ============================================================

/** public.transactions */
export interface Transaction {
  id: UUID
  local_id: string | null
  store_id: UUID | null
  cashier_id: UUID | null
  table_id: UUID | null
  customer_id: UUID | null
  total_amount: number
  discount_total: number | null
  voucher_info: VoucherInfoJson | null
  payment_method: PaymentMethod | null
  cash_paid: number | null
  change_amount: number | null
  status: TransactionStatus | null
  notes: string | null
  tax_amount?: number | null
  tax_rate?: number | null
  tax_mode?: "exclusive" | "inclusive" | null
  transfer_proof_url?: string | null
  created_at: ISODateString | null
}

/** public.transaction_items */
export interface TransactionItem {
  id: UUID
  transaction_id: UUID | null
  product_id: UUID | null
  product_name: string
  product_sku: string | null
  unit_price: number
  cost_price: number | null
  quantity: number
  subtotal: number
  selected_variants: Record<string, unknown> | unknown[] | null
  discount_applied: DiscountAppliedJson | null
  notes: string | null
  status: TransactionItemStatus | null
}

// ============================================================
// SUBSCRIPTION, NOTIFICATION & MISC TABLES
// ============================================================

/** public.subscription_plans */
export interface SubscriptionPlan {
  id: UUID
  slug: string
  name: string
  description: string | null
  price: number
  max_outlets: number
  max_transactions: number
  duration_days: number | null
  billing_period: string | null
  google_play_product_id: string | null
  features: Record<string, unknown>
  created_at: ISODateString | null
}

/** public.plan_features */
export interface PlanFeature {
  id: UUID
  plan_id: UUID
  title: string
  sort_order: number | null
  created_at: ISODateString | null
}

/** public.subscriptions */
export interface Subscription {
  id: UUID
  store_id: UUID | null
  plan_id: UUID | null
  status: SubscriptionStatus
  start_date: ISODateString | null
  end_date: ISODateString | null
  created_at: ISODateString | null
  updated_at: ISODateString | null
}

/** public.subscription_history */
export interface SubscriptionHistory {
  id: UUID
  store_id: UUID | null
  plan_id: UUID | null
  amount: number
  status: string
  payload: Record<string, unknown> | null
  created_at: ISODateString | null
}

/** public.notifications */
export interface Notification {
  id: UUID
  store_id: UUID | null
  user_id: UUID | null
  type: string
  title: string
  message: string
  image_url: string | null
  metadata: Record<string, unknown> | null
  is_read: boolean | null
  created_at: ISODateString | null
}

/** public.app_configs */
export interface AppConfig {
  key: string
  value: string
  description: string | null
  updated_at: ISODateString | null
}

/** public.classifications */
export interface Classification {
  id: UUID
  user_id: UUID | null
  result: string
  confidence: number
  image_url: string | null
  status: string | null
  created_at: ISODateString | null
}

/** public.download_waitlist */
export interface DownloadWaitlist {
  id: UUID
  email: string
  source: string
  created_at: ISODateString
}

// ============================================================
// SUPABASE RPC SIGNATURES (utama)
// ============================================================

export interface JoinStoreByCodeArgs {
  p_code: string
}

export interface GetStoreByInviteCodeArgs {
  code: string
}

export interface GetStoreByInviteCodeResult {
  id: UUID
  name: string
}

export interface SyncPosTransactionArgs {
  p_transaction_id: UUID
  p_store_id: UUID
  p_cashier_id: UUID
  p_total_amount: number
  p_payment_method: PaymentMethod
  p_discount_total: number
  p_voucher_info: VoucherInfoJson
  p_table_id: UUID | null
  p_items: Record<string, unknown>[]
  p_status: TransactionStatus
  p_cash_paid: number
  p_change_amount: number
}

export interface CompletePendingTransactionArgs {
  p_transaction_id: UUID
  p_payment_method: PaymentMethod
  p_cash_paid: number
  p_change_amount: number
}

export interface GetAnalyticsArgs {
  p_store_id: UUID
  p_date_from?: ISODateString | null
  p_date_to?: ISODateString | null
  p_bucket?: "hour" | "day" | "week" | "month"
  p_tz_offset_minutes?: number
}

export interface GetTransactionSummaryArgs {
  p_store_id: UUID
  p_date_from?: ISODateString | null
  p_date_to?: ISODateString | null
  p_status?: TransactionStatus | null
}

export interface TransactionSummaryResult {
  total_revenue: number
  transaction_count: number
}

// ============================================================
// DATABASE TYPE MAP (kompatibel untuk @supabase/supabase-js)
// ============================================================

export interface SupabasePublicTables {
  app_configs: AppConfig
  categories: Category
  classifications: Classification
  customers: Customer
  discounts: Discount
  download_waitlist: DownloadWaitlist
  notifications: Notification
  plan_features: PlanFeature
  product_categories: ProductCategory
  products: Product
  profiles: Profile
  reservations: Reservation
  stock_history: StockHistory
  store_members: StoreMember
  stores: Store
  subscription_history: SubscriptionHistory
  subscription_plans: SubscriptionPlan
  subscriptions: Subscription
  tables: DiningTable
  transaction_items: TransactionItem
  transactions: Transaction
  user_fcm_tokens: UserFcmToken
  users: AppUser
  vouchers: Voucher
}
