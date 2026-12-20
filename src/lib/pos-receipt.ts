import { type PaperWidth } from "@/lib/pos-hardware"

export interface PosReceiptSettings {
  showLogo: boolean
  storeName: string
  showAddress: boolean
  storeAddress: string
  showPhone: boolean
  storePhone: string
  showHeaderMessage: boolean
  headerMessage: string
  showFooterMessage: boolean
  footerMessage: string
  website: string
  freeSection: string
  showQrCode: boolean
  showCashier: boolean
  showPaymentMethod: boolean
  showWatermark: boolean
  receiptPrefix: string
  paperWidth: PaperWidth
}

export const DEFAULT_RECEIPT_SETTINGS: PosReceiptSettings = {
  showLogo: true,
  storeName: "Tauri POS",
  showAddress: false,
  storeAddress: "Jl. Sudirman No. 12, Jakarta",
  showPhone: true,
  storePhone: "085161787501",
  showHeaderMessage: true,
  headerMessage: "Terima Kasih Telah Berbelanja",
  showFooterMessage: true,
  footerMessage: "Terima Kasih",
  website: "www.tauripos.app",
  freeSection: "",
  showQrCode: true,
  showCashier: false,
  showPaymentMethod: false,
  showWatermark: true,
  receiptPrefix: "",
  paperWidth: "58mm",
}
