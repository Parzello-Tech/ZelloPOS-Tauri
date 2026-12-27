use serde::{Deserialize, Serialize};
use serde_json::Value;
use sqlx::sqlite::{SqliteConnectOptions, SqlitePoolOptions};
use sqlx::{Row, SqlitePool};
use std::collections::HashSet;
use std::path::PathBuf;
use std::str::FromStr;
use tauri::{AppHandle, Manager};

const SQLITE_DB_FILE: &str = "tauri_pos.db";

fn resolve_db_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("Gagal membaca direktori config: {e}"))?;
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("Gagal membuat direktori config: {e}"))?;
    Ok(dir.join(SQLITE_DB_FILE))
}

async fn open_pool(app: &AppHandle) -> Result<SqlitePool, String> {
    let path = resolve_db_path(app)?;
    let opts = SqliteConnectOptions::from_str(&format!("sqlite://{}", path.to_string_lossy()))
        .map_err(|e| format!("URI SQLite tidak valid: {e}"))?
        .create_if_missing(true)
        .busy_timeout(std::time::Duration::from_secs(5));
    SqlitePoolOptions::new()
        .max_connections(2)
        .connect_with(opts)
        .await
        .map_err(|e| format!("Gagal membuka SQLite: {e}"))
}

#[derive(Debug, Deserialize)]
pub struct BulkTransactionRecord {
    pub transaction: BulkTransactionRow,
    #[serde(default)]
    pub items: Vec<BulkTransactionItemRow>,
}

