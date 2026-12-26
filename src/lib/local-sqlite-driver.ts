/**
 * Driver SQLite fisik untuk Tauri v2 (Desktop & Android)
 * menggunakan @tauri-apps/plugin-sql -> file: sqlite:tauri_pos.db
 */

import Database from "@tauri-apps/plugin-sql"
import schemaSql from "../../src-tauri/sql/001_initial_schema.sql?raw"
import { isTauriRuntime } from "@/lib/local-db"
import {
  type Category,
  type Customer,
  type Product,
  type StockHistory,
  type Store,
  type Transaction,
  type TransactionItem,
  type UUID,
} from "@/types/database"

const SQLITE_DB_URL = "sqlite:tauri_pos.db"

let dbPromise: Promise<Database> | null = null
let schemaInitialized = false

export async function getSqliteDb(): Promise<Database | null> {
  if (!isTauriRuntime()) return null
  if (!dbPromise) {
    dbPromise = Database.load(SQLITE_DB_URL)
  }
  const db = await dbPromise
  if (!schemaInitialized) {
    schemaInitialized = true
    const statements = schemaSql
      .split(";")
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !s.startsWith("--"))
    for (const stmt of statements) {
      await db.execute(stmt)
    }
  }
  return db
}

export async function sqliteUpsertStore(store: Store): Promise<void> {
  const db = await getSqliteDb()
  if (!db) return
  await db.execute(
    `INSERT INTO stores (id, owner_id, name, address, phone, email, business_type, country, province, city, is_public, invite_code, logo_url, settings_json, created_at, deleted_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
     ON CONFLICT(id) DO UPDATE SET
       name=excluded.name, address=excluded.address, phone=excluded.phone,
       business_type=excluded.business_type, province=excluded.province, city=excluded.city,
       logo_url=excluded.logo_url, settings_json=excluded.settings_json, deleted_at=excluded.deleted_at`,
    [
      store.id,
      store.owner_id,
      store.name,
      store.address,
      store.phone,
      store.email,
      store.business_type,
      store.country ?? "Indonesia",
      store.province,
      store.city,
      store.is_public ? 1 : 0,
      store.invite_code,
      store.logo_url,
      JSON.stringify(store.settings ?? {}),
      store.created_at ?? new Date().toISOString(),
      store.deleted_at,
    ]
  )
}

export async function sqliteListStores(): Promise<Store[] | null> {
  const db = await getSqliteDb()
  if (!db) return null
  const rows = await db.select<Record<string, unknown>[]>(
    `SELECT * FROM stores WHERE deleted_at IS NULL ORDER BY created_at ASC`
  )
  return rows.map((r) => ({
    id: String(r.id),
    owner_id: (r.owner_id as string | null) ?? null,
    name: String(r.name),
    address: (r.address as string | null) ?? null,
    phone: (r.phone as string | null) ?? null,
    email: (r.email as string | null) ?? null,
    business_type: (r.business_type as string | null) ?? null,
    country: (r.country as string | null) ?? "Indonesia",
    province: (r.province as string | null) ?? null,
    city: (r.city as string | null) ?? null,
    is_public: Boolean(r.is_public),
    invite_code: (r.invite_code as string | null) ?? null,
    logo_url: (r.logo_url as string | null) ?? null,
    settings: r.settings_json ? JSON.parse(String(r.settings_json)) : {},
    created_at: (r.created_at as string | null) ?? null,
    deleted_at: (r.deleted_at as string | null) ?? null,
  }))
}

export async function sqliteListCategories(
  storeId: UUID
): Promise<Category[] | null> {
  const db = await getSqliteDb()
  if (!db) return null
  return db.select<Category[]>(
    `SELECT id, store_id, name, created_at FROM categories WHERE store_id = $1 ORDER BY name ASC`,
    [storeId]
  )
}

