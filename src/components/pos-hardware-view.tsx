import * as React from "react"
import { invoke, isTauri } from "@tauri-apps/api/core"
import { toast } from "sonner"
import {
  cut,
  feed,
  line,
  list_thermal_printers,
  print_thermal_printer,
  text,
  title,
  type PrinterInfo,
} from "tauri-plugin-thermal-printer"
import { PageAppBar } from "@/components/page-app-bar"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ensureAndroidPermission } from "@/lib/android-permissions"
import { localDb } from "@/lib/local-db-store"
import {
  type PaperWidth,
  type PosHardwareSettings,
  type PrinterConnectionType,
} from "@/lib/pos-hardware"
import { cn } from "@/lib/utils"
import {
  BluetoothIcon,
  ChevronRightIcon,
  Loader2Icon,
  PlusIcon,
  PrinterIcon,
  ReceiptTextIcon,
  RefreshCwIcon,
  SaveIcon,
  Trash2Icon,
  UsbIcon,
  WifiIcon,
} from "lucide-react"

function validatePrinterSettings(
  settings: PosHardwareSettings
): string | null {
  if (settings.printerConnection === "USB") {
    if (!settings.printerNameOrPort.trim()) {
      return "Pilih atau tambahkan perangkat printer USB terlebih dahulu."
    }
    return null
  }
  if (settings.printerConnection === "LAN") {
    const ip = settings.printerIp.trim()
    if (!ip) {
      return "Masukkan alamat IP printer LAN terlebih dahulu."
    }
    const ipv4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/
    const hostname = /^[a-zA-Z0-9.-]+$/
    if (!ipv4.test(ip) && !hostname.test(ip)) {
      return "Format alamat IP atau host printer LAN tidak valid."
    }
    if (
      !Number.isInteger(settings.printerPort) ||
      settings.printerPort < 1 ||
      settings.printerPort > 65535
    ) {
      return "Port printer LAN harus berupa angka antara 1 sampai 65535."
    }
    return null
  }
  if (!settings.printerBluetoothAddr.trim()) {
    return "Pilih atau masukkan nama/alamat printer Bluetooth terlebih dahulu."
  }
  return null
}

const CONNECTION_OPTIONS: {
  id: PrinterConnectionType
  label: string
  icon: React.ComponentType<{ className?: string }>
}[] = [
  { id: "USB", label: "USB", icon: UsbIcon },
  { id: "LAN", label: "LAN", icon: WifiIcon },
  { id: "Bluetooth", label: "Bluetooth", icon: BluetoothIcon },
]

