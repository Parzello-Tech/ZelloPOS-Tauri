import * as React from "react"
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
import { ensureAndroidPermission } from "@/lib/android-permissions"
import { isAndroidNativeApp } from "@/lib/back-handler"
import { cn } from "@/lib/utils"
import {
  AlertTriangleIcon,
  ArrowLeftRightIcon,
  CameraIcon,
  CheckIcon,
  RotateCcwIcon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

export function CameraCaptureSheet({
  open,
  onOpenChange,
  onCapture,
  title = "Foto Bukti Transfer",
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCapture: (dataUrl: string) => void
  title?: string
}) {
  const videoRef = React.useRef<HTMLVideoElement | null>(null)
  const streamRef = React.useRef<MediaStream | null>(null)

  const [cameras, setCameras] = React.useState<MediaDeviceInfo[]>([])
  const [selectedDeviceId, setSelectedDeviceId] = React.useState<string>("")
  const [cameraError, setCameraError] = React.useState<string | null>(null)
  const [cameraRetryTick, setCameraRetryTick] = React.useState(0)
  const [capturedUrl, setCapturedUrl] = React.useState<string | null>(null)

  const isAndroid = React.useMemo(
    () =>
      isAndroidNativeApp() ||
      (typeof navigator !== "undefined" &&
        /android/i.test(navigator.userAgent)),
    []
  )

  const stopCamera = React.useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
  }, [])

  const handleSwitchCamera = React.useCallback(() => {
    if (cameras.length < 2) {
      toast.info("Hanya 1 kamera tersedia")
      return
    }
    const currentIdx = cameras.findIndex(
      (c) => c.deviceId === selectedDeviceId
    )
    const nextIdx = (currentIdx + 1) % cameras.length
    setSelectedDeviceId(cameras[nextIdx].deviceId)
  }, [cameras, selectedDeviceId])

  React.useEffect(() => {
    if (!open) {
      stopCamera()
      setCameraError(null)
      setCapturedUrl(null)
      return
    }
    if (capturedUrl) {
      stopCamera()
      return
    }

    let cancelled = false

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
        setCameraError("Kamera tidak didukung di perangkat ini.")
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
      stopCamera()
    }
  }, [open, capturedUrl, selectedDeviceId, stopCamera, cameraRetryTick])

  const handleSnap = () => {
    const video = videoRef.current
    if (!video || video.readyState < 2) {
      toast.info("Kamera belum siap")
      return
    }
    const maxDim = 1024
    let w = video.videoWidth || 1024
    let h = video.videoHeight || 768
    if (w > maxDim || h > maxDim) {
      const ratio = Math.min(maxDim / w, maxDim / h)
      w = Math.max(1, Math.round(w * ratio))
      h = Math.max(1, Math.round(h * ratio))
    }
    const canvas = document.createElement("canvas")
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctx.drawImage(video, 0, 0, w, h)
    const dataUrl = canvas.toDataURL("image/jpeg", 0.62)
    setCapturedUrl(dataUrl)
  }

  const handleUsePhoto = () => {
    if (!capturedUrl) return
    onCapture(capturedUrl)
    onOpenChange(false)
  }

  return (
    <Drawer showSwipeHandle={false} open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="flex h-[84dvh] max-h-[84dvh] flex-col overflow-hidden rounded-t-[28px] border-0 bg-[#0D100F] p-0 sm:mx-auto sm:max-w-md sm:border-x sm:border-border/40">
        {/* Camera / Preview Area */}
        <div className="relative flex-1 w-full overflow-hidden bg-[#0D100F]">
          {capturedUrl ? (
            <img
              src={capturedUrl}
              alt="Preview bukti transfer"
              className="h-full w-full object-contain bg-black"
            />
          ) : cameraError ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-xs text-white/80">
              <AlertTriangleIcon className="size-8 text-amber-400" />
              <p className="max-w-[260px] leading-relaxed">{cameraError}</p>
              <button
                type="button"
                onClick={() => setCameraRetryTick((n) => n + 1)}
                className="rounded-full bg-[#A3E60D] px-5 py-2.5 text-[12.5px] font-bold text-neutral-950 transition-colors hover:bg-[#95D60A] active:scale-95"
              >
                Izinkan Kamera
              </button>
            </div>
          ) : (
            <video
              ref={videoRef}
              muted
              playsInline
              className="h-full w-full object-cover"
            />
          )}

          {/* Header Overlay */}
          <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between bg-gradient-to-b from-black/70 via-black/35 to-transparent px-4 pt-4 pb-3">
            <div className="size-10" />
            <h2 className="text-[16.5px] font-bold tracking-tight text-white">
              {title}
            </h2>
            <div className="flex items-center gap-1">
              {!capturedUrl &&
                (isAndroid ? (
                  <button
                    type="button"
                    onClick={handleSwitchCamera}
                    aria-label="Ganti kamera"
                    className="flex size-10 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15 active:scale-95"
                  >
                    <ArrowLeftRightIcon className="size-5 stroke-[2]" />
                  </button>
                ) : (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      aria-label="Pilih kamera"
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
                          Pilih Kamera
                        </DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        {cameras.length === 0 ? (
                          <DropdownMenuItem
                            disabled
                            className="rounded-xl px-2.5 py-2 text-xs"
                          >
                            Kamera belum terdeteksi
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
                                  {cam.label || `Kamera ${idx + 1}`}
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
                ))}
              <DrawerClose
                aria-label="Tutup"
                className="flex size-10 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15 active:scale-95"
              >
                <XIcon className="size-5 stroke-[2.2]" />
              </DrawerClose>
            </div>
          </div>
        </div>

        {/* Bottom Controls */}
        <div className="flex shrink-0 items-center justify-center gap-4 bg-[#0D100F] px-5 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          {capturedUrl ? (
            <>
              <button
                type="button"
                onClick={() => setCapturedUrl(null)}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-[14px] border border-white/20 bg-white/10 text-[14px] font-bold text-white transition-colors hover:bg-white/15 active:scale-[0.98]"
              >
                <RotateCcwIcon className="size-4.5 stroke-[2]" />
                <span>Foto Ulang</span>
              </button>
              <button
                type="button"
                onClick={handleUsePhoto}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-[14px] bg-[#A3E60D] text-[14.5px] font-extrabold text-neutral-950 transition-colors hover:bg-[#95D60A] active:scale-[0.98]"
              >
                <CheckIcon className="size-5 stroke-[2.5]" />
                <span>Pakai Foto</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={Boolean(cameraError)}
              onClick={handleSnap}
              aria-label="Ambil foto"
              className="flex size-[72px] items-center justify-center rounded-full border-4 border-white/80 bg-[#A3E60D] text-neutral-950 shadow-[0_0_24px_rgba(163,230,13,0.45)] transition-transform hover:scale-105 active:scale-95 disabled:opacity-40"
            >
              <CameraIcon className="size-7 stroke-[2.2]" />
            </button>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  )
}