export async function sqliteListProducts(
  storeId: UUID
): Promise<Product[] | null> {
  const db = await getSqliteDb()
  if (!db) return null
  const rows = await db.select<Record<string, unknown>[]>(
    `SELECT * FROM products WHERE store_id = $1 AND deleted_at IS NULL ORDER BY name ASC`,
    [storeId]
  )
  return rows.map((r) => ({
    id: String(r.id),
    store_id: (r.store_id as string | null) ?? null,
    category_id: (r.category_id as string | null) ?? null,
    category: (r.category as string | null) ?? null,
    discount_id: (r.discount_id as string | null) ?? null,
    name: String(r.name),
    description: (r.description as string | null) ?? null,
    price: Number(r.price),
    modal_price: null,
    cost_price: Number(r.cost_price ?? 0),
    image_url: (r.image_url as string | null) ?? null,
    stock_quantity: Number(r.stock_quantity ?? 0),
    min_stock_level: Number(r.min_stock_level ?? 0),
    is_infinite_stock: Boolean(r.is_infinite_stock),
    sku: (r.sku as string | null) ?? null,
    barcode: (r.barcode as string | null) ?? null,
    variants: r.variants_json ? JSON.parse(String(r.variants_json)) : [],
    discount_applied: r.discount_applied_json
      ? JSON.parse(String(r.discount_applied_json))
      : null,
    preparation_area:
      r.preparation_area === "Bar" ? "Bar" : "Kitchen",
    created_at: (r.created_at as string | null) ?? null,
    updated_at: (r.updated_at as string | null) ?? null,
    deleted_at: (r.deleted_at as string | null) ?? null,
  }))
}

export async function sqliteSaveTransaction(
  tx: Transaction,
  items: TransactionItem[]
): Promise<boolean> {
  const db = await getSqliteDb()
  if (!db) return false
  await db.execute(
    `INSERT OR REPLACE INTO transactions
      (id, local_id, store_id, cashier_id, table_id, customer_id, total_amount, discount_total, voucher_info_json, payment_method, cash_paid, change_amount, status, notes, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
    [
      tx.id,
      tx.local_id,
      tx.store_id,
      tx.cashier_id,
      tx.table_id,
      tx.customer_id,
      tx.total_amount,
      tx.discount_total ?? 0,
      JSON.stringify(tx.voucher_info ?? {}),
      tx.payment_method,
      tx.cash_paid ?? 0,
      tx.change_amount ?? 0,
      tx.status ?? "Berhasil",
      tx.notes,
      tx.created_at ?? new Date().toISOString(),
    ]
  )
  for (const item of items) {
    await db.execute(
      `INSERT OR REPLACE INTO transaction_items
        (id, transaction_id, product_id, product_name, product_sku, unit_price, cost_price, quantity, subtotal, selected_variants_json, discount_applied_json, notes, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [
        item.id,
        tx.id,
        item.product_id,
        item.product_name,
        item.product_sku,
        item.unit_price,
        item.cost_price ?? 0,
        item.quantity,
        item.subtotal,
        item.selected_variants ? JSON.stringify(item.selected_variants) : null,
        item.discount_applied ? JSON.stringify(item.discount_applied) : null,
        item.notes,
        item.status ?? "Pending",
      ]
    )
  }
  return true
}

export async function sqliteListTransactions(
  storeId: UUID
): Promise<Transaction[] | null> {
  const db = await getSqliteDb()
  if (!db) return null
  const rows = await db.select<Record<string, unknown>[]>(
    `SELECT * FROM transactions WHERE store_id = $1 ORDER BY created_at DESC`,
    [storeId]
  )
  return rows.map((r) => ({
    id: String(r.id),
    local_id: (r.local_id as string | null) ?? null,
    store_id: (r.store_id as string | null) ?? null,
    cashier_id: (r.cashier_id as string | null) ?? null,
    table_id: (r.table_id as string | null) ?? null,
    customer_id: (r.customer_id as string | null) ?? null,
    total_amount: Number(r.total_amount),
    discount_total: Number(r.discount_total ?? 0),
    voucher_info: r.voucher_info_json
      ? JSON.parse(String(r.voucher_info_json))
      : {},
    payment_method:
      (r.payment_method as Transaction["payment_method"]) ?? "Tunai",
    cash_paid: Number(r.cash_paid ?? 0),
    change_amount: Number(r.change_amount ?? 0),
    status: (r.status as Transaction["status"]) ?? "Berhasil",
    notes: (r.notes as string | null) ?? null,
    created_at: (r.created_at as string | null) ?? null,
  }))
}

export async function sqliteListStockHistory(
  storeId: UUID
): Promise<StockHistory[] | null> {
  const db = await getSqliteDb()
  if (!db) return null
  return db.select<StockHistory[]>(
    `SELECT id, store_id, product_id, product_name, change_type, quantity_change, old_stock, new_stock, reference_id, cashier_id, created_at
     FROM stock_history WHERE store_id = $1 ORDER BY created_at DESC`,
    [storeId]
  )
}

export async function sqliteListCustomers(
  storeId: UUID
): Promise<Customer[] | null> {
  const db = await getSqliteDb()
  if (!db) return null
  return db.select<Customer[]>(
    `SELECT * FROM customers WHERE store_id = $1 ORDER BY name ASC`,
    [storeId]
  )
}
