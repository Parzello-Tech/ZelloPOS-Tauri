/**
 * Driver SQLite fisik untuk Tauri v2 (Desktop & Android)
 * menggunakan @tauri-apps/plugin-sql -> file: sqlite:tauri_pos.db
 */

import { invoke } from "@tauri-apps/api/core"
import Database from "@tauri-apps/plugin-sql"
import schemaSql from "../../src-tauri/sql/001_initial_schema.sql?raw"
import {
  isTauriRuntime,
  type LocalShiftRow,
  type SyncQueueRow,
  type SyncQueueStatus,
} from "@/lib/local-db"
import {
  type AppUser,
  type Category,
  type Customer,
  type DiningTable,
  type Discount,
  type Product,
  type Reservation,
  type StockHistory,
  type Store,
  type Transaction,
  type TransactionItem,
  type UUID,
  type Voucher,
} from "@/types/database"

const SQLITE_DB_URL = "sqlite:tauri_pos.db"

let dbPromise: Promise<Database> | null = null
let schemaInitPromise: Promise<void> | null = null

/**
 * Hapus komentar SQL `-- ...` sebelum memecah statement dengan `;`
 * agar blok komentar header tidak membuat CREATE TABLE / PRAGMA terbuang.
 */
function splitSqlStatements(sql: string): string[] {
  const withoutComments = sql
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim()
      if (trimmed.startsWith("--")) return ""
      // Hanya strip inline comment `--` di luar string literal tunggal
      let inSingleQuote = false
      for (let i = 0; i < line.length - 1; i++) {
        const ch = line[i]
        if (ch === "'") {
          inSingleQuote = !inSingleQuote
        } else if (!inSingleQuote && ch === "-" && line[i + 1] === "-") {
          return line.slice(0, i)
        }
      }
      return line
    })
    .join("\n")

  return withoutComments
    .split(";")
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (raw == null || raw === "") return fallback
  try {
    return JSON.parse(String(raw)) as T
  } catch {
    return fallback
  }
}

async function ensureStoreRowExists(db: Database, storeId: string): Promise<void> {
  if (!storeId) return
  try {
    await db.execute(
      `INSERT OR IGNORE INTO stores (id, name, country, created_at)
       VALUES ($1, $2, 'Indonesia', $3)`,
      [storeId, "Outlet", new Date().toISOString()]
    )
  } catch (err) {
    console.error("[sqlite] ensureStoreRowExists gagal:", storeId, err)
  }
}

async function ensureColumnExists(
  db: Database,
  table: string,
  column: string,
  definition: string
): Promise<void> {
  try {
    const cols = await db.select<{ name: string }[]>(`PRAGMA table_info(${table})`)
    if (cols.length > 0 && !cols.some((c) => c.name === column)) {
      await db.execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
    }
  } catch (err) {
    console.error(`[sqlite] ensureColumnExists ${table}.${column} gagal:`, err)
  }
}

export async function getSqliteDb(): Promise<Database | null> {
  if (!isTauriRuntime()) return null
  if (!dbPromise) {
    dbPromise = Database.load(SQLITE_DB_URL)
  }
  const db = await dbPromise
  if (!schemaInitPromise) {
    schemaInitPromise = (async () => {
      const statements = splitSqlStatements(schemaSql)
      for (const stmt of statements) {
        try {
          await db.execute(stmt)
        } catch (err) {
          console.error("[sqlite] Gagal menjalankan statement DDL:", stmt.slice(0, 120), err)
        }
      }
      // Migrasi aman untuk database lama yang sudah terbuat sebelum kolom baru ditambahkan
      await ensureColumnExists(db, "stock_history", "local_note", "TEXT")
      await ensureColumnExists(db, "stores", "synced_at", "TEXT")
      await ensureColumnExists(db, "categories", "synced_at", "TEXT")
      await ensureColumnExists(db, "products", "synced_at", "TEXT")
      await ensureColumnExists(db, "transactions", "synced_at", "TEXT")
      await ensureColumnExists(db, "transactions", "tax_amount", "REAL DEFAULT 0")
      await ensureColumnExists(db, "transactions", "tax_rate", "REAL DEFAULT 0")
      await ensureColumnExists(db, "transactions", "tax_mode", "TEXT DEFAULT 'exclusive'")
      await ensureColumnExists(db, "transactions", "transfer_proof_url", "TEXT")
    })()
  }
  await schemaInitPromise
  return db
}

export async function sqliteCountStoreRows(
  storeId: UUID
): Promise<{
  hasStore: boolean
  categories: number
  products: number
  transactions: number
  stockHistory: number
} | null> {
  const db = await getSqliteDb()
  if (!db) return null
  const [storeRows, catRows, prodRows, txRows, stockRows] = await Promise.all([
    db.select<{ cnt: number }[]>(`SELECT COUNT(*) AS cnt FROM stores WHERE id = $1`, [storeId]),
    db.select<{ cnt: number }[]>(`SELECT COUNT(*) AS cnt FROM categories WHERE store_id = $1`, [storeId]),
    db.select<{ cnt: number }[]>(`SELECT COUNT(*) AS cnt FROM products WHERE store_id = $1 AND deleted_at IS NULL`, [storeId]),
    db.select<{ cnt: number }[]>(`SELECT COUNT(*) AS cnt FROM transactions WHERE store_id = $1`, [storeId]),
    db.select<{ cnt: number }[]>(`SELECT COUNT(*) AS cnt FROM stock_history WHERE store_id = $1`, [storeId]),
  ])
  return {
    hasStore: Number(storeRows[0]?.cnt ?? 0) > 0,
    categories: Number(catRows[0]?.cnt ?? 0),
    products: Number(prodRows[0]?.cnt ?? 0),
    transactions: Number(txRows[0]?.cnt ?? 0),
    stockHistory: Number(stockRows[0]?.cnt ?? 0),
  }
}