#[derive(Debug, Deserialize)]
pub struct BulkTransactionRow {
    pub id: String,
    pub local_id: Option<String>,
    pub store_id: Option<String>,
    pub cashier_id: Option<String>,
    pub table_id: Option<String>,
    pub customer_id: Option<String>,
    pub total_amount: Option<f64>,
    pub discount_total: Option<f64>,
    pub voucher_info: Option<Value>,
    pub payment_method: Option<String>,
    pub cash_paid: Option<f64>,
    pub change_amount: Option<f64>,
    pub status: Option<String>,
    pub notes: Option<String>,
    pub created_at: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct BulkTransactionItemRow {
    pub id: String,
    pub product_id: Option<String>,
    pub product_name: Option<String>,
    pub product_sku: Option<String>,
    pub unit_price: Option<f64>,
    pub cost_price: Option<f64>,
    pub quantity: Option<i64>,
    pub subtotal: Option<f64>,
    pub selected_variants: Option<Value>,
    pub discount_applied: Option<Value>,
    pub notes: Option<String>,
    pub status: Option<String>,
}

async fn load_id_set(
    pool: &SqlitePool,
    query: &'static str,
    store_id: Option<&str>,
) -> HashSet<String> {
    let rows = match store_id {
        Some(sid) => sqlx::query(query).bind(sid).fetch_all(pool).await,
        None => sqlx::query(query).fetch_all(pool).await,
    };
    match rows {
        Ok(list) => list
            .into_iter()
            .filter_map(|r| r.try_get::<String, _>(0).ok())
            .collect(),
        Err(_) => HashSet::new(),
    }
}

/// Bulk insert ribuan transaksi + item dalam 1 transaksi SQLite atomik (`BEGIN ... COMMIT`).
/// Jauh lebih cepat dibanding mengirim N query satu per satu lewat IPC JS <-> plugin-sql.
#[tauri::command]
pub async fn bulk_save_transactions(
    app: AppHandle,
    store_id: String,
    batch: Vec<BulkTransactionRecord>,
) -> Result<usize, String> {
    if batch.is_empty() {
        return Ok(0);
    }

    let pool = open_pool(&app).await?;
    let target_store = if !store_id.trim().is_empty() {
        store_id.trim().to_string()
    } else {
        batch[0]
            .transaction
            .store_id
            .clone()
            .unwrap_or_default()
    };

    // Pastikan baris store ada agar foreign key tidak gagal
    if !target_store.is_empty() {
        let _ = sqlx::query(
            "INSERT OR IGNORE INTO stores (id, name, business_type, country, is_public, settings_json) VALUES (?, ?, 'RETAIL', 'Indonesia', 0, '{}')",
        )
        .bind(&target_store)
        .bind("Toko")
        .execute(&pool)
        .await;
    }

    let valid_users = load_id_set(&pool, "SELECT id FROM users", None).await;
    let sid_opt = if target_store.is_empty() {
        None
    } else {
        Some(target_store.as_str())
    };
    let valid_tables = match sid_opt {
        Some(s) => load_id_set(&pool, "SELECT id FROM dining_tables WHERE store_id = ?", Some(s)).await,
        None => load_id_set(&pool, "SELECT id FROM dining_tables", None).await,
    };
    let valid_customers = match sid_opt {
        Some(s) => load_id_set(&pool, "SELECT id FROM customers WHERE store_id = ?", Some(s)).await,
        None => load_id_set(&pool, "SELECT id FROM customers", None).await,
    };
    let valid_products = match sid_opt {
        Some(s) => load_id_set(&pool, "SELECT id FROM products WHERE store_id = ?", Some(s)).await,
        None => load_id_set(&pool, "SELECT id FROM products", None).await,
    };

    let mut db_tx = pool
        .begin()
        .await
        .map_err(|e| format!("Gagal memulai transaksi SQLite: {e}"))?;

    let mut count = 0usize;
    for rec in &batch {
        let t = &rec.transaction;
        let safe_cashier = t
            .cashier_id
            .as_deref()
            .filter(|id| valid_users.contains(*id));
        let safe_table = t
            .table_id
            .as_deref()
            .filter(|id| valid_tables.contains(*id));
        let safe_customer = t
            .customer_id
            .as_deref()
            .filter(|id| valid_customers.contains(*id));

        let mut voucher_obj = match &t.voucher_info {
            Some(Value::Object(map)) => map.clone(),
            _ => serde_json::Map::new(),
        };
        if let Some(raw_cashier) = &t.cashier_id
            && safe_cashier.is_none()
        {
            voucher_obj.insert("_cashier_id".to_string(), Value::String(raw_cashier.clone()));
        }
        let voucher_json = serde_json::to_string(&Value::Object(voucher_obj))
            .unwrap_or_else(|_| "{}".to_string());

        let row_store = t
            .store_id
            .as_deref()
            .filter(|s| !s.is_empty())
            .unwrap_or(&target_store);
        let total_amount = t.total_amount.unwrap_or(0.0);
        let discount_total = t.discount_total.unwrap_or(0.0);
        let cash_paid = t.cash_paid.unwrap_or(0.0);
        let change_amount = t.change_amount.unwrap_or(0.0);
        let status = t.status.as_deref().unwrap_or("Berhasil");
        let created_at = t.created_at.as_deref().unwrap_or("");

        sqlx::query(
            "INSERT OR REPLACE INTO transactions
              (id, local_id, store_id, cashier_id, table_id, customer_id, total_amount, discount_total, voucher_info_json, payment_method, cash_paid, change_amount, status, notes, created_at)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        )
        .bind(&t.id)
        .bind(t.local_id.as_deref())
        .bind(row_store)
        .bind(safe_cashier)
        .bind(safe_table)
        .bind(safe_customer)
        .bind(total_amount)
        .bind(discount_total)
        .bind(&voucher_json)
        .bind(t.payment_method.as_deref())
        .bind(cash_paid)
        .bind(change_amount)
        .bind(status)
        .bind(t.notes.as_deref())
        .bind(created_at)
        .execute(&mut *db_tx)
        .await
        .map_err(|e| format!("Gagal insert transaksi {}: {e}", t.id))?;

        if !rec.items.is_empty() {
            sqlx::query("DELETE FROM transaction_items WHERE transaction_id = ?")
                .bind(&t.id)
                .execute(&mut *db_tx)
                .await
                .map_err(|e| format!("Gagal bersihkan item transaksi {}: {e}", t.id))?;

            for item in &rec.items {
                let safe_prod = item
                    .product_id
                    .as_deref()
                    .filter(|id| valid_products.contains(*id));
                let variants_json = item
                    .selected_variants
                    .as_ref()
                    .and_then(|v| serde_json::to_string(v).ok());
                let discount_json = item
                    .discount_applied
                    .as_ref()
                    .and_then(|v| serde_json::to_string(v).ok());

                sqlx::query(
                    "INSERT OR REPLACE INTO transaction_items
                      (id, transaction_id, product_id, product_name, product_sku, unit_price, cost_price, quantity, subtotal, selected_variants_json, discount_applied_json, notes, status)
                     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
                )
                .bind(&item.id)
                .bind(&t.id)
                .bind(safe_prod)
                .bind(item.product_name.as_deref().unwrap_or("Produk"))
                .bind(item.product_sku.as_deref())
                .bind(item.unit_price.unwrap_or(0.0))
                .bind(item.cost_price.unwrap_or(0.0))
                .bind(item.quantity.unwrap_or(1))
                .bind(item.subtotal.unwrap_or(0.0))
                .bind(variants_json)
                .bind(discount_json)
                .bind(item.notes.as_deref())
                .bind(item.status.as_deref().unwrap_or("Pending"))
                .execute(&mut *db_tx)
                .await
                .map_err(|e| format!("Gagal insert item transaksi {}: {e}", item.id))?;
            }
        }
        count += 1;
    }

    db_tx
        .commit()
        .await
        .map_err(|e| format!("Gagal commit transaksi SQLite: {e}"))?;

    pool.close().await;
    Ok(count)
}

fn csv_escape(s: &str) -> String {
    format!("\"{}\"", s.replace('"', "\"\""))
}

#[derive(Debug, Serialize)]
pub struct ExportCsvResult {
    pub path: String,
    pub rows: usize,
}

/// Ekspor transaksi langsung dari SQLite ke file CSV UTF-8 BOM (streaming, hemat RAM WebView).
#[tauri::command]
pub async fn export_transactions_csv(
    app: AppHandle,
    store_id: String,
    date_from: Option<String>,
    date_to: Option<String>,
    output_path: Option<String>,
) -> Result<ExportCsvResult, String> {
    use tokio::io::AsyncWriteExt;

    let pool = open_pool(&app).await?;
    let target_path = match output_path {
        Some(p) if !p.trim().is_empty() => PathBuf::from(p.trim()),
        _ => {
            let dir = app
                .path()
                .download_dir()
                .or_else(|_| app.path().app_data_dir())
                .map_err(|e| format!("Gagal menemukan folder tujuan: {e}"))?;
            std::fs::create_dir_all(&dir).ok();
            let stamp = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_secs())
                .unwrap_or(0);
            dir.join(format!("zellopos-transaksi-{stamp}.csv"))
        }
    };

