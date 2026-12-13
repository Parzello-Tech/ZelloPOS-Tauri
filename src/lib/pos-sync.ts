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

export const INITIAL_SYNC_QUEUE: PosSyncItem[] = [
  {
    id: "SYNC-101",
    idempotencyKey: "9f8c2a10-4b3e-4d1a-9c21-0068a1b2c3d4",
    entityType: "Transaksi",
    summary: "INV-20261213-0068 • QRIS • Rp 128.000",
    createdAt: "21:48",
    retryCount: 0,
    maxRetries: 5,
    status: "Tertunda",
    payload: {
      invoiceNo: "INV-20261213-0068",
      paymentMethod: "QRIS",
      grandTotal: 128000,
      itemsCount: 4,
    },
  },
  {
    id: "SYNC-100",
    idempotencyKey: "7d3e1b22-8f12-4a90-b552-0067e4f5a6b7",
    entityType: "Transaksi",
    summary: "INV-20261213-0067 • Tunai • Rp 54.000",
    createdAt: "21:35",
    retryCount: 0,
    maxRetries: 5,
    status: "Tertunda",
    payload: {
      invoiceNo: "INV-20261213-0067",
      paymentMethod: "Tunai",
      grandTotal: 54000,
      itemsCount: 2,
    },
  },
  {
    id: "SYNC-099",
    idempotencyKey: "3a1c9f04-2d8b-4e77-8104-mov003c8d9e0",
    entityType: "Mutasi Stok",
    summary: "MOV-003 • Croissant Butter (Opname -1)",
    createdAt: "17:05",
    retryCount: 2,
    maxRetries: 5,
    status: "Gagal",
    errorMessage: "Timeout koneksi server cloud (504 Gateway Timeout)",
    payload: {
      movementId: "MOV-003",
      sku: "SNK-001",
      type: "Opname",
      delta: -1,
      afterStock: 9,
    },
  },
  {
    id: "SYNC-098",
    idempotencyKey: "1b4d8e99-6c2a-4f11-a309-0066f1a2b3c4",
    entityType: "Transaksi",
    summary: "INV-20261213-0066 • Split • Rp 245.000",
    createdAt: "21:14",
    retryCount: 0,
    maxRetries: 5,
    status: "Tersinkron",
    payload: {
      invoiceNo: "INV-20261213-0066",
      paymentMethod: "Split",
      grandTotal: 245000,
      itemsCount: 6,
    },
  },
  {
    id: "SYNC-097",
    idempotencyKey: "5e7f2c33-1a9d-4c88-9012-0065d4e5f6a7",
    entityType: "Retur / Void",
    summary: "INV-20261213-0065 • Refund Kartu • Rp 185.000",
    createdAt: "20:52",
    retryCount: 0,
    maxRetries: 5,
    status: "Tersinkron",
    payload: {
      invoiceNo: "INV-20261213-0065",
      action: "Refund",
      amount: 185000,
    },
  },
]