// =============================================================================
// LOCAL SETTINGS (key-value cache persisten di SQLite)
// =============================================================================

export async function sqliteLoadAllLocalSettings(): Promise<Record<string, string> | null> {
  const db = await getSqliteDb()
  if (!db) return null
  const rows = await db.select<{ key: string; value_json: string }[]>(
    `SELECT key, value_json FROM local_settings`
  )
  const map: Record<string, string> = {}
  for (const r of rows) {
    map[r.key] = r.value_json
  }
  return map
}

export async function sqliteSetLocalSetting(
  key: string,
  valueJson: string
): Promise<boolean> {
  const db = await getSqliteDb()
  if (!db) return false
  await db.execute(
    `INSERT INTO local_settings (key, value_json, updated_at)
     VALUES ($1, $2, $3)
     ON CONFLICT(key) DO UPDATE SET
       value_json = excluded.value_json,
       updated_at = excluded.updated_at`,
    [key, valueJson, new Date().toISOString()]
  )
  return true
}

export async function sqliteDeleteLocalSetting(key: string): Promise<boolean> {
  const db = await getSqliteDb()
  if (!db) return false
  await db.execute(`DELETE FROM local_settings WHERE key = $1`, [key])
  return true
}

// =============================================================================
// STORES
// =============================================================================

