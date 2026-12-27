/**
 * Mapper antara SyncQueueRow (SQLite/outbox tunggal) dan model tampilan PosSyncView.
 */

import { type SyncQueueRow } from "@/lib/local-db"

export type SyncEntityType =
  | "Transaksi"
  | "Mutasi Stok"
  | "Produk"
  | "Kategori"
  | "Toko"
  | "Pelanggan"
  | "Shift"
  | "Retur / Void"

export type SyncItemStatus = "Tertunda" | "Mengunggah" | "Tersinkron" | "Gagal"

export interface PosSyncItem {
  id: string
  idempotencyKey: string
  entityType: SyncEntityType
  summary: string
  createdAt: string
  retryCount: number
  maxRetries: number
  status: SyncItemStatus
  errorMessage?: string
  payload: Record<string, unknown>
}

export const INITIAL_SYNC_QUEUE: PosSyncItem[] = []

function mapEntityLabel(row: SyncQueueRow, payload: Record<string, unknown>): SyncEntityType {
  if (row.entity_type === "transaction") {
    return row.operation === "UPDATE" ? "Retur / Void" : "Transaksi"
  }
  if (row.entity_type === "stock_history") return "Mutasi Stok"
  if (row.entity_type === "product") return "Produk"
  if (row.entity_type === "category") return "Kategori"
  if (row.entity_type === "store") return "Toko"
  if (row.entity_type === "customer") return "Pelanggan"
  if (row.entity_type === "shift") return "Shift"
  void payload
  return "Transaksi"
}

function mapStatusLabel(status: SyncQueueRow["status"]): SyncItemStatus {
  switch (status) {
    case "synced":
      return "Tersinkron"
    case "syncing":
      return "Mengunggah"
    case "failed":
      return "Gagal"
    case "pending":
    default:
      return "Tertunda"
  }
}

function buildSummary(row: SyncQueueRow, payload: Record<string, unknown>): string {
  if (row.entity_type === "transaction") {
    if (row.operation === "UPDATE") {
      return `Status transaksi → ${String(payload.status ?? "Diperbarui")}`
    }
    const tx = payload.transaction as Record<string, unknown> | undefined
    const label = String(tx?.local_id ?? tx?.id ?? row.entity_id)
    const method = String(tx?.payment_method ?? "Tunai")
    const amount = Math.round(Number(tx?.total_amount ?? 0)).toLocaleString("id-ID")
    return `${label} • ${method} • Rp ${amount}`
  }
  if (row.entity_type === "product") {
    const name = String(payload.name ?? row.entity_id)
    return `${row.operation === "DELETE" ? "Hapus" : row.operation === "INSERT" ? "Tambah" : "Ubah"} produk: ${name}`
  }
  if (row.entity_type === "category") {
    const name = String(payload.name ?? row.entity_id)
    return `${row.operation === "DELETE" ? "Hapus" : "Simpan"} kategori: ${name}`
  }
  if (row.entity_type === "stock_history") {
    const name = String(payload.product_name ?? row.entity_id)
    const delta = Number(payload.quantity_change ?? 0)
    return `Stok ${name} (${delta >= 0 ? "+" : ""}${delta})`
  }
  if (row.entity_type === "store") {
    return `Perbarui toko: ${String(payload.name ?? row.entity_id)}`
  }
  if (row.entity_type === "shift") {
    return `Shift kasir (${String(payload.status ?? "open")})`
  }
  return `${row.entity_type} • ${row.entity_id}`
}

export function mapSyncQueueRowToUi(row: SyncQueueRow): PosSyncItem {
  let payload: Record<string, unknown> = {}
  try {
    payload = JSON.parse(row.payload_json) as Record<string, unknown>
  } catch {
    payload = {}
  }

  const dt = row.created_at ? new Date(row.created_at) : new Date()
  const createdAt = Number.isNaN(dt.getTime())
    ? row.created_at
    : dt.toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })

  return {
    id: row.id,
    idempotencyKey: row.idempotency_key,
    entityType: mapEntityLabel(row, payload),
    summary: buildSummary(row, payload),
    createdAt,
    retryCount: row.retry_count,
    maxRetries: row.max_retries,
    status: mapStatusLabel(row.status),
    errorMessage: row.last_error ?? undefined,
    payload,
  }
}
