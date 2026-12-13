export type TaxMode = "exclusive" | "inclusive"
export type RoundingMode = "none" | "100" | "500" | "1000"
export type SyncInterval = "1m" | "5m" | "manual"

export interface PosStoreSettings {
  storeName: string
  branchName: string
  address: string
  phone: string
  taxId: string
  receiptFooter: string
  taxEnabled: boolean
  taxRate: number
  taxMode: TaxMode
  roundingMode: RoundingMode
  allowOverstock: boolean
  autoPrintReceipt: boolean
  autoOpenDrawer: boolean
  syncEndpoint: string
  syncInterval: SyncInterval
}

export const DEFAULT_STORE_SETTINGS: PosStoreSettings = {
  storeName: "Tauri POS Coffee & Eatery",
  branchName: "Cabang Utama",
  address: "Jl. Merdeka No. 123, Jakarta Pusat",
  phone: "0812-3456-7890",
  taxId: "",
  receiptFooter: "Terima kasih atas kunjungan Anda! Barang yang sudah dibeli dapat diretur sesuai S&K.",
  taxEnabled: true,
  taxRate: 11,
  taxMode: "exclusive",
  roundingMode: "none",
  allowOverstock: true,
  autoPrintReceipt: true,
  autoOpenDrawer: true,
  syncEndpoint: "https://api.toko-anda.local/v1/pos/sync",
  syncInterval: "1m",
}
