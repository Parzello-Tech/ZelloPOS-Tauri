# Dokumentasi Skema Supabase — Point of Sale Skripsi

- **Project ID / Ref:** `nolawradcdkemdyumoqs`
- **URL:** `https://nolawradcdkemdyumoqs.supabase.co`
- **Region:** `ap-northeast-1`
- **Postgres:** `17.11.0.003`
- **Model TypeScript:** [`src/types/database.ts`](../src/types/database.ts)

---

## 1. Authentication

Berdasarkan `auth.identities`, provider yang aktif dan digunakan:
- **`email`** (53 identitas)
- **`google`** (114 identitas)

### Trigger Otomatis Saat User Baru Mendaftar
Trigger `auth.users` → `on_auth_user_created` (`AFTER INSERT`) menjalankan fungsi `public.handle_new_user()`:
1. Menyisipkan baris baru ke `public.profiles` (`id`, `email`, `full_name` dari `raw_user_meta_data->>'full_name'`).
2. Menyisipkan baris baru ke `public.users` (`id`, `email`, `full_name`, `role = 'Owner'`).

---

## 2. Diagram Relasi Utama (ERD)

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1"
    AUTH_USERS ||--o{ STORES : "owns"
    USERS ||--o{ STORE_MEMBERS : "member"
    STORES ||--o{ STORE_MEMBERS : "has"
    STORES ||--o{ CATEGORIES : "has"
    STORES ||--o{ PRODUCTS : "has"
    CATEGORIES ||--o{ PRODUCTS : "categorizes"
    DISCOUNTS ||--o{ PRODUCTS : "applies"
    STORES ||--o{ STOCK_HISTORY : "tracks"
    PRODUCTS ||--o{ STOCK_HISTORY : "logged"
    STORES ||--o{ CUSTOMERS : "has"
    STORES ||--o{ TABLES : "has"
    TABLES ||--o{ RESERVATIONS : "booked"
    STORES ||--o{ TRANSACTIONS : "records"
    USERS ||--o{ TRANSACTIONS : "cashier"
    CUSTOMERS ||--o{ TRANSACTIONS : "buyer"
    TABLES ||--o{ TRANSACTIONS : "table"
    TRANSACTIONS ||--o{ TRANSACTION_ITEMS : "contains"
    PRODUCTS ||--o{ TRANSACTION_ITEMS : "sold"
    STORES ||--o| SUBSCRIPTIONS : "subscribes"
    SUBSCRIPTION_PLANS ||--o{ SUBSCRIPTIONS : "plan"
    SUBSCRIPTION_PLANS ||--o{ PLAN_FEATURES : "features"
    STORES ||--o{ SUBSCRIPTION_HISTORY : "billing"
    STORES ||--o{ VOUCHERS : "promos"
    STORES ||--o{ DISCOUNTS : "promos"
    STORES ||--o{ NOTIFICATIONS : "alerts"
    USERS ||--o{ USER_FCM_TOKENS : "devices"
```

---

## 3. Ringkasan 24 Tabel (`public`)

Seluruh tabel memiliki **RLS aktif (`rls_enabled = true`)**.

### A. Auth & User
- **`public.profiles`**: `id (PK, FK auth.users)`, `email`, `full_name`, `avatar_url`, `created_at`.
- **`public.users`**: `id (PK)`, `store_id (FK stores)`, `full_name`, `email (unique)`, `role` (`'Owner' | 'Karyawan' | 'Pelanggan'`), `is_admin`, `created_at`.
- **`public.user_fcm_tokens`**: `id (PK)`, `user_id (FK users)`, `fcm_token (unique)`, `device_info`, `created_at`, `updated_at`.

### B. Toko & Keanggotaan
- **`public.stores`**: `id (PK)`, `owner_id (FK auth.users & public.users)`, `name`, `address`, `phone`, `email`, `business_type`, `country` (default `'Indonesia'`), `province`, `city`, `is_public`, `invite_code (unique)`, `logo_url`, `settings (jsonb)`, `created_at`, `deleted_at`.
  - Default `settings`: `features` (`kds`, `tables`, `customers`, `promotions`, `reservations`), `financial` (`tax_rate`, `tax_enabled`, `service_charge_rate`, `service_charge_enabled`), `operational` (`auto_print`, `business_model`, `low_stock_threshold`), dan **`receipt`** (`ReceiptSettingsJson`: `show_logo`, `store_name`, `show_address`, `store_address`, `show_phone`, `store_phone`, `show_header_message`, `header_message`, `show_footer_message`, `footer_message`, `website`, `free_section`, `show_qr_code`, `show_cashier`, `show_payment_method`, `show_watermark`, `receipt_prefix`, `paper_width`).
- **`public.store_members`**: `id (PK)`, `user_id (FK users)`, `store_id (FK stores)`, `role` (`'Owner' | 'Karyawan' | 'Pelanggan'`), `status` (`'active' | 'pending'`), `created_at`.

### C. Katalog & Stok
- **`public.categories`**: `id (PK)`, `store_id (FK stores)`, `name`, `created_at`.
- **`public.product_categories`**: `id (PK)`, `store_id (FK stores)`, `name`, `created_at` *(tabel legacy/alternatif)*.
- **`public.products`**: `id (PK)`, `store_id (FK stores)`, `category_id (FK categories)`, `category (text)`, `discount_id (FK discounts)`, `name`, `description`, `price`, `modal_price`, `cost_price`, `image_url`, `stock_quantity`, `min_stock_level`, `is_infinite_stock`, `sku`, `barcode`, `variants (jsonb[])`, `discount_applied (jsonb)`, `preparation_area` (`'Kitchen' | 'Bar'`), `created_at`, `updated_at`, `deleted_at`.
- **`public.stock_history`**: `id (PK)`, `store_id (FK stores)`, `product_id (FK products)`, `product_name`, `change_type` (`'sale' | 'manual_addition' | 'manual_reduction' | 'manual_adjustment'`), `quantity_change`, `old_stock`, `new_stock`, `reference_id`, `cashier_id (FK users)`, `created_at`.

### D. Pelanggan, Promo, Meja & Reservasi
- **`public.customers`**: `id (PK)`, `store_id (FK stores)`, `name`, `phone`, `email`, `notes`, `created_at`, `updated_at`.
- **`public.discounts`**: `id (PK)`, `store_id (FK stores)`, `name`, `description`, `type` (`'percentage' | 'fixed'`), `value`, `start_date`, `end_date`, `is_active`, `created_at`.
- **`public.vouchers`**: `id (PK)`, `store_id (FK stores)`, `code`, `description`, `type` (`'percentage' | 'fixed'`), `value`, `min_purchase`, `max_discount`, `usage_limit`, `used_count`, `starts_at`, `expires_at`, `is_active`, `created_at`.
- **`public.tables`**: `id (PK)`, `store_id (FK stores)`, `name`, `capacity`, `status` (`'available' | 'occupied' | 'cleaning' | 'reserved'`), `merged_to (FK tables)`, `created_at`, `updated_at`.
- **`public.reservations`**: `id (PK)`, `store_id (FK stores)`, `table_id (FK tables)`, `customer_name`, `customer_phone`, `reservation_date`, `reservation_time`, `number_of_guests`, `status` (`'Pending' | 'Confirmed' | 'Cancelled' | 'Completed'`), `notes`, `created_at`, `updated_at`.

### E. Transaksi
- **`public.transactions`**: `id (PK)`, `local_id`, `store_id (FK stores)`, `cashier_id (FK users)`, `table_id (FK tables)`, `customer_id (FK customers)`, `total_amount`, `discount_total`, `voucher_info (jsonb)`, `payment_method` (`'Tunai' | 'QRIS' | 'Transfer' | 'Pending'`), `cash_paid`, `change_amount`, `status` (`'Berhasil' | 'Pending' | 'Dibatalkan'`), `notes`, `created_at`.
- **`public.transaction_items`**: `id (PK)`, `transaction_id (FK transactions)`, `product_id (FK products)`, `product_name`, `product_sku`, `unit_price`, `cost_price`, `quantity`, `subtotal`, `selected_variants (jsonb)`, `discount_applied (jsonb)`, `notes`, `status` (`'Pending' | 'Cooking' | 'Ready' | 'Served'`).

### F. Langganan, Notifikasi & Lainnya
- **`public.subscription_plans`**: `id (PK)`, `slug (unique)`, `name`, `description`, `price`, `max_outlets`, `max_transactions`, `duration_days`, `billing_period`, `google_play_product_id`, `features (jsonb)`, `created_at`.
- **`public.plan_features`**: `id (PK)`, `plan_id (FK subscription_plans)`, `title`, `sort_order`, `created_at`.
- **`public.subscriptions`**: `id (PK)`, `store_id (unique FK stores)`, `plan_id (FK subscription_plans)`, `status` (`'active' | 'expired' | 'trial'`), `start_date`, `end_date`, `created_at`, `updated_at`. *(Otomatis diisi paket `lite` oleh trigger `on_store_created_subscribe`.)*
- **`public.subscription_history`**: `id (PK)`, `store_id (FK stores)`, `plan_id (FK subscription_plans)`, `amount`, `status`, `payload (jsonb)`, `created_at`.
- **`public.notifications`**: `id (PK)`, `store_id (FK stores)`, `user_id (FK auth.users)`, `type`, `title`, `message`, `image_url`, `metadata (jsonb)`, `is_read`, `created_at`.
- **`public.app_configs`**: `key (PK)`, `value`, `description`, `updated_at`.
- **`public.classifications`**: `id (PK)`, `user_id (FK auth.users)`, `result`, `confidence`, `image_url`, `status`, `created_at`.
- **`public.download_waitlist`**: `id (PK)`, `email (unique)`, `source`, `created_at`.

---

## 4. Trigger, RPC & Edge Function

### Trigger Aktif
| Schema & Tabel | Trigger | Event | Fungsi |
| --- | --- | --- | --- |
| `auth.users` | `on_auth_user_created` | `AFTER INSERT` | `handle_new_user()` |
| `public.stores` | `on_store_created_subscribe` | `AFTER INSERT` | `handle_new_store_subscription()` |
| `public.products` | `trigger_notify_low_stock` | `AFTER UPDATE` | `notify_low_stock()` |
| `public.transactions` | `trigger_notify_void_transaction` | `AFTER UPDATE` | `notify_void_transaction()` |
| `public.notifications` | `trigger_push_notification` | `AFTER INSERT` | `notify_push_on_notification()` |
| `public.reservations` | `update_reservations_updated_at` | `BEFORE UPDATE` | `update_updated_at_column()` |

### RPC Utama untuk Klien POS
- **Toko & Undangan:** `get_store_by_invite_code(code)`, `join_store_by_code(p_code)`
- **Transaksi & Sync:** `sync_pos_transaction(...)`, `create_transaction_v4(...)`, `complete_pending_transaction(...)`, `sync_pending_transaction(...)`, `split_transaction_v1(...)`
- **Analitik:** `get_analytics(...)`, `get_sales_performance(...)`, `get_daily_summary(...)`, `get_transaction_summary(...)`
- **Helper RLS:** `is_admin()`, `is_store_member(check_store_id)`, `is_store_owner(check_store_id)`

> Catatan: di database saat ini terdapat beberapa versi overload fungsi lama (`create_transaction_v1`, `v2`, `v3`, dan dua signature `v4`). Saat integrasi frontend, gunakan **`sync_pos_transaction`** untuk sinkronisasi offline-first yang idempoten.

### Edge Function
- **`push-notification`** (`status: ACTIVE`, `verify_jwt: true`)

---

## 5. Penyesuaian / Gap antara Frontend Tauri POS vs. Skema Supabase

1. **Role & Badge**: DB memakai `'Owner' | 'Karyawan' | 'Pelanggan'` (frontend sudah memakai `OWNER` / `KARYAWAN`).
2. **Metode Pembayaran**: DB membatasi `payment_method` pada `'Tunai' | 'QRIS' | 'Transfer' | 'Pending'`. Jika fitur Kartu (EDC) / Split Payment ingin disimpan ke DB, perlu penyesuaian CHECK constraint atau pemetaan di `notes`/`voucher_info`.
3. **Status Transaksi**: DB memakai `'Berhasil' | 'Pending' | 'Dibatalkan'`.
4. **Mutasi Stok**: DB memakai `change_type`: `'sale' | 'manual_addition' | 'manual_reduction' | 'manual_adjustment'`.
5. **Kolom Ganda Legacy**: `products` memiliki `modal_price` & `cost_price`, serta `category` (text) & `category_id` (uuid). Gunakan `cost_price` dan `category_id` sebagai acuan utama.
6. **Standar Struktur Varian Produk (`products.variants` — `jsonb`)**:
   - Keputusan arsitektur: tetap menggunakan kolom **`jsonb`** di `public.products` (bukan tabel terpisah) agar selaras dengan RPC yang ada dan ringan untuk sinkronisasi offline-first.
   - Setiap elemen wajib mengikuti struktur standar (`ProductVariantJson` di [`src/types/database.ts`](../src/types/database.ts)):
     ```json
     {
       "id": "uuid-atau-id-stabil",
       "name": "Large (Ice)",
       "sku": "KOP-001-L",
       "barcode": "8991001000012",
       "price": 27000,
       "stock": 10
     }
     ```
   - Untuk varian terpilih di `transaction_items.selected_variants` (`jsonb`), gunakan `SelectedVariantJson` (`id`, `name`, `sku?`, `price`).
7. **Join Toko via Kode Undangan**: Frontend modal **Gabung ke Toko** sudah cocok 1:1 dengan RPC `join_store_by_code(p_code)`.
8. **Fitur di DB yang Belum Ada Halaman UI-nya di Tauri POS**:
   - **Manajemen Meja** (`public.tables`)
   - **Reservasi** (`public.reservations`)
   - **Manajemen Pelanggan / CRM** (`public.customers`)
   - **Diskon & Voucher** (`public.discounts`, `public.vouchers`)
   - **Kitchen Display System / KDS** (`products.preparation_area`, `transaction_items.status`)
   - **Manajemen Shift Kasir** (belum ada tabelnya di Supabase juga).
9. **Catatan Keamanan RLS** (untuk dirapikan sebelum rilis produksi):
   - Beberapa tabel (`stores`, `products`, `categories`, `profiles`) saat ini memiliki policy `SELECT` terbuka ke `{public}`. Sebaiknya diperketat sesuai keanggotaan toko (`is_store_member`) dan menggunakan `TO authenticated` dibanding `{public}`.