export async function sqliteUpsertStore(store: Store): Promise<void> {
  const db = await getSqliteDb()
  if (!db) return
  await db.execute(
    `INSERT INTO stores (id, owner_id, name, address, phone, email, business_type, country, province, city, is_public, invite_code, logo_url, settings_json, created_at, deleted_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
     ON CONFLICT(id) DO UPDATE SET
       owner_id = COALESCE(excluded.owner_id, stores.owner_id),
       name = excluded.name,
       address = excluded.address,
       phone = excluded.phone,
       email = COALESCE(excluded.email, stores.email),
       business_type = excluded.business_type,
       province = excluded.province,
       city = excluded.city,
       invite_code = COALESCE(excluded.invite_code, stores.invite_code),
       logo_url = excluded.logo_url,
       settings_json = excluded.settings_json,
       deleted_at = excluded.deleted_at`,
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

export async function sqliteDeleteStore(storeId: UUID): Promise<boolean> {
  const db = await getSqliteDb()
  if (!db) return false
  await db.execute(
    `UPDATE stores SET deleted_at = $1 WHERE id = $2`,
    [new Date().toISOString(), storeId]
  )
  return true
}

// =============================================================================
// USERS & STORE MEMBERS
// =============================================================================

export interface RawStoreMemberRow {
  id: string
  user_id: string
  store_id: string
  role: "Owner" | "Karyawan" | "Pelanggan"
  status?: "active" | "pending" | null
  created_at?: string | null
  user?: {
    id: string
    full_name?: string | null
    email?: string | null
    role?: string | null
    created_at?: string | null
  } | null
}

export async function sqliteReplaceStoreMembers(
  storeId: UUID,
  members: RawStoreMemberRow[]
): Promise<boolean> {
  const db = await getSqliteDb()
  if (!db) return false
  await ensureStoreRowExists(db, storeId)
  const now = new Date().toISOString()

  for (const m of members) {
    const email = m.user?.email?.trim() || `${m.user_id}@local.invalid`
    const fullName =
      m.user?.full_name?.trim() ||
      (m.user?.email ? m.user.email.split("@")[0] : "Staf")
    const userRole =
      m.role === "Owner" || m.role === "Pelanggan" ? m.role : "Karyawan"

    await db.execute(
      `INSERT INTO users (id, store_id, full_name, email, role, is_active, created_at, synced_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT(id) DO UPDATE SET
         full_name = excluded.full_name,
         email = excluded.email,
         role = excluded.role,
         synced_at = excluded.synced_at`,
      [m.user_id, storeId, fullName, email, userRole, 1, m.user?.created_at ?? now, now]
    )

    await db.execute(
      `INSERT INTO store_members (id, user_id, store_id, role, status, created_at)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT(store_id, user_id) DO UPDATE SET
         id = excluded.id,
         role = excluded.role,
         status = excluded.status`,
      [m.id, m.user_id, storeId, userRole, m.status ?? "active", m.created_at ?? now]
    )
  }

  const keepIds = new Set(members.map((m) => m.id))
  const existing = await db.select<{ id: string }[]>(
    `SELECT id FROM store_members WHERE store_id = $1`,
    [storeId]
  )
  for (const row of existing) {
    if (!keepIds.has(row.id)) {
      await db.execute(`DELETE FROM store_members WHERE id = $1`, [row.id])
    }
  }
  return true
}

export async function sqliteListStoreMembers(
  storeId: UUID
): Promise<RawStoreMemberRow[] | null> {
  const db = await getSqliteDb()
  if (!db) return null
  const rows = await db.select<Record<string, unknown>[]>(
    `SELECT sm.id, sm.user_id, sm.store_id, sm.role, sm.status, sm.created_at,
            u.full_name, u.email, u.role AS user_role, u.created_at AS user_created_at
     FROM store_members sm
     LEFT JOIN users u ON u.id = sm.user_id
     WHERE sm.store_id = $1
     ORDER BY sm.created_at ASC`,
    [storeId]
  )
  return rows.map((r) => ({
    id: String(r.id),
    user_id: String(r.user_id),
    store_id: String(r.store_id),
    role: (r.role === "Owner" || r.role === "Pelanggan" ? r.role : "Karyawan"),
    status: r.status === "pending" ? "pending" : "active",
    created_at: (r.created_at as string | null) ?? null,
    user: {
      id: String(r.user_id),
      full_name: (r.full_name as string | null) ?? null,
      email: (r.email as string | null) ?? null,
      role: (r.user_role as string | null) ?? null,
      created_at: (r.user_created_at as string | null) ?? null,
    },
  }))
}

export async function sqliteUpsertUser(user: AppUser): Promise<boolean> {
  const db = await getSqliteDb()
  if (!db) return false
  await db.execute(
    `INSERT INTO users (id, store_id, full_name, email, role, is_admin, created_at, synced_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT(id) DO UPDATE SET
       store_id = excluded.store_id,
       full_name = excluded.full_name,
       email = excluded.email,
       role = excluded.role,
       synced_at = excluded.synced_at`,
    [
      user.id,
      user.store_id,
      user.full_name,
      user.email,
      user.role ?? "Karyawan",
      user.is_admin ? 1 : 0,
      user.created_at ?? new Date().toISOString(),
      new Date().toISOString(),
    ]
  )
  return true
}

// =============================================================================
// CATEGORIES
// =============================================================================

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

export async function sqliteReplaceCategories(
  storeId: UUID,
  categories: Category[]
): Promise<void> {
  const db = await getSqliteDb()
  if (!db) return
  await ensureStoreRowExists(db, storeId)
  const now = new Date().toISOString()
  for (const cat of categories) {
    await db.execute(
      `INSERT INTO categories (id, store_id, name, created_at, synced_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT(id) DO UPDATE SET
         store_id = excluded.store_id,
         name = excluded.name,
         synced_at = excluded.synced_at`,
      [cat.id, storeId, cat.name, cat.created_at ?? now, now]
    )
  }
  const keepIds = new Set(categories.map((c) => c.id))
  const existing = await db.select<{ id: string }[]>(
    `SELECT id FROM categories WHERE store_id = $1`,
    [storeId]
  )
  for (const row of existing) {
    if (!keepIds.has(row.id)) {
      await db.execute(`DELETE FROM categories WHERE id = $1`, [row.id])
    }
  }
}

// =============================================================================
// PRODUCTS
// =============================================================================

function mapProductRow(r: Record<string, unknown>): Product {
  const joinedName =
    typeof r.joined_category_name === "string" && r.joined_category_name.trim()
      ? r.joined_category_name.trim()
      : null
  const rawCat =
    typeof r.category === "string" && r.category.trim()
      ? r.category.trim()
      : null
  const resolvedCategory =
    joinedName ?? (rawCat && rawCat !== "Umum" ? rawCat : rawCat)

  return {
    id: String(r.id),
    store_id: (r.store_id as string | null) ?? null,
    category_id: (r.category_id as string | null) ?? null,
    category: resolvedCategory,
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
    variants: safeJsonParse(r.variants_json, []),
    discount_applied: safeJsonParse(r.discount_applied_json, null),
    preparation_area: r.preparation_area === "Bar" ? "Bar" : "Kitchen",
    created_at: (r.created_at as string | null) ?? null,
    updated_at: (r.updated_at as string | null) ?? null,
    deleted_at: (r.deleted_at as string | null) ?? null,
  }
}

export async function sqliteListProducts(
  storeId: UUID
): Promise<Product[] | null> {
  const db = await getSqliteDb()
  if (!db) return null
  const rows = await db.select<Record<string, unknown>[]>(
    `SELECT p.*, c.name AS joined_category_name
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE p.store_id = $1 AND p.deleted_at IS NULL
     ORDER BY p.name ASC`,
    [storeId]
  )
  return rows.map(mapProductRow)
}

export async function sqliteUpsertProduct(product: Product): Promise<boolean> {
  const db = await getSqliteDb()
  if (!db || !product.store_id) return false
  await ensureStoreRowExists(db, product.store_id)
  const now = new Date().toISOString()

  let safeCategoryId: string | null = null
  if (product.category_id) {
    const found = await db.select<{ id: string }[]>(
      `SELECT id FROM categories WHERE id = $1 AND store_id = $2`,
      [product.category_id, product.store_id]
    )
    if (found.length > 0) safeCategoryId = product.category_id
  }

  let safeDiscountId: string | null = null
  if (product.discount_id) {
    const found = await db.select<{ id: string }[]>(
      `SELECT id FROM discounts WHERE id = $1 AND store_id = $2`,
      [product.discount_id, product.store_id]
    )
    if (found.length > 0) safeDiscountId = product.discount_id
  }

  await db.execute(
    `INSERT INTO products (
       id, store_id, category_id, category, discount_id, name, description,
       price, cost_price, image_url, stock_quantity, min_stock_level,
       is_infinite_stock, sku, barcode, variants_json, discount_applied_json,
       preparation_area, created_at, updated_at, deleted_at, synced_at
     ) VALUES (
       $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22
     )
     ON CONFLICT(id) DO UPDATE SET
       store_id = excluded.store_id,
       category_id = excluded.category_id,
       category = excluded.category,
       discount_id = excluded.discount_id,
       name = excluded.name,
       description = excluded.description,
       price = excluded.price,
       cost_price = excluded.cost_price,
       image_url = excluded.image_url,
       stock_quantity = excluded.stock_quantity,
       min_stock_level = excluded.min_stock_level,
       is_infinite_stock = excluded.is_infinite_stock,
       sku = excluded.sku,
       barcode = excluded.barcode,
       variants_json = excluded.variants_json,
       discount_applied_json = excluded.discount_applied_json,
       preparation_area = excluded.preparation_area,
       updated_at = excluded.updated_at,
       deleted_at = excluded.deleted_at,
       synced_at = excluded.synced_at`,
    [
      product.id,
      product.store_id,
      safeCategoryId,
      product.category ?? "Umum",
      safeDiscountId,
      product.name,
      product.description ?? null,
      Number(product.price ?? 0),
      Number(product.cost_price ?? 0),
      product.image_url ?? null,
      Number(product.stock_quantity ?? 0),
      Number(product.min_stock_level ?? 0),
      product.is_infinite_stock ? 1 : 0,
      product.sku ?? null,
      product.barcode ?? null,
      JSON.stringify(product.variants ?? []),
      product.discount_applied ? JSON.stringify(product.discount_applied) : null,
      product.preparation_area === "Bar" ? "Bar" : "Kitchen",
      product.created_at ?? now,
      product.updated_at ?? now,
      product.deleted_at ?? null,
      now,
    ]
  )
  return true
}

export async function sqliteDeleteProduct(productId: UUID): Promise<boolean> {
  const db = await getSqliteDb()
  if (!db) return false
  await db.execute(`DELETE FROM products WHERE id = $1`, [productId])
  return true
}

export async function sqliteReplaceProducts(
  storeId: UUID,
  products: Product[]
): Promise<void> {
  const db = await getSqliteDb()
  if (!db) return
  await ensureStoreRowExists(db, storeId)
  const now = new Date().toISOString()

  const catRows = await db.select<{ id: string }[]>(
    `SELECT id FROM categories WHERE store_id = $1`,
    [storeId]
  )
  const validCategoryIds = new Set(catRows.map((c) => c.id))

  const discRows = await db.select<{ id: string }[]>(
    `SELECT id FROM discounts WHERE store_id = $1`,
    [storeId]
  )
  const validDiscountIds = new Set(discRows.map((d) => d.id))

  for (const p of products) {
    const safeCategoryId =
      p.category_id && validCategoryIds.has(p.category_id)
        ? p.category_id
        : null
    const safeDiscountId =
      p.discount_id && validDiscountIds.has(p.discount_id)
        ? p.discount_id
        : null

    await db.execute(
      `INSERT INTO products (
         id, store_id, category_id, category, discount_id, name, description,
         price, cost_price, image_url, stock_quantity, min_stock_level,
         is_infinite_stock, sku, barcode, variants_json, discount_applied_json,
         preparation_area, created_at, updated_at, deleted_at, synced_at
       ) VALUES (
         $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22
       )
       ON CONFLICT(id) DO UPDATE SET
         store_id = excluded.store_id,
         category_id = excluded.category_id,
         category = excluded.category,
         discount_id = excluded.discount_id,
         name = excluded.name,
         description = excluded.description,
         price = excluded.price,
         cost_price = excluded.cost_price,
         image_url = excluded.image_url,
         stock_quantity = excluded.stock_quantity,
         min_stock_level = excluded.min_stock_level,
         is_infinite_stock = excluded.is_infinite_stock,
         sku = excluded.sku,
         barcode = excluded.barcode,
         variants_json = excluded.variants_json,
         discount_applied_json = excluded.discount_applied_json,
         preparation_area = excluded.preparation_area,
         updated_at = excluded.updated_at,
         deleted_at = excluded.deleted_at,
         synced_at = excluded.synced_at`,
      [
        p.id,
        storeId,
        safeCategoryId,
        p.category ?? "Umum",
        safeDiscountId,
        p.name,
        p.description ?? null,
        Number(p.price ?? 0),
        Number(p.cost_price ?? 0),
        p.image_url ?? null,
        Number(p.stock_quantity ?? 0),
        Number(p.min_stock_level ?? 0),
        p.is_infinite_stock ? 1 : 0,
        p.sku ?? null,
        p.barcode ?? null,
        JSON.stringify(p.variants ?? []),
        p.discount_applied ? JSON.stringify(p.discount_applied) : null,
        p.preparation_area === "Bar" ? "Bar" : "Kitchen",
        p.created_at ?? now,
        p.updated_at ?? now,
        p.deleted_at ?? null,
        now,
      ]
    )
  }

  const keepIds = new Set(products.map((p) => p.id))
  const existing = await db.select<{ id: string }[]>(
    `SELECT id FROM products WHERE store_id = $1`,
    [storeId]
  )
  for (const row of existing) {
    if (!keepIds.has(row.id)) {
      await db.execute(`DELETE FROM products WHERE id = $1`, [row.id])
    }
  }
}

// =============================================================================
// STOCK HISTORY
// =============================================================================

export async function sqliteInsertStockHistory(
  entry: StockHistory & { local_note?: string | null }
): Promise<boolean> {
  const db = await getSqliteDb()
  if (!db) return false
  await ensureStoreRowExists(db, entry.store_id)
  const now = new Date().toISOString()

  let safeProductId: string | null = null
  if (entry.product_id) {
    const found = await db.select<{ id: string }[]>(
      `SELECT id FROM products WHERE id = $1`,
      [entry.product_id]
    )
    if (found.length > 0) safeProductId = entry.product_id
  }

  let safeCashierId: string | null = null
  if (entry.cashier_id) {
    const found = await db.select<{ id: string }[]>(
      `SELECT id FROM users WHERE id = $1`,
      [entry.cashier_id]
    )
    if (found.length > 0) safeCashierId = entry.cashier_id
  }

  await db.execute(
    `INSERT INTO stock_history (
       id, store_id, product_id, product_name, change_type,
       quantity_change, old_stock, new_stock, reference_id, cashier_id,
       local_note, created_at, synced_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
     ON CONFLICT(id) DO UPDATE SET
       product_name = excluded.product_name,
       change_type = excluded.change_type,
       quantity_change = excluded.quantity_change,
       old_stock = excluded.old_stock,
       new_stock = excluded.new_stock,
       reference_id = COALESCE(excluded.reference_id, stock_history.reference_id),
       cashier_id = COALESCE(excluded.cashier_id, stock_history.cashier_id),
       local_note = COALESCE(excluded.local_note, stock_history.local_note),
       synced_at = excluded.synced_at`,
    [
      entry.id,
      entry.store_id,
      safeProductId,
      entry.product_name,
      entry.change_type,
      Number(entry.quantity_change ?? 0),
      Number(entry.old_stock ?? 0),
      Number(entry.new_stock ?? 0),
      entry.reference_id ?? null,
      safeCashierId,
      entry.local_note ?? null,
      entry.created_at ?? now,
      now,
    ]
  )
  return true
}

export async function sqliteReplaceStockHistory(
  storeId: UUID,
  entries: StockHistory[]
): Promise<void> {
  const db = await getSqliteDb()
  if (!db) return
  for (const s of entries) {
    await sqliteInsertStockHistory({ ...s, store_id: storeId })
  }
}

export async function sqliteListStockHistory(
  storeId: UUID
): Promise<StockHistory[] | null> {
  const db = await getSqliteDb()
  if (!db) return null
  return db.select<StockHistory[]>(
    `SELECT id, store_id, product_id, product_name, change_type, quantity_change, old_stock, new_stock, reference_id, cashier_id, local_note, created_at
     FROM stock_history WHERE store_id = $1 ORDER BY created_at DESC`,
    [storeId]
  )
}

// =============================================================================
// TRANSACTIONS & ITEMS
// =============================================================================

export async function sqliteSaveTransaction(
  tx: Transaction,
  items: TransactionItem[]
): Promise<boolean> {
  return sqliteBulkSaveTransactions(tx.store_id ?? "", [{ transaction: tx, items }])
}

/**
 * Simpan banyak transaksi sekaligus dengan 1x cache lookup Foreign Key per batch
 * sehingga proses bulk backfill ribuan transaksi berjalan jauh lebih cepat.
 */
export async function sqliteBulkSaveTransactions(
  storeId: UUID,
  batch: { transaction: Transaction; items: TransactionItem[] }[]
): Promise<boolean> {
  if (batch.length === 0) return true
  const db = await getSqliteDb()
  if (!db) return false

  const targetStoreId = storeId || batch[0]?.transaction.store_id || ""
  if (targetStoreId) {
    await ensureStoreRowExists(db, targetStoreId)
  }

  // Jalur cepat native Rust: 1 transaksi atomik SQLite (10–30x lebih cepat untuk bulk ratusan–ribuan baris)
  if (isTauriRuntime() && batch.length >= 2) {
    try {
      await invoke("bulk_save_transactions", {
        storeId: targetStoreId,
        batch,
      })
      return true
    } catch (err) {
      console.warn(
        "[local-sqlite-driver] bulk_save_transactions native gagal, fallback ke JS:",
        err
      )
    }
  }

  // Ambil daftar FK valid SEKALI per batch (bukan N kali per row)
  const [userRows, tableRows, customerRows, productRows] = await Promise.all([
    db.select<{ id: string }[]>(`SELECT id FROM users`),
    targetStoreId
      ? db.select<{ id: string }[]>(`SELECT id FROM dining_tables WHERE store_id = $1`, [targetStoreId])
      : db.select<{ id: string }[]>(`SELECT id FROM dining_tables`),
    targetStoreId
      ? db.select<{ id: string }[]>(`SELECT id FROM customers WHERE store_id = $1`, [targetStoreId])
      : db.select<{ id: string }[]>(`SELECT id FROM customers`),
    targetStoreId
      ? db.select<{ id: string }[]>(`SELECT id FROM products WHERE store_id = $1`, [targetStoreId])
      : db.select<{ id: string }[]>(`SELECT id FROM products`),
  ])

  const validUserIds = new Set(userRows.map((r) => r.id))
  const validTableIds = new Set(tableRows.map((r) => r.id))
  const validCustomerIds = new Set(customerRows.map((r) => r.id))
  const validProductIds = new Set(productRows.map((r) => r.id))

  for (const { transaction: tx, items } of batch) {
    const safeCashierId =
      tx.cashier_id && validUserIds.has(tx.cashier_id) ? tx.cashier_id : null
    const safeTableId =
      tx.table_id && validTableIds.has(tx.table_id) ? tx.table_id : null
    const safeCustomerId =
      tx.customer_id && validCustomerIds.has(tx.customer_id)
        ? tx.customer_id
        : null

    const voucherObj = { ...(tx.voucher_info ?? {}) }
    if (tx.cashier_id && !safeCashierId) {
      voucherObj._cashier_id = tx.cashier_id
    }

    await db.execute(
      `INSERT OR REPLACE INTO transactions
        (id, local_id, store_id, cashier_id, table_id, customer_id, total_amount, discount_total, voucher_info_json, payment_method, cash_paid, change_amount, status, notes, tax_amount, tax_rate, tax_mode, transfer_proof_url, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
      [
        tx.id,
        tx.local_id,
        tx.store_id ?? targetStoreId,
        safeCashierId,
        safeTableId,
        safeCustomerId,
        tx.total_amount,
        tx.discount_total ?? 0,
        JSON.stringify(voucherObj),
        tx.payment_method,
        tx.cash_paid ?? 0,
        tx.change_amount ?? 0,
        tx.status ?? "Berhasil",
        tx.notes,
        tx.tax_amount ?? 0,
        tx.tax_rate ?? 0,
        tx.tax_mode ?? "exclusive",
        tx.transfer_proof_url ?? null,
        tx.created_at ?? new Date().toISOString(),
      ]
    )

    if (items.length > 0) {
      await db.execute(
        `DELETE FROM transaction_items WHERE transaction_id = $1`,
        [tx.id]
      )
      for (const item of items) {
        const safeProductId =
          item.product_id && validProductIds.has(item.product_id)
            ? item.product_id
            : null
        await db.execute(
          `INSERT OR REPLACE INTO transaction_items
            (id, transaction_id, product_id, product_name, product_sku, unit_price, cost_price, quantity, subtotal, selected_variants_json, discount_applied_json, notes, status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
          [
            item.id,
            tx.id,
            safeProductId,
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
    }
  }
  return true
}

export async function sqliteUpdateTransactionStatus(
  transactionId: UUID,
  status: Transaction["status"],
  notes?: string | null
): Promise<boolean> {
  const db = await getSqliteDb()
  if (!db) return false
  if (notes !== undefined) {
    await db.execute(
      `UPDATE transactions SET status = $1, notes = $2 WHERE id = $3`,
      [status, notes, transactionId]
    )
  } else {
    await db.execute(
      `UPDATE transactions SET status = $1 WHERE id = $2`,
      [status, transactionId]
    )
  }
  return true
}

export async function sqliteUpdateTransactionTransferProof(
  transactionId: UUID,
  transferProofUrl: string | null
): Promise<boolean> {
  const db = await getSqliteDb()
  if (!db) return false
  await db.execute(
    `UPDATE transactions SET transfer_proof_url = $1 WHERE id = $2`,
    [transferProofUrl, transactionId]
  )
  return true
}

function mapTransactionRow(r: Record<string, unknown>): Transaction {
  const voucher = safeJsonParse<Record<string, unknown>>(r.voucher_info_json, {})
  const fallbackCashier =
    typeof voucher._cashier_id === "string" ? voucher._cashier_id : null
  const { _cashier_id: _ignored, ...cleanVoucher } = voucher
  return {
    id: String(r.id),
    local_id: (r.local_id as string | null) ?? null,
    store_id: (r.store_id as string | null) ?? null,
    cashier_id: (r.cashier_id as string | null) ?? fallbackCashier,
    table_id: (r.table_id as string | null) ?? null,
    customer_id: (r.customer_id as string | null) ?? null,
    total_amount: Number(r.total_amount),
    discount_total: Number(r.discount_total ?? 0),
    voucher_info: cleanVoucher,
    payment_method:
      (r.payment_method as Transaction["payment_method"]) ?? "Tunai",
    cash_paid: Number(r.cash_paid ?? 0),
    change_amount: Number(r.change_amount ?? 0),
    status: (r.status as Transaction["status"]) ?? "Berhasil",
    notes: (r.notes as string | null) ?? null,
    tax_amount: Number(r.tax_amount ?? 0),
    tax_rate: Number(r.tax_rate ?? 0),
    tax_mode:
      r.tax_mode === "inclusive" || r.tax_mode === "exclusive"
        ? r.tax_mode
        : "exclusive",
    transfer_proof_url: (r.transfer_proof_url as string | null) ?? null,
    created_at: (r.created_at as string | null) ?? null,
  }
}

function mapTransactionItemRow(r: Record<string, unknown>): TransactionItem {
  return {
    id: String(r.id),
    transaction_id: (r.transaction_id as string | null) ?? null,
    product_id: (r.product_id as string | null) ?? null,
    product_name: String(r.product_name),
    product_sku: (r.product_sku as string | null) ?? null,
    unit_price: Number(r.unit_price),
    cost_price: Number(r.cost_price ?? 0),
    quantity: Number(r.quantity),
    subtotal: Number(r.subtotal),
    selected_variants: safeJsonParse(r.selected_variants_json, null),
    discount_applied: safeJsonParse(r.discount_applied_json, null),
    notes: (r.notes as string | null) ?? null,
    status: (r.status as TransactionItem["status"]) ?? "Pending",
  }
}

export async function sqliteListTransactions(
  storeId: UUID,
  options?: { limit?: number; offset?: number }
): Promise<Transaction[] | null> {
  const db = await getSqliteDb()
  if (!db) return null
  const limit = options?.limit
  const offset = options?.offset ?? 0
  const rows =
    typeof limit === "number" && limit > 0
      ? await db.select<Record<string, unknown>[]>(
          `SELECT * FROM transactions WHERE store_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
          [storeId, limit, Math.max(0, offset)]
        )
      : await db.select<Record<string, unknown>[]>(
          `SELECT * FROM transactions WHERE store_id = $1 ORDER BY created_at DESC`,
          [storeId]
        )
  return rows.map(mapTransactionRow)
}

export async function sqliteListTransactionItems(
  transactionId: UUID
): Promise<TransactionItem[] | null> {
  const db = await getSqliteDb()
  if (!db) return null
  const rows = await db.select<Record<string, unknown>[]>(
    `SELECT * FROM transaction_items WHERE transaction_id = $1`,
    [transactionId]
  )
  return rows.map(mapTransactionItemRow)
}

export async function sqliteListTransactionsWithItems(
  storeId: UUID,
  options?: { limit?: number; offset?: number }
): Promise<{ transaction: Transaction; items: TransactionItem[] }[] | null> {
  const db = await getSqliteDb()
  if (!db) return null
  const limit = options?.limit
  const offset = options?.offset ?? 0
  const txRows =
    typeof limit === "number" && limit > 0
      ? await db.select<Record<string, unknown>[]>(
          `SELECT * FROM transactions WHERE store_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
          [storeId, limit, Math.max(0, offset)]
        )
      : await db.select<Record<string, unknown>[]>(
          `SELECT * FROM transactions WHERE store_id = $1 ORDER BY created_at DESC`,
          [storeId]
        )
  if (txRows.length === 0) return []
  const itemRows =
    typeof limit === "number" && limit > 0
      ? await db.select<Record<string, unknown>[]>(
          `SELECT ti.*
           FROM transaction_items ti
           INNER JOIN (
             SELECT id FROM transactions
             WHERE store_id = $1
             ORDER BY created_at DESC
             LIMIT $2 OFFSET $3
           ) t ON t.id = ti.transaction_id`,
          [storeId, limit, Math.max(0, offset)]
        )
      : await db.select<Record<string, unknown>[]>(
          `SELECT ti.*
           FROM transaction_items ti
           INNER JOIN transactions t ON t.id = ti.transaction_id
           WHERE t.store_id = $1`,
          [storeId]
        )
  const itemsByTx = new Map<string, TransactionItem[]>()
  for (const raw of itemRows) {
    const item = mapTransactionItemRow(raw)
    if (!item.transaction_id) continue
    const arr = itemsByTx.get(item.transaction_id)
    if (arr) arr.push(item)
    else itemsByTx.set(item.transaction_id, [item])
  }
  return txRows.map((raw) => {
    const transaction = mapTransactionRow(raw)
    return {
      transaction,
      items: itemsByTx.get(transaction.id) ?? [],
    }
  })
}

// =============================================================================
// CUSTOMERS, DISCOUNTS, VOUCHERS, TABLES, RESERVATIONS
// =============================================================================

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

export async function sqliteReplaceCustomers(
  storeId: UUID,
  customers: Customer[]
): Promise<boolean> {
  const db = await getSqliteDb()
  if (!db) return false
  const now = new Date().toISOString()
  for (const c of customers) {
    await db.execute(
      `INSERT INTO customers (id, store_id, name, phone, email, notes, created_at, updated_at, synced_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name, phone = excluded.phone, email = excluded.email,
         notes = excluded.notes, updated_at = excluded.updated_at, synced_at = excluded.synced_at`,
      [c.id, storeId, c.name, c.phone, c.email, c.notes, c.created_at ?? now, c.updated_at ?? now, now]
    )
  }
  return true
}

export async function sqliteReplaceDiscounts(
  storeId: UUID,
  discounts: Discount[]
): Promise<boolean> {
  const db = await getSqliteDb()
  if (!db) return false
  const now = new Date().toISOString()
  for (const d of discounts) {
    await db.execute(
      `INSERT INTO discounts (id, store_id, name, description, type, value, start_date, end_date, is_active, created_at, synced_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name, description = excluded.description, type = excluded.type,
         value = excluded.value, start_date = excluded.start_date, end_date = excluded.end_date,
         is_active = excluded.is_active, synced_at = excluded.synced_at`,
      [d.id, storeId, d.name, d.description, d.type, d.value, d.start_date, d.end_date, d.is_active ? 1 : 0, d.created_at ?? now, now]
    )
  }
  return true
}

export async function sqliteReplaceVouchers(
  storeId: UUID,
  vouchers: Voucher[]
): Promise<boolean> {
  const db = await getSqliteDb()
  if (!db) return false
  const now = new Date().toISOString()
  for (const v of vouchers) {
    await db.execute(
      `INSERT INTO vouchers (id, store_id, code, description, type, value, min_purchase, max_discount, usage_limit, used_count, starts_at, expires_at, is_active, created_at, synced_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       ON CONFLICT(id) DO UPDATE SET
         code = excluded.code, description = excluded.description, type = excluded.type,
         value = excluded.value, min_purchase = excluded.min_purchase, max_discount = excluded.max_discount,
         usage_limit = excluded.usage_limit, used_count = excluded.used_count,
         starts_at = excluded.starts_at, expires_at = excluded.expires_at,
         is_active = excluded.is_active, synced_at = excluded.synced_at`,
      [
        v.id, storeId, v.code, v.description, v.type, v.value, v.min_purchase ?? 0,
        v.max_discount, v.usage_limit, v.used_count ?? 0, v.starts_at, v.expires_at,
        v.is_active ? 1 : 0, v.created_at ?? now, now,
      ]
    )
  }
  return true
}

export async function sqliteReplaceTables(
  storeId: UUID,
  tables: DiningTable[]
): Promise<boolean> {
  const db = await getSqliteDb()
  if (!db) return false
  const now = new Date().toISOString()
  for (const t of tables) {
    await db.execute(
      `INSERT INTO dining_tables (id, store_id, name, capacity, status, merged_to, created_at, updated_at, synced_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name, capacity = excluded.capacity, status = excluded.status,
         merged_to = excluded.merged_to, updated_at = excluded.updated_at, synced_at = excluded.synced_at`,
      [t.id, storeId, t.name, t.capacity ?? 2, t.status ?? "available", null, t.created_at ?? now, t.updated_at ?? now, now]
    )
  }
  return true
}

export async function sqliteReplaceReservations(
  storeId: UUID,
  reservations: Reservation[]
): Promise<boolean> {
  const db = await getSqliteDb()
  if (!db) return false
  const now = new Date().toISOString()
  for (const r of reservations) {
    let safeTableId: string | null = null
    if (r.table_id) {
      const found = await db.select<{ id: string }[]>(
        `SELECT id FROM dining_tables WHERE id = $1`,
        [r.table_id]
      )
      if (found.length > 0) safeTableId = r.table_id
    }
    await db.execute(
      `INSERT INTO reservations (id, store_id, table_id, customer_name, customer_phone, reservation_date, reservation_time, number_of_guests, status, notes, created_at, updated_at, synced_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       ON CONFLICT(id) DO UPDATE SET
         table_id = excluded.table_id, customer_name = excluded.customer_name,
         customer_phone = excluded.customer_phone, reservation_date = excluded.reservation_date,
         reservation_time = excluded.reservation_time, number_of_guests = excluded.number_of_guests,
         status = excluded.status, notes = excluded.notes, updated_at = excluded.updated_at, synced_at = excluded.synced_at`,
      [
        r.id, storeId, safeTableId, r.customer_name, r.customer_phone,
        r.reservation_date, r.reservation_time, r.number_of_guests ?? 1,
        r.status ?? "Pending", r.notes, r.created_at ?? now, r.updated_at ?? now, now,
      ]
    )
  }
  return true
}

// =============================================================================
// SHIFTS
// =============================================================================

export async function sqliteGetOpenShift(
  storeId: UUID
): Promise<LocalShiftRow | null> {
  const db = await getSqliteDb()
  if (!db) return null
  const rows = await db.select<LocalShiftRow[]>(
    `SELECT * FROM shifts WHERE store_id = $1 AND status = 'open' ORDER BY opened_at DESC LIMIT 1`,
    [storeId]
  )
  return rows[0] ?? null
}

export async function sqliteSaveShift(shift: LocalShiftRow): Promise<boolean> {
  const db = await getSqliteDb()
  if (!db) return false
  let safeCashierId: string | null = null
  if (shift.cashier_id) {
    const found = await db.select<{ id: string }[]>(
      `SELECT id FROM users WHERE id = $1`,
      [shift.cashier_id]
    )
    if (found.length > 0) safeCashierId = shift.cashier_id
  }
  await db.execute(
    `INSERT OR REPLACE INTO shifts (id, store_id, cashier_id, opening_cash, closing_cash_expected, closing_cash_actual, difference, status, opened_at, closed_at, notes, synced_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [
      shift.id, shift.store_id, safeCashierId, shift.opening_cash,
      shift.closing_cash_expected, shift.closing_cash_actual, shift.difference,
      shift.status, shift.opened_at, shift.closed_at, shift.notes, shift.synced_at,
    ]
  )
  return true
}

// =============================================================================
// SYNC QUEUE (Outbox tunggal di SQLite)
// =============================================================================

export async function sqliteEnqueueSync(row: SyncQueueRow): Promise<boolean> {
  const db = await getSqliteDb()
  if (!db) return false
  await db.execute(
    `INSERT OR REPLACE INTO sync_queue (
       id, idempotency_key, store_id, entity_type, entity_id,
       operation, payload_json, status, retry_count, max_retries,
       next_retry_at, last_error, created_at, updated_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
    [
      row.id,
      row.idempotency_key,
      row.store_id,
      row.entity_type,
      row.entity_id,
      row.operation,
      row.payload_json,
      row.status,
      row.retry_count,
      row.max_retries,
      row.next_retry_at,
      row.last_error,
      row.created_at,
      row.updated_at,
    ]
  )
  return true
}

export async function sqliteListSyncQueue(
  storeId?: UUID | null
): Promise<SyncQueueRow[] | null> {
  const db = await getSqliteDb()
  if (!db) return null
  if (storeId) {
    return db.select<SyncQueueRow[]>(
      `SELECT * FROM sync_queue WHERE store_id = $1 OR store_id IS NULL ORDER BY created_at DESC`,
      [storeId]
    )
  }
  return db.select<SyncQueueRow[]>(
    `SELECT * FROM sync_queue ORDER BY created_at DESC`
  )
}

export async function sqliteListPendingSync(
  limit = 50,
  forceIncludeBackoff = false
): Promise<SyncQueueRow[] | null> {
  const db = await getSqliteDb()
  if (!db) return null
  if (forceIncludeBackoff) {
    return db.select<SyncQueueRow[]>(
      `SELECT * FROM sync_queue
       WHERE status IN ('pending', 'failed')
       ORDER BY created_at ASC
       LIMIT $1`,
      [limit]
    )
  }
  const nowIso = new Date().toISOString()
  return db.select<SyncQueueRow[]>(
    `SELECT * FROM sync_queue
     WHERE status IN ('pending', 'failed')
       AND retry_count < max_retries
       AND (next_retry_at IS NULL OR next_retry_at <= $1)
     ORDER BY created_at ASC
     LIMIT $2`,
    [nowIso, limit]
  )
}

export async function sqliteUpdateSyncResult(
  id: UUID,
  status: SyncQueueStatus,
  retryCount: number,
  nextRetryAt: string | null,
  lastError: string | null
): Promise<boolean> {
  const db = await getSqliteDb()
  if (!db) return false
  await db.execute(
    `UPDATE sync_queue
     SET status = $1, retry_count = $2, next_retry_at = $3, last_error = $4, updated_at = $5
     WHERE id = $6`,
    [status, retryCount, nextRetryAt, lastError, new Date().toISOString(), id]
  )
  return true
}

export async function sqliteDeleteSyncedQueue(
  storeId?: UUID | null
): Promise<number | null> {
  const db = await getSqliteDb()
  if (!db) return null
  const existing = storeId
    ? await db.select<{ id: string }[]>(
        `SELECT id FROM sync_queue WHERE status = 'synced' AND (store_id = $1 OR store_id IS NULL)`,
        [storeId]
      )
    : await db.select<{ id: string }[]>(
        `SELECT id FROM sync_queue WHERE status = 'synced'`
      )
  if (storeId) {
    await db.execute(
      `DELETE FROM sync_queue WHERE status = 'synced' AND (store_id = $1 OR store_id IS NULL)`,
      [storeId]
    )
  } else {
    await db.execute(`DELETE FROM sync_queue WHERE status = 'synced'`)
  }
  return existing.length
}
