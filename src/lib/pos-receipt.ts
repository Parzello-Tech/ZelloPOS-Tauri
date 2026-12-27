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
  storeName: "Toko Saya",
  showAddress: false,
  storeAddress: "",
  showPhone: false,
  storePhone: "",
  showHeaderMessage: true,
  headerMessage: "Terima Kasih Telah Berbelanja",
  showFooterMessage: true,
  footerMessage: "Terima Kasih",
  website: "",
  freeSection: "",
  showQrCode: false,
  showCashier: false,
  showPaymentMethod: false,
  showWatermark: true,
  receiptPrefix: "",
  paperWidth: "58mm",
}
