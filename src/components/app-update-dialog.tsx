import * as React from "react"
import type { Update } from "@tauri-apps/plugin-updater"
import { toast } from "sonner"
import {
  CheckCircle2Icon,
  DownloadCloudIcon,
  Loader2Icon,
  RefreshCwIcon,
  SparklesIcon,
  AlertCircleIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import {
  checkForAppUpdate,
  downloadAndInstallAppUpdate,
  formatBytes,
  getAppVersion,
  isDesktopTauri,
  type UpdateDownloadProgress,
} from "@/lib/app-updater"
import { useI18n } from "@/hooks/use-app-lang"

export type UpdateDialogState =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "up-to-date"; currentVersion: string }
  | {
      kind: "available"
      update: Update
      currentVersion: string
      version: string
      body: string
      date: string | null
    }
  | {
      kind: "downloading"
      version: string
      progress: UpdateDownloadProgress
    }
  | {
      kind: "error"
      message: string
      isConfigMissing?: boolean
    }

export interface AppUpdateDialogController {
  isSupported: boolean
  currentVersion: string
  checking: boolean
  open: boolean
  setOpen: (open: boolean) => void
  state: UpdateDialogState
  checkForUpdate: (options?: { silent?: boolean }) => Promise<void>
  installUpdate: () => Promise<void>
}

export function useDesktopUpdater(): AppUpdateDialogController {
  const { t } = useI18n()
  const isSupported = isDesktopTauri()
  const [currentVersion, setCurrentVersion] = React.useState("2.0.0")
  const [open, setOpen] = React.useState(false)
  const [state, setState] = React.useState<UpdateDialogState>({ kind: "idle" })
  const checkingRef = React.useRef(false)

  React.useEffect(() => {
    void getAppVersion().then(setCurrentVersion)
  }, [])

  const checkForUpdate = React.useCallback(
    async (options?: { silent?: boolean }) => {
      if (!isSupported || checkingRef.current) return
      const silent = Boolean(options?.silent)

      checkingRef.current = true
      if (!silent) {
        setState({ kind: "checking" })
        setOpen(true)
      }

      try {
        const result = await checkForAppUpdate()
        if (result.status === "unsupported") return

        if (result.status === "available") {
          setCurrentVersion(result.currentVersion)
          setState({
            kind: "available",
            update: result.update,
            currentVersion: result.currentVersion,
            version: result.version,
            body: result.body,
            date: result.date,
          })
          if (silent) {
            toast.info(
              t(
                `Pembaruan v${result.version} tersedia`,
                `Update v${result.version} is available`
              ),
              {
                description: t(
                  "Klik untuk melihat detail & memperbarui aplikasi.",
                  "Click to view details & update the app."
                ),
                duration: 8000,
                action: {
                  label: t("Lihat Update", "View Update"),
                  onClick: () => setOpen(true),
                },
              }
            )
          }
          return
        }

        if (result.status === "up-to-date") {
          setCurrentVersion(result.currentVersion)
          if (!silent) {
            setState({
              kind: "up-to-date",
              currentVersion: result.currentVersion,
            })
          }
          return
        }

        if (!silent) {
          setState({
            kind: "error",
            message: result.message,
            isConfigMissing: result.isConfigMissing,
          })
        }
      } finally {
        checkingRef.current = false
      }
    },
    [isSupported, t]
  )

  const installUpdate = React.useCallback(async () => {
    if (state.kind !== "available") return
    const { update, version } = state

    setState({
      kind: "downloading",
      version,
      progress: {
        phase: "downloading",
        downloaded: 0,
        total: null,
        percent: 0,
      },
    })

    try {
      await downloadAndInstallAppUpdate(update, (progress) => {
        setState({
          kind: "downloading",
          version,
          progress,
        })
      })
    } catch (err) {
      const message =
        err instanceof Error ? err.message : typeof err === "string" ? err : String(err)
      setState({
        kind: "error",
        message,
      })
      toast.error(t("Gagal mengunduh pembaruan", "Failed to download update"))
    }
  }, [state, t])

  return {
    isSupported,
    currentVersion,
    checking: state.kind === "checking",
    open,
    setOpen,
    state,
    checkForUpdate,
    installUpdate,
  }
}

