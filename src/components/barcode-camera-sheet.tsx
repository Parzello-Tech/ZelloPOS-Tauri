import * as React from "react"
import { CachedImage } from "@/components/cached-image"
import { Input } from "@/components/ui/input"
import { Drawer, DrawerClose, DrawerContent } from "@/components/ui/drawer"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { tr, useI18n } from "@/hooks/use-app-lang"
import { ensureAndroidPermission } from "@/lib/android-permissions"
import { isAndroidNativeApp } from "@/lib/back-handler"
import { formatRupiah } from "@/lib/pos-catalog"
import { cn } from "@/lib/utils"
import {
  AlertTriangleIcon,
  ArrowLeftRightIcon,
  CheckIcon,
  FlashlightIcon,
  MinusIcon,
  PackageIcon,
  PlusIcon,
  ScanBarcodeIcon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

export interface BarcodeSessionItem {
  key: string
  name: string
  subtitle?: string
  image?: string
  unitPrice: number
  qty: number
}

interface DetectedBarcode {
  rawValue?: string
}

interface BarcodeDetectorInstance {
  detect: (source: HTMLVideoElement) => Promise<DetectedBarcode[]>
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorInstance
}

declare global {
  interface Window {
    BarcodeDetector?: BarcodeDetectorConstructor
  }
}

export function BarcodeCameraSheet({
  open,
  onOpenChange,
  onDetected,
  title,
  showSessionPanel = false,
  sessionItems = [],
  onUpdateSessionQty,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDetected: (code: string) => void
  title?: string
  showSessionPanel?: boolean
  sessionItems?: BarcodeSessionItem[]
  onUpdateSessionQty?: (key: string, delta: number) => void
}) {
  const { t } = useI18n()
  const resolvedTitle = title ?? t("Scan SKU / Barcode", "Scan SKU / Barcode")
  const videoRef = React.useRef<HTMLVideoElement | null>(null)
  const streamRef = React.useRef<MediaStream | null>(null)
  const lastScanRef = React.useRef<{ code: string; time: number }>({
    code: "",
    time: 0,
  })
  const onDetectedRef = React.useRef(onDetected)

  const [cameras, setCameras] = React.useState<MediaDeviceInfo[]>([])
  const [selectedDeviceId, setSelectedDeviceId] = React.useState<string>("")
  const [cameraError, setCameraError] = React.useState<string | null>(null)
  const [isDetectorSupported, setIsDetectorSupported] = React.useState(true)
  const [lastCode, setLastCode] = React.useState<string | null>(null)
  const [manualCode, setManualCode] = React.useState("")
  const [cameraRetryTick, setCameraRetryTick] = React.useState(0)
  const [torchOn, setTorchOn] = React.useState(false)
  const isAndroid = React.useMemo(
    () =>
      isAndroidNativeApp() ||
      (typeof navigator !== "undefined" &&
        /android/i.test(navigator.userAgent)),
    []
  )

  React.useEffect(() => {
    onDetectedRef.current = onDetected
  }, [onDetected])

  const stopCamera = React.useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setTorchOn(false)
  }, [])

  const handleToggleTorch = React.useCallback(async () => {
    const track = streamRef.current?.getVideoTracks?.()[0]
    if (!track) {
      toast.info(t("Kamera belum aktif", "Camera is not active"))
      return
    }
    try {
      const capabilities = track.getCapabilities?.() as
        | (MediaTrackCapabilities & { torch?: boolean })
        | undefined
      if (capabilities && !capabilities.torch) {
        toast.info(
          t(
            "Lampu flash tidak didukung di perangkat ini",
            "Flashlight is not supported on this device"
          )
        )
        return
      }
      const next = !torchOn
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      })
      setTorchOn(next)
    } catch {
      toast.info(
        t(
          "Lampu flash tidak tersedia di kamera ini",
          "Flashlight is not available on this camera"
        )
      )
    }
  }, [torchOn, t])

  const handleSwitchCamera = React.useCallback(() => {
    if (cameras.length < 2) {
      toast.info(t("Hanya 1 kamera tersedia", "Only 1 camera available"))
      return
    }
    const currentIdx = cameras.findIndex(
      (c) => c.deviceId === selectedDeviceId
    )
    const nextIdx = (currentIdx + 1) % cameras.length
    setSelectedDeviceId(cameras[nextIdx].deviceId)
  }, [cameras, selectedDeviceId, t])

  const triggerCode = React.useCallback((code: string) => {
    const trimmed = code.trim()
    if (!trimmed) return
    const now = Date.now()
    if (
      lastScanRef.current.code === trimmed &&
      now - lastScanRef.current.time < 1500
    ) {
      return
    }
    lastScanRef.current = { code: trimmed, time: now }
    setLastCode(trimmed)
    onDetectedRef.current(trimmed)
  }, [])

  React.useEffect(() => {
    if (!open) {
      stopCamera()
      setCameraError(null)
      setLastCode(null)
      setManualCode("")
      return
    }

    let cancelled = false
    let intervalId: number | undefined

    async function startCamera() {
      setCameraError(null)
      const hasCam = await ensureAndroidPermission("camera")
      if (cancelled) return
      if (!hasCam) {
        setCameraError(
          tr(
            "Izin kamera belum diberikan. Ketuk tombol di bawah untuk mengizinkan akses kamera.",
            "Camera permission not granted. Tap the button below to allow camera access."
          )
        )
        return
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          tr("Kamera tidak didukung.", "Camera is not supported.")
        )
        return
      }

      try {
        const constraints: MediaStreamConstraints = {
          video: selectedDeviceId
            ? { deviceId: { exact: selectedDeviceId } }
            : { facingMode: { ideal: "environment" } },
          audio: false,
        }
        const stream = await navigator.mediaDevices.getUserMedia(constraints)
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }

        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play()
        }

        const currentTrackDeviceId =
          stream.getVideoTracks()[0]?.getSettings?.().deviceId ?? ""
        const devices = await navigator.mediaDevices.enumerateDevices()
        const videoDevices = devices.filter((d) => d.kind === "videoinput")
        setCameras(videoDevices)
        if (!selectedDeviceId) {
          if (currentTrackDeviceId) {
            setSelectedDeviceId(currentTrackDeviceId)
          } else if (videoDevices.length > 0) {
            const rearCam =
              videoDevices.find((d) =>
                /back|rear|environment|belakang/i.test(d.label)
              ) ?? videoDevices[videoDevices.length - 1]
            setSelectedDeviceId(rearCam.deviceId)
          }
        }

        const Detector = window.BarcodeDetector
        if (!Detector) {
          setIsDetectorSupported(false)
          return
        }
        setIsDetectorSupported(true)

        const detector = new Detector({
          formats: [
            "ean_13",
            "ean_8",
            "code_128",
            "code_39",
            "upc_a",
            "upc_e",
            "qr_code",
          ],
        })

        intervalId = window.setInterval(async () => {
          const video = videoRef.current
          if (!video || video.readyState < 2) return
          try {
            const barcodes = await detector.detect(video)
            if (barcodes.length > 0 && barcodes[0].rawValue) {
              triggerCode(barcodes[0].rawValue)
            }
          } catch {
            // Abaikan error deteksi frame tunggal
          }
        }, 250)
      } catch (err) {
        if (!cancelled) {
          setCameraError(
            err instanceof Error
              ? err.message
              : tr("Akses kamera ditolak.", "Camera access denied.")
          )
        }
      }
    }

    startCamera()

    return () => {
      cancelled = true
      if (intervalId !== undefined) {
        window.clearInterval(intervalId)
      }
      stopCamera()
    }
  }, [open, selectedDeviceId, stopCamera, triggerCode, cameraRetryTick])

  const totalQty = React.useMemo(
    () => sessionItems.reduce((sum, item) => sum + item.qty, 0),
    [sessionItems]
  )
  const totalAmount = React.useMemo(
    () => sessionItems.reduce((sum, item) => sum + item.unitPrice * item.qty, 0),
    [sessionItems]
  )

  return (
    <Drawer showSwipeHandle={false} open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="flex h-[88dvh] max-h-[88dvh] flex-col overflow-hidden rounded-t-[28px] border-0 bg-[#0D100F] p-0 sm:mx-auto sm:max-w-md sm:border-x sm:border-border/40">
        {/* Camera Viewport Section */}
        <div className="relative min-h-[46%] flex-1 w-full overflow-hidden bg-[#0D100F]">
          {cameraError ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 pb-8 text-center text-xs text-white/80">
              <AlertTriangleIcon className="size-8 text-amber-400" />
              <p className="max-w-[260px] leading-relaxed">{cameraError}</p>
              <button
                type="button"
                onClick={() => setCameraRetryTick((n) => n + 1)}
                className="rounded-full bg-[#A3E60D] px-5 py-2.5 text-[12.5px] font-bold text-neutral-950 transition-colors hover:bg-[#95D60A] active:scale-95"
              >
                {t("Izinkan Kamera", "Allow Camera")}
              </button>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                muted
                playsInline
                className="h-full w-full object-cover"
              />
              {/* Viewfinder Cutout + Lime Corner Brackets + Animated Scan Line */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-5">
                <div className="relative h-44 w-[72%] max-w-[290px] shadow-[0_0_0_9999px_rgba(0,0,0,0.48)]">
                  {/* Top-Left Corner */}
                  <span className="absolute top-0 left-0 h-7 w-7 border-t-[4px] border-l-[4px] border-[#9DE100]" />
                  {/* Top-Right Corner */}
                  <span className="absolute top-0 right-0 h-7 w-7 border-t-[4px] border-r-[4px] border-[#9DE100]" />
                  {/* Bottom-Left Corner */}
                  <span className="absolute bottom-0 left-0 h-7 w-7 border-b-[4px] border-l-[4px] border-[#9DE100]" />
                  {/* Bottom-Right Corner */}
                  <span className="absolute right-0 bottom-0 h-7 w-7 border-r-[4px] border-b-[4px] border-[#9DE100]" />
                  {/* Glowing Horizontal Laser Line */}
                  <span className="animate-barcode-scan-line absolute inset-x-2 h-[3px] rounded-full bg-[#9DE100] shadow-[0_0_12px_2px_rgba(157,225,0,0.85)]" />
                </div>
              </div>
              {!isDetectorSupported && (
                <div className="absolute bottom-9 left-1/2 -translate-x-1/2 rounded-full bg-black/75 px-3 py-1 text-[11px] font-medium text-amber-300 md:backdrop-blur-sm">
                  {t(
                    "Auto-scan tidak didukung di browser ini",
                    "Auto-scan is not supported in this browser"
                  )}
                </div>
              )}
            </>
          )}

          {/* Overlaid Header Controls */}
          <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-4 pt-4 pb-3 bg-gradient-to-b from-black/70 via-black/35 to-transparent">
            <button
              type="button"
              onClick={handleToggleTorch}
              aria-label={
                torchOn
                  ? t("Matikan senter", "Turn off flashlight")
                  : t("Nyalakan senter", "Turn on flashlight")
              }
              className={cn(
                "flex size-10 items-center justify-center rounded-full transition-colors active:scale-95",
                torchOn
                  ? "bg-[#9DE100] text-neutral-950"
                  : "text-white hover:bg-white/15"
              )}
            >
              <FlashlightIcon className="size-5 stroke-[2]" />
            </button>

            <h2 className="text-[16.5px] font-bold tracking-tight text-white">
              {resolvedTitle}
            </h2>

            <div className="flex items-center gap-1">
              {isAndroid ? (
                <button
                  type="button"
                  onClick={handleSwitchCamera}
                  aria-label={t("Ganti kamera", "Switch camera")}
                  className="flex size-10 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15 active:scale-95"
                >
                  <ArrowLeftRightIcon className="size-5 stroke-[2]" />
                </button>
              ) : (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    aria-label={t("Pilih kamera", "Select camera")}
                    className="flex size-10 items-center justify-center rounded-full text-white outline-none transition-colors hover:bg-white/15 active:scale-95"
                  >
                    <ArrowLeftRightIcon className="size-5 stroke-[2]" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    sideOffset={8}
                    className="w-60 rounded-2xl border border-neutral-100 p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.2)] dark:border-border"
                  >
                    <DropdownMenuGroup>
                      <DropdownMenuLabel className="px-2.5 py-1.5 text-[11px] font-bold tracking-[0.1em] text-neutral-400 uppercase dark:text-muted-foreground">
                        {t("Pilih Kamera", "Select Camera")}
                      </DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      {cameras.length === 0 ? (
                        <DropdownMenuItem disabled className="rounded-xl px-2.5 py-2 text-xs">
                          {t("Kamera belum terdeteksi", "No camera detected")}
                        </DropdownMenuItem>
                      ) : (
                        cameras.map((cam, idx) => {
                          const isSelected = cam.deviceId === selectedDeviceId
                          return (
                            <DropdownMenuItem
                              key={cam.deviceId || idx}
                              onClick={() => setSelectedDeviceId(cam.deviceId)}
                              className={cn(
                                "flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-[13px] font-medium",
                                isSelected &&
                                  "bg-[#F2F9E4] font-bold text-neutral-950 focus:bg-[#ECF7D7] dark:bg-primary/15 dark:text-foreground"
                              )}
                            >
                              <span className="truncate">
                                {cam.label ||
                                  t(`Kamera ${idx + 1}`, `Camera ${idx + 1}`)}
                              </span>
                              {isSelected && (
                                <CheckIcon className="size-4 shrink-0 stroke-[2.5] text-[#6FA800] dark:text-lime-400" />
                              )}
                            </DropdownMenuItem>
                          )
                        })
                      )}
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              <DrawerClose
                aria-label={t("Tutup", "Close")}
                className="flex size-10 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15 active:scale-95"
              >
                <XIcon className="size-5 stroke-[2.2]" />
              </DrawerClose>
            </div>
          </div>
        </div>

        {/* Bottom White Sheet Panel */}
        <div className="relative z-10 -mt-6 flex max-h-[48%] min-h-[260px] flex-col rounded-t-[28px] bg-white dark:bg-card">
          {/* Drag Handle Pill */}
          <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-neutral-200 dark:bg-muted-foreground/30" />

          {showSessionPanel ? (
            <>
              {/* Header: Sesi Scan Ini */}
              <div className="flex shrink-0 items-center justify-between px-5 pt-3.5 pb-2.5">
                <h3 className="text-[15.5px] font-bold tracking-tight text-neutral-950 dark:text-foreground">
                  {t("Sesi Scan Ini", "Current Scan Session")}
                </h3>
                <span className="text-[13.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                  {t(
                    `${totalQty} Item`,
                    `${totalQty} ${totalQty === 1 ? "Item" : "Items"}`
                  )}
                </span>
              </div>

              {/* Scrollable Scanned Items List or Empty State */}
              <div className="flex-1 overflow-y-auto px-5 py-2">
                {sessionItems.length === 0 ? (
                  <div className="flex h-full min-h-[120px] flex-col items-center justify-center gap-2.5 text-center">
                    <ScanBarcodeIcon className="size-9 stroke-[1.6] text-neutral-400/70 dark:text-muted-foreground/50" />
                    <p className="text-[13.5px] font-medium text-neutral-400 dark:text-muted-foreground">
                      {t(
                        "Arahkan kamera ke barcode produk",
                        "Point the camera at a product barcode"
                      )}
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-2 pb-2">
                    {sessionItems.map((item) => (
                      <li
                        key={item.key}
                        className="flex items-center gap-3 rounded-2xl border border-neutral-100 bg-neutral-50/80 p-2.5 dark:border-border dark:bg-muted/40"
                      >
                        {item.image ? (
                          <CachedImage
                            src={item.image}
                            alt={item.name}
                            className="size-11 shrink-0 rounded-xl border border-neutral-100 object-cover dark:border-border"
                          />
                        ) : (
                          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white text-neutral-400 shadow-2xs dark:bg-muted dark:text-muted-foreground">
                            <PackageIcon className="size-5 stroke-[1.8]" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13.5px] font-bold leading-tight text-neutral-950 dark:text-foreground">
                            {item.name}
                          </p>
                          <p className="mt-0.5 truncate text-[11.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                            {item.subtitle
                              ? `${item.subtitle} • ${formatRupiah(item.unitPrice)}`
                              : formatRupiah(item.unitPrice)}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span className="text-[12.5px] font-extrabold text-neutral-950 dark:text-foreground">
                            {formatRupiah(item.unitPrice * item.qty)}
                          </span>
                          {onUpdateSessionQty ? (
                            <div className="flex items-center gap-1.5 rounded-full bg-white p-0.5 ring-1 ring-neutral-200 dark:bg-card dark:ring-border">
                              <button
                                type="button"
                                onClick={() => onUpdateSessionQty(item.key, -1)}
                                aria-label={t(
                                  "Kurangi jumlah",
                                  "Decrease quantity"
                                )}
                                className="flex size-6 items-center justify-center rounded-full text-neutral-700 hover:bg-neutral-100 active:scale-90 dark:text-foreground dark:hover:bg-muted"
                              >
                                <MinusIcon className="size-3.5 stroke-[2.2]" />
                              </button>
                              <span className="min-w-[18px] text-center text-[12px] font-bold text-neutral-950 dark:text-foreground">
                                {item.qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateSessionQty(item.key, 1)}
                                aria-label={t(
                                  "Tambah jumlah",
                                  "Increase quantity"
                                )}
                                className="flex size-6 items-center justify-center rounded-full bg-[#A3E60D] text-neutral-950 hover:bg-[#95D60A] active:scale-90"
                              >
                                <PlusIcon className="size-3.5 stroke-[2.4]" />
                              </button>
                            </div>
                          ) : (
                            <span className="rounded-full bg-[#EEF9CE] px-2 py-0.5 text-[11px] font-bold text-[#3F6212] dark:bg-lime-500/20 dark:text-lime-300">
                              x{item.qty}
                            </span>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Footer: Total Sesi + Selesai Button */}
              <div className="flex shrink-0 items-center justify-between border-t border-neutral-100 bg-white px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] dark:border-border dark:bg-card">
                <div>
                  <p className="text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                    {t("Total Sesi", "Session Total")}
                  </p>
                  <p className="text-[19px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                    {formatRupiah(totalAmount)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  className="rounded-[14px] bg-[#A3E60D] px-6 py-3 text-[15px] font-bold text-neutral-950 transition-colors hover:bg-[#95D60A] active:scale-[0.98]"
                >
                  {t("Selesai", "Done")}
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col justify-between px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              <div className="flex flex-col items-center justify-center gap-2 py-4 text-center">
                <ScanBarcodeIcon className="size-9 stroke-[1.6] text-neutral-400/70 dark:text-muted-foreground/50" />
                <p className="text-[13.5px] font-medium text-neutral-400 dark:text-muted-foreground">
                  {lastCode
                    ? t(`Terdeteksi: ${lastCode}`, `Detected: ${lastCode}`)
                    : t(
                        "Arahkan kamera ke barcode produk",
                        "Point the camera at a product barcode"
                      )}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Input
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      triggerCode(manualCode)
                      setManualCode("")
                    }
                  }}
                  placeholder={t(
                    "Ketik SKU / barcode manual...",
                    "Enter SKU / barcode manually..."
                  )}
                  className="h-11 flex-1 rounded-full px-4 font-mono text-sm"
                />
                <button
                  type="button"
                  onClick={() => {
                    triggerCode(manualCode)
                    setManualCode("")
                  }}
                  aria-label={t("Proses kode", "Submit code")}
                  className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#A3E60D] text-neutral-950 transition-colors hover:bg-[#95D60A] active:scale-95"
                >
                  <ScanBarcodeIcon className="size-5 stroke-[2]" />
                </button>
              </div>
            </div>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  )
}
