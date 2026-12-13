export type PrinterConnectionType = "USB" | "LAN" | "Bluetooth"
export type PaperWidth = "58mm" | "80mm"
export type DrawerTriggerMode = "printer_rj11" | "direct_usb"
export type ScannerMode = "hid_keyboard" | "camera" | "serial"

export interface PosHardwareSettings {
  printerEnabled: boolean
  printerConnection: PrinterConnectionType
  printerNameOrPort: string
  printerIp: string
  printerPort: number
  printerBluetoothAddr: string
  paperWidth: PaperWidth
  autoCut: boolean
  drawerEnabled: boolean
  drawerTriggerMode: DrawerTriggerMode
  drawerPin: "pin2" | "pin5"
  drawerAutoOpenCash: boolean
  scannerMode: ScannerMode
  scannerSuffix: "Enter" | "Tab"
}

export const DEFAULT_HARDWARE_SETTINGS: PosHardwareSettings = {
  printerEnabled: true,
  printerConnection: "USB",
  printerNameOrPort: "EPSON TM-T82 (USB001)",
  printerIp: "192.168.1.200",
  printerPort: 9100,
  printerBluetoothAddr: "RPP02N (00:11:22:33:44:55)",
  paperWidth: "80mm",
  autoCut: true,
  drawerEnabled: true,
  drawerTriggerMode: "printer_rj11",
  drawerPin: "pin2",
  drawerAutoOpenCash: true,
  scannerMode: "hid_keyboard",
  scannerSuffix: "Enter",
}