export function AppUpdateDialog({
  controller,
}: {
  controller: AppUpdateDialogController
}) {
  const { t, locale } = useI18n()
  const { open, setOpen, state, checkForUpdate, installUpdate } = controller
  const isBusy = state.kind === "checking" || state.kind === "downloading"

  const formattedDate = React.useMemo(() => {
    if (state.kind !== "available" || !state.date) return null
    const parsed = new Date(state.date)
    if (Number.isNaN(parsed.getTime())) return state.date
    return parsed.toLocaleDateString(locale, {
      day: "numeric",
      month: "long",
      year: "numeric",
    })
  }, [state, locale])

  return (
    <Drawer
      open={open}
      onOpenChange={(next) => {
        if (isBusy && !next) return
        setOpen(next)
      }}
    >
      <DrawerContent className="sm:mx-auto sm:max-w-md sm:border-x">
        {state.kind === "checking" && (
          <>
            <DrawerHeader className="px-5 pt-5 pb-3 text-left">
              <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-[#EEF9CE] text-[#4D7C0F] dark:bg-lime-500/20 dark:text-lime-300">
                <Loader2Icon className="size-6 animate-spin" />
              </div>
              <DrawerTitle className="text-[18px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                {t("Memeriksa Pembaruan...", "Checking for Updates...")}
              </DrawerTitle>
              <DrawerDescription className="text-[13px] text-neutral-500 dark:text-muted-foreground">
                {t(
                  "Menghubungi server rilis ZelloPOS Desktop untuk mengecek versi terbaru.",
                  "Contacting the ZelloPOS Desktop release server to check for the latest version."
                )}
              </DrawerDescription>
            </DrawerHeader>
            <DrawerFooter className="px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))]" />
          </>
        )}

        {state.kind === "up-to-date" && (
          <>
            <DrawerHeader className="px-5 pt-5 pb-3 text-left">
              <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-[#EEF9CE] text-[#4D7C0F] dark:bg-lime-500/20 dark:text-lime-300">
                <CheckCircle2Icon className="size-6 stroke-[2.2]" />
              </div>
              <DrawerTitle className="text-[18px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                {t("Aplikasi Sudah Terbaru", "You're Up to Date")}
              </DrawerTitle>
              <DrawerDescription className="text-[13px] text-neutral-500 dark:text-muted-foreground">
                {t(
                  `ZelloPOS Desktop v${state.currentVersion} adalah versi terbaru yang tersedia.`,
                  `ZelloPOS Desktop v${state.currentVersion} is the latest available version.`
                )}
              </DrawerDescription>
            </DrawerHeader>
            <DrawerFooter className="px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              <Button
                type="button"
                onClick={() => setOpen(false)}
                className="h-11 w-full rounded-[14px] bg-[#A3E60D] font-bold text-neutral-950 hover:bg-[#95D60A]"
              >
                {t("Tutup", "Close")}
              </Button>
            </DrawerFooter>
          </>
        )}

        {state.kind === "available" && (
          <>
            <DrawerHeader className="px-5 pt-5 pb-3 text-left">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-[#EEF9CE] text-[#4D7C0F] dark:bg-lime-500/20 dark:text-lime-300">
                  <SparklesIcon className="size-6 stroke-[2.2]" />
                </div>
                <span className="rounded-full bg-[#131C26] px-3 py-1 text-[11px] font-bold text-[#9DE100]">
                  v{state.currentVersion} → v{state.version}
                </span>
              </div>
              <DrawerTitle className="text-[18px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                {t(
                  `Pembaruan v${state.version} Tersedia`,
                  `Update v${state.version} Available`
                )}
              </DrawerTitle>
              <DrawerDescription className="text-[13px] text-neutral-500 dark:text-muted-foreground">
                {formattedDate
                  ? t(
                      `Dirilis pada ${formattedDate}. Aplikasi akan restart otomatis setelah selesai memasang.`,
                      `Released on ${formattedDate}. The app will restart automatically after installing.`
                    )
                  : t(
                      "Versi baru siap diunduh. Aplikasi akan restart otomatis setelah selesai memasang.",
                      "A new version is ready to download. The app will restart automatically after installing."
                    )}
              </DrawerDescription>
            </DrawerHeader>

            {state.body.trim().length > 0 && (
              <div className="mx-5 mb-2 max-h-44 overflow-y-auto rounded-2xl border border-neutral-100 bg-neutral-50 p-3.5 text-[12.5px] leading-relaxed whitespace-pre-wrap text-neutral-700 dark:border-border dark:bg-muted/60 dark:text-neutral-200">
                <p className="mb-1 text-[11px] font-bold tracking-wider text-neutral-500 uppercase dark:text-muted-foreground">
                  {t("Catatan Rilis", "Release Notes")}
                </p>
                {state.body.trim()}
              </div>
            )}

            <DrawerFooter className="flex-row gap-2.5 px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                className="h-11 flex-1 rounded-[14px] font-bold"
              >
                {t("Nanti Saja", "Later")}
              </Button>
              <Button
                type="button"
                onClick={() => void installUpdate()}
                className="h-11 flex-1 gap-2 rounded-[14px] bg-[#A3E60D] font-bold text-neutral-950 hover:bg-[#95D60A]"
              >
                <DownloadCloudIcon className="size-4 stroke-[2.2]" />
                {t("Update Sekarang", "Update Now")}
              </Button>
            </DrawerFooter>
          </>
        )}

        {state.kind === "downloading" && (
          <>
            <DrawerHeader className="px-5 pt-5 pb-3 text-left">
              <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-[#EEF9CE] text-[#4D7C0F] dark:bg-lime-500/20 dark:text-lime-300">
                <DownloadCloudIcon className="size-6 stroke-[2.2]" />
              </div>
              <DrawerTitle className="text-[18px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                {state.progress.phase === "installing"
                  ? t("Memasang Pembaruan...", "Installing Update...")
                  : t(
                      `Mengunduh v${state.version}...`,
                      `Downloading v${state.version}...`
                    )}
              </DrawerTitle>
              <DrawerDescription className="text-[13px] text-neutral-500 dark:text-muted-foreground">
                {state.progress.phase === "installing"
                  ? t(
                      "Mohon tunggu, aplikasi akan dimulai ulang secara otomatis.",
                      "Please wait, the application will restart automatically."
                    )
                  : state.progress.total
                    ? `${formatBytes(state.progress.downloaded)} / ${formatBytes(state.progress.total)}`
                    : formatBytes(state.progress.downloaded)}
              </DrawerDescription>
            </DrawerHeader>

            <div className="px-5 pt-1 pb-4">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-muted">
                <div
                  className="h-full rounded-full bg-[#A3E60D] transition-all duration-200"
                  style={{
                    width: `${state.progress.percent ?? 100}%`,
                  }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[12px] font-semibold text-neutral-500 dark:text-muted-foreground">
                <span>
                  {state.progress.phase === "installing"
                    ? t("Hampir selesai", "Almost done")
                    : t("Mengunduh paket pembaruan", "Downloading update package")}
                </span>
                {state.progress.percent !== null && (
                  <span className="font-bold text-neutral-900 dark:text-foreground">
                    {state.progress.percent}%
                  </span>
                )}
              </div>
            </div>
          </>
        )}

        {state.kind === "error" && (
          <>
            <DrawerHeader className="px-5 pt-5 pb-3 text-left">
              <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-red-100 text-[#EF4444] dark:bg-red-500/20 dark:text-red-400">
                <AlertCircleIcon className="size-6 stroke-[2.2]" />
              </div>
              <DrawerTitle className="text-[18px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                {t("Gagal Memeriksa Pembaruan", "Update Check Failed")}
              </DrawerTitle>
              <DrawerDescription className="text-[13px] text-neutral-500 dark:text-muted-foreground">
                {state.isConfigMissing
                  ? t(
                      "Public key updater belum dikonfigurasi di src-tauri/tauri.conf.json.",
                      "The updater public key has not been configured in src-tauri/tauri.conf.json yet."
                    )
                  : t(
                      "Pastikan perangkat terhubung ke internet dan endpoint rilis dapat diakses.",
                      "Make sure your device is connected to the internet and the release endpoint is reachable."
                    )}
              </DrawerDescription>
            </DrawerHeader>

            {state.message && (
              <div className="mx-5 mb-2 max-h-28 overflow-y-auto rounded-xl border border-red-100 bg-red-50/70 px-3 py-2 text-[11.5px] break-words text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
                {state.message}
              </div>
            )}

            <DrawerFooter className="flex-row gap-2.5 px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                className="h-11 flex-1 rounded-[14px] font-bold"
              >
                {t("Tutup", "Close")}
              </Button>
              <Button
                type="button"
                onClick={() => void checkForUpdate()}
                className="h-11 flex-1 gap-2 rounded-[14px] bg-[#A3E60D] font-bold text-neutral-950 hover:bg-[#95D60A]"
              >
                <RefreshCwIcon className="size-4 stroke-[2.2]" />
                {t("Coba Lagi", "Try Again")}
              </Button>
            </DrawerFooter>
          </>
        )}
      </DrawerContent>
    </Drawer>
  )
}
