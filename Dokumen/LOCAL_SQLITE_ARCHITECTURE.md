# Arsitektur Database Lokal SQLite — Tauri POS

Dokumen ini menjelaskan rancangan penyimpanan **offline-first** berbasis **SQLite** untuk aplikasi **Tauri POS** yang selaras dengan skema Supabase (`nolawradcdkemdyumoqs`) dan model data TypeScript di [`src/types/database.ts`](../src/types/database.ts).

---

## 1. File Terkait
- **DDL SQLite:** [`src-tauri/sql/001_initial_schema.sql`](../src-tauri/sql/001_initial_schema.sql)
- **Kontrak Repositori & Sync Helper:** [`src/lib/local-db.ts`](../src/lib/local-db.ts)
- **Mapper UI ↔ Supabase:** [`src/lib/supabase-mappers.ts`](../src/lib/supabase-mappers.ts)
- **Model Data Utama:** [`src/types/database.ts`](../src/types/database.ts)

---

## 2. Alur Offline-First & Outbox Sync

```mermaid
flowchart LR
    UI["React UI (Kasir / Katalog)"] --> Repo["LocalPosRepository (local-db.ts)"]
    Repo --> IPC["Tauri IPC (invoke)"]
    IPC --> SQLite["SQLite Lokal (WAL Mode)"]
    SQLite --> Outbox["Tabel sync_queue (Outbox)"]
    Outbox --> Worker["Sync Worker (Saat Online)"]
    Worker -->|"RPC sync_pos_transaction / upsert"| Supabase["Supabase Postgres"]
    Supabase -->|"ACK / Update synced_at"| Outbox
```

### Prinsip Utama
1. **Local SQLite adalah *Source of Truth*** selama kasir beroperasi: checkout, cetak struk, dan potong stok **tidak boleh** menunggu internet.
2. **Transaksi Atomik (`BEGIN IMMEDIATE ... COMMIT`)**: saat checkout berhasil, 4 langkah terjadi dalam satu transaksi SQLite:
   - `INSERT INTO transactions`
   - `INSERT INTO transaction_items` (semua item)
   - `UPDATE products SET stock_quantity = ...` + `INSERT INTO stock_history`
   - `INSERT INTO sync_queue` (dengan `idempotency_key` unik)
3. **Konfigurasi PRAGMA**:
   - `journal_mode = WAL` — pembacaan dan penulisan konkuren lebih cepat dan tahan *crash*.
   - `foreign_keys = ON` — integritas relasi terjaga.
   - `synchronous = NORMAL` & `busy_timeout = 5000`.

---

## 3. Pemetaan Tabel: Supabase ↔ SQLite Lokal

| Supabase (`public`) | SQLite Lokal | Catatan Konversi |
| --- | --- | --- |
| `profiles`, `users`, `store_members` | `profiles`, `users`, `store_members` | Tambahan kolom lokal `local_pin_hash` & `is_active` pada `users` |
| `stores` | `stores` | `settings` (JSONB) → `settings_json` (TEXT) |
| `categories` | `categories` | Identik + `synced_at` |
| `products` | `products` | `variants` → `variants_json` (`ProductVariantJson[]`), `discount_applied` → `discount_applied_json` |
| `stock_history` | `stock_history` | Tambahan `local_note` & `synced_at` |
| `customers`, `discounts`, `vouchers` | `customers`, `discounts`, `vouchers` | Identik + `synced_at` |
| `tables` | `dining_tables` | Menghindari bentrok nama dengan keyword SQL |
| `reservations` | `reservations` | Tanggal disimpan ISO `YYYY-MM-DD`, waktu `HH:mm:ss` |
| `transactions` | `transactions` | `voucher_info` → `voucher_info_json`, `local_id` unik untuk nomor struk |
| `transaction_items` | `transaction_items` | `selected_variants` → `selected_variants_json` (`SelectedVariantJson`) |
| *(lokal baru)* | `shifts`, `cash_movements` | Siap untuk modul **Manajemen Shift Kasir** |
| *(lokal baru)* | `sync_queue`, `app_meta`, `local_settings` | Outbox anti-duplikasi & metadata versi migrasi |

---

## 4. Strategi Antrean Sinkronisasi (`sync_queue`)

- **Anti-duplikasi**: setiap perubahan memiliki `idempotency_key` unik (dipetakan ke `transactions.id` / `local_id` pada RPC `sync_pos_transaction`).
- **Retry & Exponential Backoff**: fungsi `computeNextRetryIso(retryCount)` menjadwalkan ulang dengan jeda `5s → 10s → 20s → 40s → ...` (maksimum 30 menit, batas default `max_retries = 5`).
- **Resolusi Konflik**:
  - **Transaksi & Mutasi Stok**: *append-only* (tidak saling menimpa).
  - **Master Data (Produk/Kategori/Toko)**: *last-write-wins* berdasarkan `updated_at`.

---

## 5. Langkah Aktivasi Native SQLite di Tauri

Ketika siap mengaktifkan database SQLite fisik di Desktop & Android:
1. Tambahkan plugin resmi atau `rusqlite` ke `src-tauri/Cargo.toml`:
   ```toml
   # Opsi direkomendasikan (lintas platform Desktop & Android):
   tauri-plugin-sql = { version = "2", features = ["sqlite"] }
   ```
2. Muat migrasi `src-tauri/sql/001_initial_schema.sql` saat aplikasi startup.
3. Implementasikan `LocalPosRepository` di `src/lib/local-db.ts` menggunakan instance SQLite tersebut dan aktifkan background worker untuk memproses `sync_queue`.