    let mut file = tokio::fs::File::create(&target_path)
        .await
        .map_err(|e| format!("Gagal membuat file CSV: {e}"))?;

    // UTF-8 BOM agar Excel langsung membaca karakter UTF-8 dengan benar
    file.write_all(b"\xEF\xBB\xBF")
        .await
        .map_err(|e| format!("Gagal menulis header BOM: {e}"))?;
    file.write_all(
        b"\"ID Struk\",\"Tanggal\",\"Metode\",\"Status\",\"Total\",\"Diskon\",\"Bayar\",\"Kembalian\",\"Catatan\"\n",
    )
    .await
    .map_err(|e| format!("Gagal menulis header CSV: {e}"))?;

    let rows = sqlx::query(
        "SELECT COALESCE(local_id, id) AS code, COALESCE(created_at, '') AS dt,
                COALESCE(payment_method, 'Tunai') AS pm, COALESCE(status, 'Berhasil') AS st,
                COALESCE(total_amount, 0) AS tot, COALESCE(discount_total, 0) AS disc,
                COALESCE(cash_paid, 0) AS paid, COALESCE(change_amount, 0) AS chg,
                COALESCE(notes, '') AS notes
         FROM transactions
         WHERE store_id = ?
           AND (? IS NULL OR created_at >= ?)
           AND (? IS NULL OR created_at <= ?)
         ORDER BY created_at DESC",
    )
    .bind(&store_id)
    .bind(date_from.as_deref())
    .bind(date_from.as_deref())
    .bind(date_to.as_deref())
    .bind(date_to.as_deref())
    .fetch_all(&pool)
    .await
    .map_err(|e| format!("Gagal membaca transaksi SQLite: {e}"))?;

