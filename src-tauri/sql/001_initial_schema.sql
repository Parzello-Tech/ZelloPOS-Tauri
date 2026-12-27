-- =============================================================================
-- Tauri POS — Local SQLite Schema (001_initial_schema.sql)
-- Mirror offline-first dari Supabase project: nolawradcdkemdyumoqs
-- Disesuaikan dengan Model Data TypeScript: src/types/database.ts
-- =============================================================================

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA synchronous = NORMAL;
PRAGMA busy_timeout = 5000;

-- -----------------------------------------------------------------------------
-- 1. Metadata & Pengaturan Lokal Perangkat
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS local_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- -----------------------------------------------------------------------------
-- 2. Auth, Profile, Users & Store Membership
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  email TEXT,
  full_name TEXT,
  avatar_url TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS stores (
  id TEXT PRIMARY KEY,
  owner_id TEXT,
  name TEXT NOT NULL,
  address TEXT,
  phone TEXT,
  email TEXT,
  business_type TEXT,
  country TEXT DEFAULT 'Indonesia',
  province TEXT,
  city TEXT,
  is_public INTEGER DEFAULT 0,
  invite_code TEXT UNIQUE,
  logo_url TEXT,
  settings_json TEXT DEFAULT '{}', -- StoreSettingsJson (financial, operational, payment.qris_image_url, receipt)
  created_at TEXT,
  deleted_at TEXT,
  synced_at TEXT
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  store_id TEXT REFERENCES stores(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT CHECK (role IN ('Owner', 'Karyawan', 'Pelanggan')),
  is_admin INTEGER DEFAULT 0,
  local_pin_hash TEXT, -- Khusus autentikasi cepat / lock screen offline
  is_active INTEGER DEFAULT 1,
  created_at TEXT,
  synced_at TEXT
);

CREATE TABLE IF NOT EXISTS store_members (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('Owner', 'Karyawan', 'Pelanggan')),
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'pending')),
  created_at TEXT,
  UNIQUE(store_id, user_id)
);

-- -----------------------------------------------------------------------------
-- 3. Katalog & Stok
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  synced_at TEXT
);

CREATE TABLE IF NOT EXISTS discounts (
  id TEXT PRIMARY KEY,
  store_id TEXT REFERENCES stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  type TEXT NOT NULL CHECK (type IN ('percentage', 'fixed')),
  value REAL NOT NULL,
  start_date TEXT,
  end_date TEXT,
  is_active INTEGER DEFAULT 1,
  created_at TEXT,
  synced_at TEXT
);

