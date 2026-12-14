import * as React from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import {
  AlertTriangleIcon,
  CameraIcon,
  ScanBarcodeIcon,
  XIcon,
} from "lucide-react"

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
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDetected: (code: string) => void
}) {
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
  const [closeOnScan, setCloseOnScan] = React.useState(false)
  const [lastCode, setLastCode] = React.useState<string | null>(null)
  const [manualCode, setManualCode] = React.useState("")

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
  }, [])

  const triggerCode = React.useCallback(
    (code: string) => {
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
      if (closeOnScan) {
        onOpenChange(false)
      }
    },
    [closeOnScan, onOpenChange]
  )

  React.useEffect(() => {
    if (!open) {
      stopCamera()
      setCameraError(null)
      return
    }

    let cancelled = false
    let intervalId: number | undefined

    async function startCamera() {
      setCameraError(null)
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Browser / WebView tidak mendukung akses kamera.")
        return
      }

      try {
        const constraints: MediaStreamConstraints = {
          video: selectedDeviceId
            ? { deviceId: { exact: selectedDeviceId } }
            : { facingMode: "environment" },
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

        const devices = await navigator.mediaDevices.enumerateDevices()
        const videoDevices = devices.filter((d) => d.kind === "videoinput")
        setCameras(videoDevices)
        if (!selectedDeviceId && videoDevices.length > 0) {
          setSelectedDeviceId(videoDevices[0].deviceId)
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
          const message =
            err instanceof Error
              ? err.message
              : "Gagal mengakses kamera. Pastikan izin kamera aktif."
          setCameraError(message)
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
  }, [open, selectedDeviceId, stopCamera, triggerCode])

  return (
    <Drawer showSwipeHandle open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="sm:mx-auto sm:max-w-lg sm:border-x">
        <DrawerHeader className="relative pr-10 text-left">
          <DrawerTitle className="flex items-center gap-2">
            <CameraIcon className="size-5 text-primary" />
            <span>Scanner Kamera</span>
          </DrawerTitle>
          <DrawerDescription>
            Arahkan barcode atau QR produk ke kamera untuk menambah ke
            keranjang.
          </DrawerDescription>
          <DrawerClose
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                className="absolute top-3 right-3"
              />
            }
          >
            <XIcon />
            <span className="sr-only">Tutup</span>
          </DrawerClose>
        </DrawerHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          {cameras.length > 1 && (
            <div className="space-y-1.5">
              <Label>Pilih Kamera</Label>
              <Select
                value={selectedDeviceId}
                onValueChange={(val) => {
                  if (val) setSelectedDeviceId(val)
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih perangkat kamera" />
                </SelectTrigger>
                <SelectContent>
                  {cameras.map((cam, idx) => (
                    <SelectItem key={cam.deviceId} value={cam.deviceId}>
                      {cam.label || `Kamera ${idx + 1}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="relative aspect-video w-full overflow-hidden rounded-xl border bg-black">
            {cameraError ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center text-sm text-white/80">
                <AlertTriangleIcon className="size-8 text-amber-400" />
                <p>{cameraError}</p>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="h-28 w-56 rounded-lg border-2 border-primary/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
                </div>
              </>
            )}
          </div>

          {!isDetectorSupported && !cameraError && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
              WebView ini belum mendukung API <code>BarcodeDetector</code> secara
              native. Gunakan perangkat Barcode Scanner USB/Bluetooth atau input
              manual di bawah.
            </div>
          )}

          <div className="flex items-center justify-between gap-2 text-sm">
            <label className="flex cursor-pointer items-center gap-2">
              <Checkbox
                checked={closeOnScan}
                onCheckedChange={(c) => setCloseOnScan(Boolean(c))}
              />
              <span>Tutup otomatis setelah scan</span>
            </label>
            {lastCode && (
              <Badge variant="secondary" className="font-mono text-xs">
                Terakhir: {lastCode}
              </Badge>
            )}
          </div>

          <div className="space-y-2 rounded-lg border p-3">
            <Label htmlFor="manual-barcode-input" className="text-xs">
              Input / Uji Barcode Manual
            </Label>
            <div className="flex gap-2">
              <Input
                id="manual-barcode-input"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    triggerCode(manualCode)
                    setManualCode("")
                  }
                }}
                placeholder="Contoh: 8991001000011"
                className="font-mono text-sm"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  triggerCode(manualCode)
                  setManualCode("")
                }}
              >
                <ScanBarcodeIcon className="size-4" />
                Scan
              </Button>
            </div>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  )
}