export function PosHardwareView({
  hardware,
  onSaveHardware,
  onOpenReceipt,
  onBack,
}: {
  hardware: PosHardwareSettings
  onSaveHardware: (next: PosHardwareSettings) => void
  onOpenReceipt?: () => void
  onBack?: () => void
}) {
  const [draft, setDraft] = React.useState<PosHardwareSettings>(hardware)
  const [detectedPrinters, setDetectedPrinters] = React.useState<string[]>([])
  const [detectedBtPrinters, setDetectedBtPrinters] = React.useState<
    PrinterInfo[]
  >([])
  const [customPrinters, setCustomPrinters] = React.useState<string[]>(() => {
    const saved = localDb.readStoreScopedJson<string[]>(
      "custom_printers",
      "default"
    )
    if (Array.isArray(saved)) return saved
    try {
      const legacy = localStorage.getItem("tauri-pos-custom-printers")
      if (legacy) {
        const parsed = JSON.parse(legacy)
        if (Array.isArray(parsed)) return parsed
      }
    } catch {
      // Abaikan error localStorage
    }
    return []
  })
  const [addDeviceOpen, setAddDeviceOpen] = React.useState(false)
  const [newDeviceName, setNewDeviceName] = React.useState("")
  const [scanning, setScanning] = React.useState(false)
  const [scanningBt, setScanningBt] = React.useState(false)
  const [printing, setPrinting] = React.useState(false)

  const printerOptions = React.useMemo(() => {
    const merged = [...detectedPrinters, ...customPrinters]
    if (draft.printerNameOrPort.trim()) {
      merged.push(draft.printerNameOrPort.trim())
    }
    return Array.from(new Set(merged.filter(Boolean)))
  }, [detectedPrinters, customPrinters, draft.printerNameOrPort])

  React.useEffect(() => {
    setDraft(hardware)
  }, [hardware])

  const detectPrinters = React.useCallback(async (showToast: boolean) => {
    if (!isTauri()) {
      if (showToast) {
        toast.info("Deteksi printer langsung tersedia di aplikasi desktop Tauri.")
      }
      return
    }
    setScanning(true)
    try {
      const list = await invoke<string[]>("list_system_printers")
      setDetectedPrinters(list)
      if (showToast) {
        if (list.length === 0) {
          toast.info("Tidak ada printer sistem ditemukan.")
        } else {
          toast.success(`${list.length} printer ditemukan`)
        }
      }
    } catch (err) {
      if (showToast) {
        toast.error(
          err instanceof Error ? err.message : "Gagal mendeteksi printer"
        )
      }
    } finally {
      setScanning(false)
    }
  }, [])

  const detectBluetoothPrinters = React.useCallback(async () => {
    if (!isTauri()) {
      toast.info(
        "Deteksi printer Bluetooth tersedia di aplikasi native Tauri."
      )
      return
    }
    const ok = await ensureAndroidPermission("bluetooth")
    if (!ok) {
      toast.error(
        "Izin Bluetooth belum diberikan. Aktifkan untuk memindai printer Bluetooth."
      )
      return
    }
    setScanningBt(true)
    try {
      const list = await list_thermal_printers()
      const btOnly = list.filter((p) =>
        p.interface_type.toLowerCase().includes("bluetooth")
      )
      const result = btOnly.length > 0 ? btOnly : list
      setDetectedBtPrinters(result)
      if (result.length === 0) {
        toast.info("Tidak ada printer Bluetooth terpasang ditemukan.")
      } else {
        toast.success(`${result.length} printer Bluetooth ditemukan`)
      }
    } catch (err) {
      toast.error(
        typeof err === "string"
          ? err
          : err instanceof Error
            ? err.message
            : "Gagal mendeteksi printer Bluetooth"
      )
    } finally {
      setScanningBt(false)
    }
  }, [])

  const handleAddDevice = () => {
    const name = newDeviceName.trim()
    if (!name) {
      toast.error("Masukkan nama atau port printer")
      return
    }
    const nextCustom = Array.from(new Set([...customPrinters, name]))
    setCustomPrinters(nextCustom)
    localDb.writeStoreScopedJson("custom_printers", "default", nextCustom)
    try {
      localStorage.removeItem("tauri-pos-custom-printers")
    } catch {
      // Abaikan error localStorage
    }
    setDraft((prev) => ({ ...prev, printerNameOrPort: name }))
    setNewDeviceName("")
    setAddDeviceOpen(false)
    toast.success(`Printer "${name}" ditambahkan`)
  }

  const handleDeleteCustomDevice = (name: string) => {
    const nextCustom = customPrinters.filter((p) => p !== name)
    setCustomPrinters(nextCustom)
    localDb.writeStoreScopedJson("custom_printers", "default", nextCustom)
    try {
      localStorage.removeItem("tauri-pos-custom-printers")
    } catch {
      // Abaikan error localStorage
    }
    setDraft((prev) =>
      prev.printerNameOrPort === name
        ? { ...prev, printerNameOrPort: "" }
        : prev
    )
    toast.success(`Printer "${name}" dihapus`)
  }

  const isDirty = React.useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(hardware),
    [draft, hardware]
  )

  const activeConnectionTarget = React.useMemo(() => {
    if (hardware.printerConnection === "LAN") {
      return `LAN • ${hardware.printerIp}:${hardware.printerPort}`
    }
    if (hardware.printerConnection === "Bluetooth") {
      return `Bluetooth • ${hardware.printerBluetoothAddr}`
    }
    return `USB • ${hardware.printerNameOrPort || "Belum dipilih"}`
  }, [hardware])

  const handleSave = () => {
    if (!isDirty) return
    if (draft.printerEnabled) {
      const errorMsg = validatePrinterSettings(draft)
      if (errorMsg) {
        toast.error(errorMsg)
        return
      }
    }
    const normalized: PosHardwareSettings = {
      ...draft,
      printerNameOrPort: draft.printerNameOrPort.trim(),
      printerIp: draft.printerIp.trim(),
      printerBluetoothAddr: draft.printerBluetoothAddr.trim(),
    }
    setDraft(normalized)
    onSaveHardware(normalized)
    toast.success("Pengaturan printer disimpan")
  }

  const handleDetectPrinters = () => detectPrinters(true)

  const handleTestPrint = async () => {
    const errorMsg = validatePrinterSettings(draft)
    if (errorMsg) {
      toast.error(errorMsg)
      return
    }

    const sampleReceipt = [
      "TES CETAK PRINTER",
      "ZELLOPOS",
      "------------------------",
      `Koneksi: ${draft.printerConnection}`,
      `Kertas : ${draft.paperWidth}`,
      new Date().toLocaleString("id-ID"),
      "------------------------",
      "Printer siap digunakan.",
    ].join("\n")

    if (!isTauri()) {
      toast.info("Cetak langsung tersedia saat dijalankan di Tauri.")
      return
    }

    setPrinting(true)
    try {
      if (draft.printerConnection === "LAN") {
        await invoke("print_escpos_lan", {
          ip: draft.printerIp.trim(),
          port: draft.printerPort,
          autoCut: draft.autoCut,
          text: sampleReceipt,
        })
        toast.success(
          `Uji cetak terkirim ke ${draft.printerIp.trim()}:${draft.printerPort}`
        )
      } else if (draft.printerConnection === "USB") {
        await invoke("print_raw_system", {
          printerName: draft.printerNameOrPort.trim(),
          text: sampleReceipt,
          autoCut: draft.autoCut,
        })
        toast.success(`Uji cetak terkirim ke ${draft.printerNameOrPort.trim()}`)
      } else {
        const sections = [
          title("TES CETAK PRINTER", { align: "center" }),
          text("ZELLOPOS", { align: "center", bold: true }),
          line("-"),
          text(`Koneksi: ${draft.printerConnection}`),
          text(`Kertas : ${draft.paperWidth}`),
          text(new Date().toLocaleString("id-ID")),
          line("-"),
          text("Printer siap digunakan.", { align: "center" }),
          feed(2),
          ...(draft.autoCut ? [cut("partial", 1)] : []),
        ]
        await print_thermal_printer({
          printer: draft.printerBluetoothAddr.trim(),
          paper_size: draft.paperWidth === "80mm" ? "Mm80" : "Mm58",
          options: { code_page: 0 },
          sections,
        })
        toast.success(
          `Uji cetak Bluetooth terkirim ke ${draft.printerBluetoothAddr.trim()}`
        )
      }
    } catch (err) {
      toast.error(
        typeof err === "string"
          ? err
          : err instanceof Error
            ? err.message
            : "Uji cetak gagal"
      )
    } finally {
      setPrinting(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pb-6 lg:px-6">
      {/* Sticky Header Printer */}
      <PageAppBar
        title="Printer"
        centerTitle
        backIcon="arrow"
        onBack={onBack}
        backAriaLabel="Kembali"
      />

      {/* Status Printer */}
      <div className="flex items-center justify-between gap-3 rounded-[22px] border border-neutral-100 bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={cn(
              "flex size-11 shrink-0 items-center justify-center rounded-[14px]",
              draft.printerEnabled
                ? "bg-[#F2FBE0] text-[#6FA800] dark:bg-lime-500/20 dark:text-lime-400"
                : "bg-neutral-100 text-neutral-400 dark:bg-muted"
            )}
          >
            <PrinterIcon className="size-5 stroke-[2]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="truncate text-[15px] font-extrabold text-neutral-950 dark:text-foreground">
                Printer Struk
              </p>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold",
                  hardware.printerEnabled
                    ? "bg-[#EEF9CE] text-[#3F6212] dark:bg-lime-500/20 dark:text-lime-300"
                    : "bg-neutral-100 text-neutral-500 dark:bg-muted dark:text-muted-foreground"
                )}
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    hardware.printerEnabled ? "bg-[#7BC100]" : "bg-neutral-400"
                  )}
                />
                {hardware.printerEnabled ? "Aktif" : "Nonaktif"}
              </span>
            </div>
            <p className="mt-0.5 truncate text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
              {hardware.printerEnabled
                ? activeConnectionTarget
                : "Tidak ada printer aktif"}
            </p>
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2">
          <Checkbox
            checked={draft.printerEnabled}
            onCheckedChange={(checked) =>
              setDraft((prev) => ({
                ...prev,
                printerEnabled: Boolean(checked),
              }))
            }
          />
          <span className="text-[13px] font-semibold text-neutral-700 dark:text-muted-foreground">
            Aktif
          </span>
        </label>
      </div>

      {/* Koneksi */}
      <div className="space-y-4 rounded-[22px] border border-neutral-100 bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
        <p className="text-[11.5px] font-bold tracking-[0.14em] text-neutral-500 uppercase dark:text-muted-foreground">
          Koneksi
        </p>

        <div className="grid grid-cols-3 gap-2">
          {CONNECTION_OPTIONS.map((opt) => {
            const Icon = opt.icon
            const isActive = draft.printerConnection === opt.id
            const isInUse =
              hardware.printerEnabled && hardware.printerConnection === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  if (opt.id === "Bluetooth") {
                    void ensureAndroidPermission("bluetooth").then((ok) => {
                      if (!ok) {
                        toast.error(
                          "Izin Bluetooth belum diberikan. Aktifkan untuk memakai printer Bluetooth."
                        )
                      }
                    })
                  }
                  setDraft((prev) => ({ ...prev, printerConnection: opt.id }))
                }}
                className={cn(
                  "relative flex h-11 items-center justify-center gap-1.5 rounded-[14px] border text-[13px] transition-all active:scale-95",
                  isActive
                    ? "border-[#B5E354] bg-[#F2FBE0] font-bold text-neutral-950 dark:border-lime-500/50 dark:bg-lime-500/20 dark:text-lime-200"
                    : "border-neutral-200/80 bg-white font-semibold text-neutral-600 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-muted-foreground"
                )}
              >
                {isInUse && (
                  <span
                    title="Koneksi aktif digunakan"
                    className="absolute top-1.5 right-1.5 size-2 rounded-full bg-[#7BC100]"
                  />
                )}
                <Icon
                  className={cn(
                    "size-4",
                    isActive ? "text-[#6FA800]" : "text-neutral-400"
                  )}
                />
                <span>{opt.label}</span>
              </button>
            )
          })}
        </div>

        {draft.printerConnection === "USB" && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <Label>Perangkat Printer</Label>
              <button
                type="button"
                disabled={scanning}
                onClick={handleDetectPrinters}
                className="inline-flex items-center gap-1 text-[12px] font-bold text-[#6FA800] hover:underline disabled:opacity-50 dark:text-lime-400"
              >
                {scanning ? (
                  <Loader2Icon className="size-3.5 animate-spin" />
                ) : (
                  <RefreshCwIcon className="size-3.5" />
                )}
                <span>Deteksi</span>
              </button>
            </div>

            <Select
              value={draft.printerNameOrPort}
              onValueChange={(val) => {
                if (val) {
                  setDraft((prev) => ({ ...prev, printerNameOrPort: val }))
                }
              }}
            >
              <SelectTrigger className="w-full rounded-[14px] px-3.5 text-sm font-semibold data-[size=default]:h-11">
                <SelectValue placeholder="Pilih printer terdeteksi...">
                  {draft.printerNameOrPort || "Pilih printer terdeteksi..."}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {printerOptions.length === 0 ? (
                  <SelectItem value="__empty__" disabled>
                    Klik &quot;Deteksi&quot; untuk memindai printer
                  </SelectItem>
                ) : (
                  printerOptions.map((name) => (
                    <SelectItem key={name} value={name}>
                      {name}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>

            <Button
              type="button"
              variant="outline"
              onClick={() => setAddDeviceOpen(true)}
              className="h-10 w-full rounded-[14px] border-dashed border-[#B5E354] bg-[#F6FDEA] text-[13px] font-bold text-neutral-900 hover:bg-[#EFFAD9] dark:border-lime-500/40 dark:bg-lime-500/10 dark:text-lime-200"
            >
              <PlusIcon className="size-4 stroke-[2.2]" />
              Add Device
            </Button>

            {customPrinters.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-semibold text-neutral-500 dark:text-muted-foreground">
                  Perangkat Manual
                </p>
                <div className="space-y-1.5">
                  {customPrinters.map((name) => {
                    const isSelected = draft.printerNameOrPort === name
                    return (
                      <div
                        key={name}
                        className={cn(
                          "flex items-center justify-between gap-2 rounded-[12px] border px-3 py-2 text-[12.5px]",
                          isSelected
                            ? "border-[#B5E354] bg-[#F2FBE0]/70 font-bold text-neutral-950 dark:border-lime-500/40 dark:bg-lime-500/10 dark:text-lime-200"
                            : "border-neutral-200/80 bg-neutral-50/60 font-medium text-neutral-700 dark:border-border dark:bg-muted/40 dark:text-foreground"
                        )}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              printerNameOrPort: name,
                            }))
                          }
                          className="min-w-0 flex-1 truncate text-left"
                        >
                          {name}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomDevice(name)}
                          aria-label={`Hapus printer ${name}`}
                          className="flex size-7 shrink-0 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-rose-50 hover:text-rose-600 active:scale-95 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                        >
                          <Trash2Icon className="size-3.5" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {draft.printerConnection === "LAN" && (
          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="printer-ip">Alamat IP</Label>
              <Input
                id="printer-ip"
                value={draft.printerIp}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, printerIp: e.target.value }))
                }
                className="h-11 rounded-[14px] font-mono"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="printer-port">Port</Label>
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
                className="h-11 rounded-[14px] font-mono tabular-nums"
              />
            </div>
          </div>
        )}

        {draft.printerConnection === "Bluetooth" && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="printer-bt">Alamat / Nama Perangkat</Label>
              <button
                type="button"
                disabled={scanningBt}
                onClick={() => void detectBluetoothPrinters()}
                className="inline-flex items-center gap-1 text-[12px] font-bold text-[#6FA800] hover:underline disabled:opacity-50 dark:text-lime-400"
              >
                {scanningBt ? (
                  <Loader2Icon className="size-3.5 animate-spin" />
                ) : (
                  <RefreshCwIcon className="size-3.5" />
                )}
                <span>Deteksi</span>
              </button>
            </div>

            {detectedBtPrinters.length > 0 && (
              <Select
                value={draft.printerBluetoothAddr}
                onValueChange={(val) => {
                  if (val) {
                    setDraft((prev) => ({
                      ...prev,
                      printerBluetoothAddr: val,
                    }))
                  }
                }}
              >
                <SelectTrigger className="w-full rounded-[14px] px-3.5 text-sm font-semibold data-[size=default]:h-11">
                  <SelectValue placeholder="Pilih printer Bluetooth..." />
                </SelectTrigger>
                <SelectContent>
                  {detectedBtPrinters.map((p) => (
                    <SelectItem key={p.identifier} value={p.identifier}>
                      {p.name || p.identifier}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <Input
              id="printer-bt"
              value={draft.printerBluetoothAddr}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  printerBluetoothAddr: e.target.value,
                }))
              }
              placeholder="Contoh: 00:11:22:33:44:55 atau nama printer"
              className="h-11 rounded-[14px] font-mono"
            />
            <p className="text-[11.5px] text-neutral-500 dark:text-muted-foreground">
              Terhubung ke plugin native `tauri-plugin-thermal-printer` (Bluetooth SPP).
            </p>
          </div>
        )}
      </div>

      {/* Kertas */}
      <div className="space-y-4 rounded-[22px] border border-neutral-100 bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
        <p className="text-[11.5px] font-bold tracking-[0.14em] text-neutral-500 uppercase dark:text-muted-foreground">
          Kertas
        </p>

        <div className="grid grid-cols-2 gap-2">
          {(["58mm", "80mm"] as PaperWidth[]).map((size) => {
            const isActive = draft.paperWidth === size
            return (
              <button
                key={size}
                type="button"
                onClick={() =>
                  setDraft((prev) => ({ ...prev, paperWidth: size }))
                }
                className={cn(
                  "h-11 rounded-[14px] border text-[14px] transition-all active:scale-95",
                  isActive
                    ? "border-[#B5E354] bg-[#F2FBE0] font-bold text-neutral-950 dark:border-lime-500/50 dark:bg-lime-500/20 dark:text-lime-200"
                    : "border-neutral-200/80 bg-white font-semibold text-neutral-600 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-muted-foreground"
                )}
              >
                {size}
              </button>
            )
          })}
        </div>

        <label className="flex cursor-pointer items-center justify-between pt-1">
          <span className="text-[13.5px] font-semibold text-neutral-800 dark:text-foreground">
            Potong otomatis
          </span>
          <Checkbox
            checked={draft.autoCut}
            onCheckedChange={(checked) =>
              setDraft((prev) => ({ ...prev, autoCut: Boolean(checked) }))
            }
          />
        </label>
      </div>

      {/* Shortcut ke Kustomisasi Struk */}
      {onOpenReceipt && (
        <button
          type="button"
          onClick={onOpenReceipt}
          className="flex w-full items-center justify-between gap-3 rounded-[20px] border border-neutral-100 bg-white px-4 py-3.5 text-left shadow-[0_2px_10px_rgba(0,0,0,0.02)] transition-colors hover:border-[#B5E354] active:scale-[0.99] dark:border-border dark:bg-card"
        >
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-[13px] bg-[#F2FBE0] text-[#6FA800] dark:bg-lime-500/20 dark:text-lime-400">
              <ReceiptTextIcon className="size-4.5 stroke-[2]" />
            </div>
            <div>
              <p className="text-[14px] font-bold text-neutral-950 dark:text-foreground">
                Kustomisasi Struk
              </p>
              <p className="text-[11.5px] text-neutral-500 dark:text-muted-foreground">
                Lebar kertas {draft.paperWidth} tersinkronisasi
              </p>
            </div>
          </div>
          <ChevronRightIcon className="size-4.5 shrink-0 text-neutral-400" />
        </button>
      )}

      {/* Aksi */}
      <div className="grid grid-cols-2 gap-2.5 pt-1">
        <Button
          type="button"
          variant="outline"
          disabled={!draft.printerEnabled || printing}
          onClick={() => void handleTestPrint()}
          className="h-12 rounded-[14px] font-bold"
        >
          {printing ? (
            <Loader2Icon className="size-4 animate-spin" />
          ) : (
            <PrinterIcon className="size-4" />
          )}
          Uji Cetak
        </Button>
        <Button
          type="button"
          disabled={!isDirty}
          onClick={handleSave}
          className={cn(
            "h-12 w-full rounded-[14px] font-bold",
            isDirty
              ? "bg-[#A3E60D] text-neutral-950 hover:bg-[#95D60A]"
              : "cursor-not-allowed bg-neutral-200 text-neutral-400 hover:bg-neutral-200 dark:bg-muted dark:text-muted-foreground"
          )}
        >
          <SaveIcon className="size-4" />
          Simpan
        </Button>
      </div>

      {/* Drawer Add Device (Custom Printer) */}
      <Drawer open={addDeviceOpen} onOpenChange={setAddDeviceOpen}>
        <DrawerContent className="sm:mx-auto sm:max-w-md sm:border-x">
          <DrawerHeader className="px-5 pt-4 pb-2 text-left">
            <DrawerTitle className="text-[17px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
              Add Device
            </DrawerTitle>
          </DrawerHeader>
          <div className="space-y-1.5 px-5 py-2">
            <Label htmlFor="custom-printer-name">Nama / Port Printer</Label>
            <Input
              id="custom-printer-name"
              value={newDeviceName}
              onChange={(e) => setNewDeviceName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAddDevice()
              }}
              placeholder="Contoh: POS-58 (USB002)"
              className="h-11 rounded-[14px]"
            />
          </div>
          <DrawerFooter className="flex-row gap-2.5 px-5 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <DrawerClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 flex-1 rounded-[14px] font-bold"
                />
              }
            >
              Batal
            </DrawerClose>
            <Button
              type="button"
              onClick={handleAddDevice}
              className="h-11 flex-[1.4] rounded-[14px] bg-[#A3E60D] font-bold text-neutral-950 hover:bg-[#95D60A]"
            >
              <PlusIcon className="size-4 stroke-[2.3]" />
              Tambah
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  )
}
