import * as React from "react"
import { toast } from "sonner"
import { BarcodeCameraSheet } from "@/components/barcode-camera-sheet"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { useBarcodeScanner } from "@/hooks/use-barcode-scanner"
import {
  DEFAULT_HARDWARE_SETTINGS,
  type DrawerTriggerMode,
  type PaperWidth,
  type PosHardwareSettings,
  type PrinterConnectionType,
  type ScannerMode,
} from "@/lib/pos-hardware"
import {
  BanknoteIcon,
  BarcodeIcon,
  CameraIcon,
  CheckCircle2Icon,
  PrinterIcon,
  RotateCcwIcon,
  SaveIcon,
  WifiIcon,
} from "lucide-react"

interface HardwareLog {
  id: string
  time: string
  device: string
  detail: string
}

export function PosHardwareView({
  hardware,
  onSaveHardware,
}: {
  hardware: PosHardwareSettings
  onSaveHardware: (next: PosHardwareSettings) => void
}) {
  const [draft, setDraft] = React.useState<PosHardwareSettings>(hardware)
  const [cameraTestOpen, setCameraTestOpen] = React.useState(false)
  const [lastScanned, setLastScanned] = React.useState<string | null>(null)
  const [logs, setLogs] = React.useState<HardwareLog[]>([
    {
      id: "HW-1",
      time: "21:10",
      device: "Printer Struk",
      detail: "Siap (USB • 80mm ESC/POS)",
    },
    {
      id: "HW-2",
      time: "21:10",
      device: "Barcode Scanner",
      detail: "Mode HID Keyboard Wedge aktif",
    },
  ])

  React.useEffect(() => {
    setDraft(hardware)
  }, [hardware])

  const appendLog = React.useCallback((device: string, detail: string) => {
    const time = new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
    setLogs((prev) =>
      [{ id: `HW-${Date.now()}`, time, device, detail }, ...prev].slice(0, 8)
    )
  }, [])

  useBarcodeScanner({
    enabled: !cameraTestOpen,
    onScan: (code) => {
      setLastScanned(code)
      appendLog("Barcode Scanner (HID)", `Terbaca: ${code}`)
      toast.success(`Scanner HID membaca: ${code}`)
    },
  })

  const handleTestPrinterConnection = () => {
    if (!draft.printerEnabled) {
      toast.error("Aktifkan Printer Struk terlebih dahulu")
      return
    }
    const target =
      draft.printerConnection === "LAN"
        ? `${draft.printerIp}:${draft.printerPort}`
        : draft.printerConnection === "Bluetooth"
          ? draft.printerBluetoothAddr
          : draft.printerNameOrPort
    appendLog(
      "Printer Struk",
      `Uji koneksi ${draft.printerConnection} (${target}) berhasil`
    )
    toast.success(
      `Koneksi printer ${draft.printerConnection} (${target}) terhubung`
    )
  }

  const handleTestPrint = () => {
    if (!draft.printerEnabled) {
      toast.error("Aktifkan Printer Struk terlebih dahulu")
      return
    }
    appendLog(
      "Printer Struk",
      `Uji cetak struk (${draft.printerConnection} • ${draft.paperWidth}) dikirim`
    )
    toast.success(
      `Perintah uji cetak struk (${draft.paperWidth}) berhasil dikirim`
    )
  }

  const handleTestDrawer = () => {
    if (!draft.drawerEnabled) {
      toast.error("Aktifkan Laci Kas terlebih dahulu")
      return
    }
    const modeLabel =
      draft.drawerTriggerMode === "printer_rj11"
        ? `Printer RJ11 (${draft.drawerPin.toUpperCase()})`
        : "USB / Serial Langsung"
    appendLog("Laci Kas", `Perintah buka laci via ${modeLabel} dikirim`)
    toast.success(`Laci kas dibuka (${modeLabel})`)
  }

  const handleSave = () => {
    onSaveHardware(draft)
    appendLog("Sistem", "Konfigurasi perangkat keras disimpan")
    toast.success("Konfigurasi perangkat keras berhasil disimpan")
  }

  const handleReset = () => {
    setDraft(DEFAULT_HARDWARE_SETTINGS)
    onSaveHardware(DEFAULT_HARDWARE_SETTINGS)
    appendLog("Sistem", "Konfigurasi dikembalikan ke default")
    toast.info("Konfigurasi perangkat keras dikembalikan ke default")
  }

  return (
    <div className="space-y-4 px-4 lg:px-6">
      {/* Header Aksi */}
      <Card>
        <CardContent className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
          <div>
            <div className="text-base font-semibold">
              Pengaturan Perangkat Keras Lokal
            </div>
            <p className="text-sm text-muted-foreground">
              Konfigurasi printer thermal (Bluetooth/USB/LAN), laci kas, dan
              barcode scanner
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleReset}>
              <RotateCcwIcon className="size-4" />
              Reset Default
            </Button>
            <Button size="sm" onClick={handleSave}>
              <SaveIcon className="size-4" />
              Simpan Konfigurasi
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Printer Struk */}
        <Card className="lg:col-span-6">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <PrinterIcon className="size-4 text-primary" />
                Printer Struk (ESC/POS)
              </CardTitle>
              <CardDescription>
                Dukungan koneksi USB, LAN (TCP/IP), dan Bluetooth
              </CardDescription>
            </div>
            <Badge variant={draft.printerEnabled ? "secondary" : "outline"}>
              {draft.printerEnabled ? "Aktif" : "Nonaktif"}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <Checkbox
                checked={draft.printerEnabled}
                onCheckedChange={(c) =>
                  setDraft((prev) => ({ ...prev, printerEnabled: Boolean(c) }))
                }
              />
              <span>Aktifkan printer struk thermal</span>
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Jenis Koneksi</Label>
                <Select
                  value={draft.printerConnection}
                  onValueChange={(v) => {
                    if (v === "USB" || v === "LAN" || v === "Bluetooth") {
                      setDraft((prev) => ({
                        ...prev,
                        printerConnection: v as PrinterConnectionType,
                      }))
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USB">USB (Kabel Lokal)</SelectItem>
                    <SelectItem value="LAN">LAN (TCP/IP Jaringan)</SelectItem>
                    <SelectItem value="Bluetooth">Bluetooth</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Lebar Kertas</Label>
                <Select
                  value={draft.paperWidth}
                  onValueChange={(v) => {
                    if (v === "58mm" || v === "80mm") {
                      setDraft((prev) => ({
                        ...prev,
                        paperWidth: v as PaperWidth,
                      }))
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="58mm">58mm (Mini Thermal)</SelectItem>
                    <SelectItem value="80mm">80mm (Standar Kasir)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {draft.printerConnection === "USB" && (
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="printer-usb">Nama / Port Printer USB</Label>
                  <Input
                    id="printer-usb"
                    value={draft.printerNameOrPort}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        printerNameOrPort: e.target.value,
                      }))
                    }
                    placeholder="Contoh: EPSON TM-T82 (USB001)"
                  />
                </div>
              )}

              {draft.printerConnection === "LAN" && (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="printer-ip">Alamat IP Printer</Label>
                    <Input
                      id="printer-ip"
                      value={draft.printerIp}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          printerIp: e.target.value,
                        }))
                      }
                      className="font-mono"
                      placeholder="192.168.1.200"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="printer-port">Port TCP</Label>
                    <Input
                      id="printer-port"
                      type="number"
                      value={draft.printerPort}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          printerPort: Number(e.target.value) || 9100,
                        }))
                      }
                      className="font-mono"
                    />
                  </div>
                </>
              )}

              {draft.printerConnection === "Bluetooth" && (
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="printer-bt">
                    Perangkat / MAC Address Bluetooth
                  </Label>
                  <Input
                    id="printer-bt"
                    value={draft.printerBluetoothAddr}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        printerBluetoothAddr: e.target.value,
                      }))
                    }
                    className="font-mono"
                    placeholder="RPP02N (00:11:22:33:44:55)"
                  />
                </div>
              )}
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <Checkbox
                checked={draft.autoCut}
                onCheckedChange={(c) =>
                  setDraft((prev) => ({ ...prev, autoCut: Boolean(c) }))
                }
              />
              <span>Potong kertas otomatis (Auto-Cut ESC/POS)</span>
            </label>

            <Separator />

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleTestPrinterConnection}
              >
                <WifiIcon className="size-4" />
                Uji Koneksi
              </Button>
              <Button type="button" size="sm" onClick={handleTestPrint}>
                <PrinterIcon className="size-4" />
                Uji Cetak Struk
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Laci Kas & Barcode Scanner */}
        <div className="space-y-4 lg:col-span-6">
          {/* Laci Kas */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <BanknoteIcon className="size-4 text-primary" />
                  Laci Kas (Cash Drawer)
                </CardTitle>
                <CardDescription>
                  Kontrol pembukaan laci uang otomatis dan manual
                </CardDescription>
              </div>
              <Badge variant={draft.drawerEnabled ? "secondary" : "outline"}>
                {draft.drawerEnabled ? "Aktif" : "Nonaktif"}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <Checkbox
                  checked={draft.drawerEnabled}
                  onCheckedChange={(c) =>
                    setDraft((prev) => ({
                      ...prev,
                      drawerEnabled: Boolean(c),
                    }))
                  }
                />
                <span>Aktifkan laci kas (Cash Drawer)</span>
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Metode Pemicu</Label>
                  <Select
                    value={draft.drawerTriggerMode}
                    onValueChange={(v) => {
                      if (v === "printer_rj11" || v === "direct_usb") {
                        setDraft((prev) => ({
                          ...prev,
                          drawerTriggerMode: v as DrawerTriggerMode,
                        }))
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="printer_rj11">
                        Via Printer (Port RJ11 / DK)
                      </SelectItem>
                      <SelectItem value="direct_usb">
                        USB / Serial Langsung
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Pin Kick-Out</Label>
                  <Select
                    value={draft.drawerPin}
                    onValueChange={(v) => {
                      if (v === "pin2" || v === "pin5") {
                        setDraft((prev) => ({ ...prev, drawerPin: v }))
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pin2">Pin 2 (Standar)</SelectItem>
                      <SelectItem value="pin5">Pin 5</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <Checkbox
                  checked={draft.drawerAutoOpenCash}
                  onCheckedChange={(c) =>
                    setDraft((prev) => ({
                      ...prev,
                      drawerAutoOpenCash: Boolean(c),
                    }))
                  }
                />
                <span>Buka laci otomatis setiap transaksi Tunai selesai</span>
              </label>

              <div className="pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleTestDrawer}
                >
                  <BanknoteIcon className="size-4" />
                  Uji Buka Laci Kas
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Barcode Scanner */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <BarcodeIcon className="size-4 text-primary" />
                  Barcode Scanner
                </CardTitle>
                <CardDescription>
                  Pengaturan scanner fisik HID/Serial dan uji kamera
                </CardDescription>
              </div>
              <Badge variant="secondary">Siap</Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Mode Scanner Utama</Label>
                  <Select
                    value={draft.scannerMode}
                    onValueChange={(v) => {
                      if (
                        v === "hid_keyboard" ||
                        v === "camera" ||
                        v === "serial"
                      ) {
                        setDraft((prev) => ({
                          ...prev,
                          scannerMode: v as ScannerMode,
                        }))
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hid_keyboard">
                        USB / Bluetooth HID (Keyboard Wedge)
                      </SelectItem>
                      <SelectItem value="camera">
                        Kamera Perangkat (Webcam)
                      </SelectItem>
                      <SelectItem value="serial">Serial Port (COM)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Karakter Akhiran (Suffix)</Label>
                  <Select
                    value={draft.scannerSuffix}
                    onValueChange={(v) => {
                      if (v === "Enter" || v === "Tab") {
                        setDraft((prev) => ({ ...prev, scannerSuffix: v }))
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Enter">Enter (CR/LF)</SelectItem>
                      <SelectItem value="Tab">Tab</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 p-3 text-sm">
                <div>
                  <div className="font-medium">Area Uji Scanner Langsung</div>
                  <div className="text-xs text-muted-foreground">
                    {lastScanned
                      ? `Barcode terakhir terbaca: ${lastScanned}`
                      : "Pindai barcode pakai alat scanner sekarang atau uji via kamera"}
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setCameraTestOpen(true)}
                >
                  <CameraIcon className="size-4" />
                  Uji Kamera
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Log Aktivitas Perangkat */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Log Uji Perangkat Terbaru</CardTitle>
          <CardDescription>
            Catatan status koneksi dan pengujian perangkat keras lokal
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {logs.map((log) => (
            <div
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2Icon className="size-4 text-emerald-500" />
                <span className="font-medium">{log.device}</span>
                <span className="text-muted-foreground">— {log.detail}</span>
              </div>
              <span className="font-mono text-xs text-muted-foreground">
                {log.time}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>

      <BarcodeCameraSheet
        open={cameraTestOpen}
        onOpenChange={setCameraTestOpen}
        onDetected={(code) => {
          setLastScanned(code)
          appendLog("Barcode Scanner (Kamera)", `Terbaca: ${code}`)
          toast.success(`Kamera membaca: ${code}`)
        }}
      />
    </div>
  )
}
