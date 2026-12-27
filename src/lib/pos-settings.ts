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
  logo?: string
  qrisImage?: string
  businessType?: string
  province?: string
  city?: string
  operatingDays?: string[]
  openTime?: string
  closeTime?: string
}

export const DEFAULT_STORE_SETTINGS: PosStoreSettings = {
  storeName: "",
  branchName: "",
  address: "",
  phone: "",
  taxId: "",
  receiptFooter: "Terima kasih atas kunjungan Anda!",
  taxEnabled: true,
  taxRate: 11,
  taxMode: "exclusive",
  roundingMode: "none",
  allowOverstock: true,
  autoPrintReceipt: true,
  autoOpenDrawer: true,
  syncEndpoint: "",
  syncInterval: "1m",
  logo: "",
  qrisImage: "",
  businessType: "RETAIL",
  province: "",
  city: "",
  operatingDays: ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"],
  openTime: "08:00",
  closeTime: "21:00",
}