CREATE TABLE IF NOT EXISTS vouchers (
  id TEXT PRIMARY KEY,
  store_id TEXT REFERENCES stores(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  description TEXT,
  type TEXT NOT NULL CHECK (type IN ('percentage', 'fixed')),
  value REAL NOT NULL,
  min_purchase REAL DEFAULT 0,
  max_discount REAL,
  usage_limit INTEGER,
  used_count INTEGER DEFAULT 0,
  starts_at TEXT,
  expires_at TEXT,
  is_active INTEGER DEFAULT 1,
  created_at TEXT,
  synced_at TEXT
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  store_id TEXT REFERENCES stores(id) ON DELETE CASCADE,
  category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
  category TEXT DEFAULT 'Umum',
  discount_id TEXT REFERENCES discounts(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT,
  price REAL NOT NULL,
  cost_price REAL DEFAULT 0,
  image_url TEXT,
  stock_quantity INTEGER DEFAULT 0,
  min_stock_level INTEGER DEFAULT 0,
  is_infinite_stock INTEGER DEFAULT 0,
  sku TEXT,
  barcode TEXT,
  variants_json TEXT NOT NULL DEFAULT '[]', -- ProductVariantJson[]
  discount_applied_json TEXT,               -- DiscountAppliedJson | null
  preparation_area TEXT DEFAULT 'Kitchen' CHECK (preparation_area IN ('Kitchen', 'Bar')),
  created_at TEXT,
  updated_at TEXT,
  deleted_at TEXT,
  synced_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_products_store ON products(store_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode) WHERE barcode IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku) WHERE sku IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);

CREATE TABLE IF NOT EXISTS stock_history (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  change_type TEXT NOT NULL CHECK (change_type IN ('sale', 'manual_addition', 'manual_reduction', 'manual_adjustment')),
  quantity_change INTEGER NOT NULL,
  old_stock INTEGER NOT NULL,
  new_stock INTEGER NOT NULL,
  reference_id TEXT,
  cashier_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  local_note TEXT, -- Catatan tambahan lokal
  created_at TEXT NOT NULL,
  synced_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_stock_history_store_time ON stock_history(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_stock_history_product ON stock_history(product_id);

-- -----------------------------------------------------------------------------
-- 4. Pelanggan, Meja & Reservasi
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  store_id TEXT REFERENCES stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  notes TEXT,
  created_at TEXT,
  updated_at TEXT,
  synced_at TEXT
);

CREATE TABLE IF NOT EXISTS dining_tables (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  capacity INTEGER DEFAULT 2,
  status TEXT DEFAULT 'available' CHECK (status IN ('available', 'occupied', 'cleaning', 'reserved')),
  merged_to TEXT REFERENCES dining_tables(id) ON DELETE SET NULL,
  created_at TEXT,
  updated_at TEXT,
  synced_at TEXT
);

CREATE TABLE IF NOT EXISTS reservations (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  table_id TEXT REFERENCES dining_tables(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT,
  reservation_date TEXT NOT NULL,
  reservation_time TEXT NOT NULL,
  number_of_guests INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Confirmed', 'Cancelled', 'Completed')),
  notes TEXT,
  created_at TEXT,
  updated_at TEXT,
  synced_at TEXT
);

-- -----------------------------------------------------------------------------
-- 5. Transaksi & Item Transaksi
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  local_id TEXT UNIQUE, -- Nomor struk lokal (mis. INV-20261227-0001)
  store_id TEXT REFERENCES stores(id) ON DELETE CASCADE,
  cashier_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  table_id TEXT REFERENCES dining_tables(id) ON DELETE SET NULL,
  customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
  total_amount REAL NOT NULL,
  discount_total REAL DEFAULT 0,
  voucher_info_json TEXT DEFAULT '{}', -- VoucherInfoJson (khusus info voucher)
  payment_method TEXT CHECK (payment_method IN ('Tunai', 'QRIS', 'Transfer', 'Pending')),
  cash_paid REAL DEFAULT 0,
  change_amount REAL DEFAULT 0,
  status TEXT DEFAULT 'Berhasil' CHECK (status IN ('Berhasil', 'Pending', 'Dibatalkan')),
  notes TEXT,
  tax_amount REAL DEFAULT 0,
  tax_rate REAL DEFAULT 0,
  tax_mode TEXT DEFAULT 'exclusive' CHECK (tax_mode IN ('exclusive', 'inclusive')),
  transfer_proof_url TEXT,
  created_at TEXT NOT NULL,
  synced_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_transactions_store_time ON transactions(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON transactions(store_id, status);

CREATE TABLE IF NOT EXISTS transaction_items (
  id TEXT PRIMARY KEY,
  transaction_id TEXT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  product_sku TEXT,
  unit_price REAL NOT NULL,
  cost_price REAL DEFAULT 0,
  quantity INTEGER NOT NULL,
  subtotal REAL NOT NULL,
  selected_variants_json TEXT, -- SelectedVariantJson | SelectedVariantJson[]
  discount_applied_json TEXT,  -- DiscountAppliedJson
  notes TEXT,
  status TEXT DEFAULT 'Pending' CHECK (status IN ('Pending', 'Cooking', 'Ready', 'Served'))
);

CREATE INDEX IF NOT EXISTS idx_tx_items_tx ON transaction_items(transaction_id);

-- -----------------------------------------------------------------------------
-- 6. Shift Kasir & Kas Kecil (Lokal / Offline-First)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS shifts (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  cashier_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  opening_cash REAL NOT NULL DEFAULT 0,
  closing_cash_expected REAL,
  closing_cash_actual REAL,
  difference REAL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  opened_at TEXT NOT NULL,
  closed_at TEXT,
  notes TEXT,
  synced_at TEXT
);

CREATE TABLE IF NOT EXISTS cash_movements (
  id TEXT PRIMARY KEY,
  shift_id TEXT NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
  store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('in', 'out')),
  amount REAL NOT NULL,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- -----------------------------------------------------------------------------
-- 7. Antrean Sinkronisasi Offline-First (Outbox Pattern)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sync_queue (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  store_id TEXT REFERENCES stores(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL CHECK (entity_type IN (
    'transaction',
    'stock_history',
    'product',
    'category',
    'customer',
    'store',
    'shift'
  )),
  entity_id TEXT NOT NULL,
  operation TEXT NOT NULL CHECK (operation IN ('INSERT', 'UPDATE', 'DELETE', 'RPC')),
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'syncing', 'synced', 'failed')),
  retry_count INTEGER NOT NULL DEFAULT 0,
  max_retries INTEGER NOT NULL DEFAULT 5,
  next_retry_at TEXT,
  last_error TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_sync_queue_pending
  ON sync_queue(status, next_retry_at, created_at);
