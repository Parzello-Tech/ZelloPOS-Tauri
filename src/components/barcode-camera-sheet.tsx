import * as React from "react"
import { Input } from "@/components/ui/input"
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
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { ensureAndroidPermission } from "@/lib/android-permissions"
import {
  AlertTriangleIcon,
  ScanBarcodeIcon,
  SwitchCameraIcon,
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
  const [activeDeviceId, setActiveDeviceId] = React.useState<string>("")
  const [cameraError, setCameraError] = React.useState<string | null>(null)
  const [isDetectorSupported, setIsDetectorSupported] = React.useState(true)
  const [lastCode, setLastCode] = React.useState<string | null>(null)
  const [manualCode, setManualCode] = React.useState("")
  const [cameraRetryTick, setCameraRetryTick] = React.useState(0)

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
    },
    []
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
      const hasCam = await ensureAndroidPermission("camera")
      if (cancelled) return
      if (!hasCam) {
        setCameraError(
          "Izin kamera belum diberikan. Ketuk tombol di bawah untuk mengizinkan akses kamera."
        )
        return
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Kamera tidak didukung.")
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
        if (currentTrackDeviceId) {
          setActiveDeviceId(currentTrackDeviceId)
        } else if (videoDevices.length > 0) {
          const rearCam =
            videoDevices.find((d) =>
              /back|rear|environment|belakang/i.test(d.label)
            ) ?? videoDevices[videoDevices.length - 1]
          setActiveDeviceId(rearCam.deviceId)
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
            err instanceof Error ? err.message : "Akses kamera ditolak."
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

  return (
    <Drawer showSwipeHandle open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="sm:mx-auto sm:max-w-md sm:border-x">
        <DrawerHeader className="flex flex-row items-center justify-between px-4 pt-3 pb-2">
          <DrawerTitle className="flex items-center gap-2 text-[17px] font-extrabold tracking-tight">
            <ScanBarcodeIcon className="size-5 text-[#8CD600]" />
            <span>Scan Barcode</span>
          </DrawerTitle>
          <DrawerClose
            aria-label="Tutup"
            className="flex size-8 items-center justify-center rounded-full bg-neutral-100 text-neutral-700 transition-colors hover:bg-neutral-200 active:scale-95 dark:bg-muted dark:text-foreground"
          >
            <XIcon className="size-4" />
          </DrawerClose>
        </DrawerHeader>

        <div className="space-y-3 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {/* Viewport Kamera */}
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[22px] bg-neutral-950">
            {cameraError ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-xs text-white/80">
                <AlertTriangleIcon className="size-7 text-amber-400" />
                <p>{cameraError}</p>
                <button
                  type="button"
                  onClick={() => setCameraRetryTick((n) => n + 1)}
                  className="rounded-full bg-[#A3E60D] px-4 py-2 text-[12px] font-bold text-neutral-950 transition-colors hover:bg-[#95D60A] active:scale-95"
                >
                  Izinkan Kamera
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
                {/* Bingkai Scan Minimalis */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="relative h-32 w-56 rounded-2xl border-2 border-[#A3E60D]/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.42)]">
                    <span className="absolute inset-x-3 top-1/2 h-0.5 -translate-y-1/2 bg-[#A3E60D]/80 shadow-[0_0_8px_#A3E60D]" />
                  </div>
                </div>
                {lastCode && (
                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/70 px-3 py-1 font-mono text-[11px] font-semibold text-[#B8F226] backdrop-blur-sm">
                    {lastCode}
                  </div>
                )}
              </>
            )}
          </div>

          {!isDetectorSupported && !cameraError && (
            <p className="text-center text-[11.5px] text-amber-600 dark:text-amber-400">
              Auto-scan tidak didukung — ketik kode di bawah.
            </p>
          )}

          {cameras.length > 1 && (
            <Select
              value={selectedDeviceId || activeDeviceId}
              onValueChange={(val) => {
                if (val) setSelectedDeviceId(val)
              }}
            >
              <SelectTrigger className="h-10 rounded-full px-3.5 text-xs">
                <SwitchCameraIcon className="mr-1.5 size-3.5 text-muted-foreground" />
                <SelectValue placeholder="Pilih kamera" />
              </SelectTrigger>
              <SelectContent>
                {cameras.map((cam, idx) => (
                  <SelectItem key={cam.deviceId} value={cam.deviceId}>
                    {cam.label || `Kamera ${idx + 1}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {/* Input Manual Ringkas */}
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
              placeholder="Ketik barcode..."
              className="h-11 flex-1 rounded-full px-4 font-mono text-sm"
            />
            <button
              type="button"
              onClick={() => {
                triggerCode(manualCode)
                setManualCode("")
              }}
              aria-label="Proses kode"
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#A3E60D] text-neutral-950 transition-colors hover:bg-[#95D60A] active:scale-95"
            >
              <ScanBarcodeIcon className="size-5 stroke-[2]" />
            </button>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  )
}
