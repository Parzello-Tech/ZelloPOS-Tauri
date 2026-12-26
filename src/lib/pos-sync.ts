export type SyncEntityType =
  | "Transaksi"
  | "Mutasi Stok"
  | "Produk"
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
