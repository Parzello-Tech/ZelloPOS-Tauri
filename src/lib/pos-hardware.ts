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
  printerEnabled: false,
  printerConnection: "USB",
  printerNameOrPort: "",
  printerIp: "",
  printerPort: 9100,
  printerBluetoothAddr: "",
  paperWidth: "58mm",
  autoCut: true,
  drawerEnabled: false,
  drawerTriggerMode: "printer_rj11",
  drawerPin: "pin2",
  drawerAutoOpenCash: false,
  scannerMode: "hid_keyboard",
  scannerSuffix: "Enter",
}