    let mut written = 0usize;
    let mut buf = String::with_capacity(8192);
    for r in &rows {
        let code: String = r.try_get("code").unwrap_or_default();
        let dt: String = r.try_get("dt").unwrap_or_default();
        let pm: String = r.try_get("pm").unwrap_or_default();
        let st: String = r.try_get("st").unwrap_or_default();
        let tot: f64 = r.try_get("tot").unwrap_or(0.0);
        let disc: f64 = r.try_get("disc").unwrap_or(0.0);
        let paid: f64 = r.try_get("paid").unwrap_or(0.0);
        let chg: f64 = r.try_get("chg").unwrap_or(0.0);
        let notes: String = r.try_get("notes").unwrap_or_default();

        buf.push_str(&format!(
            "{},{},{},{},{:.0},{:.0},{:.0},{:.0},{}\n",
            csv_escape(&code),
            csv_escape(&dt),
            csv_escape(&pm),
            csv_escape(&st),
            tot,
            disc,
            paid,
            chg,
            csv_escape(&notes),
        ));
        written += 1;
        if buf.len() >= 16384 {
            file.write_all(buf.as_bytes())
                .await
                .map_err(|e| format!("Gagal menulis baris CSV: {e}"))?;
            buf.clear();
        }
    }
    if !buf.is_empty() {
        file.write_all(buf.as_bytes())
            .await
            .map_err(|e| format!("Gagal menulis baris CSV: {e}"))?;
    }
    file.flush()
        .await
        .map_err(|e| format!("Gagal menutup file CSV: {e}"))?;

    pool.close().await;
    Ok(ExportCsvResult {
        path: target_path.to_string_lossy().to_string(),
        rows: written,
    })
}

/// Hot backup atomik database SQLite (`VACUUM INTO`) yang aman meski WAL sedang aktif.
#[tauri::command]
pub async fn backup_sqlite_db(
    app: AppHandle,
    output_path: Option<String>,
) -> Result<String, String> {
    let pool = open_pool(&app).await?;
    let target_path = match output_path {
        Some(p) if !p.trim().is_empty() => PathBuf::from(p.trim()),
        _ => {
            let dir = app
                .path()
                .download_dir()
                .or_else(|_| app.path().app_data_dir())
                .map_err(|e| format!("Gagal menemukan folder backup: {e}"))?;
            std::fs::create_dir_all(&dir).ok();
            let stamp = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_secs())
                .unwrap_or(0);
            dir.join(format!("zellopos-backup-{stamp}.db"))
        }
    };

    if target_path.exists() {
        let _ = std::fs::remove_file(&target_path);
    }

    let dest_str = target_path.to_string_lossy().to_string();
    sqlx::query("VACUUM INTO ?")
        .bind(&dest_str)
        .execute(&pool)
        .await
        .map_err(|e| format!("Gagal backup SQLite: {e}"))?;

    pool.close().await;
    Ok(dest_str)
}

/// Menyimpan konten teks (mis. CSV UTF-8 BOM) ke path pilihan pengguna atau folder Downloads.
#[tauri::command]
pub async fn save_text_file(
    app: AppHandle,
    filename: String,
    content: String,
    output_path: Option<String>,
    with_bom: Option<bool>,
) -> Result<String, String> {
    use tokio::io::AsyncWriteExt;

    let target_path = match output_path {
        Some(p) if !p.trim().is_empty() => PathBuf::from(p.trim()),
        _ => {
            let dir = app
                .path()
                .download_dir()
                .or_else(|_| app.path().app_data_dir())
                .map_err(|e| format!("Gagal menemukan folder tujuan: {e}"))?;
            std::fs::create_dir_all(&dir).ok();
            let safe_name = filename
                .trim()
                .replace(['/', '\\', ':', '*', '?', '"', '<', '>', '|'], "-");
            let final_name = if safe_name.is_empty() {
                "laporan.csv".to_string()
            } else {
                safe_name
            };
            dir.join(final_name)
        }
    };

    if let Some(parent) = target_path.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent).ok();
        }
    }

    let mut file = tokio::fs::File::create(&target_path)
        .await
        .map_err(|e| format!("Gagal membuat file: {e}"))?;

    if with_bom.unwrap_or(false) {
        file.write_all(b"\xEF\xBB\xBF")
            .await
            .map_err(|e| format!("Gagal menulis BOM UTF-8: {e}"))?;
    }

    file.write_all(content.as_bytes())
        .await
        .map_err(|e| format!("Gagal menulis isi file: {e}"))?;

    file.flush()
        .await
        .map_err(|e| format!("Gagal menutup file: {e}"))?;

    Ok(target_path.to_string_lossy().to_string())
}
