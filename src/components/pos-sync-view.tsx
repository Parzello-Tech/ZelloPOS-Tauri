import * as React from "react"
import { toast } from "sonner"
import { PageAppBar } from "@/components/page-app-bar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { useI18n } from "@/hooks/use-app-lang"
import { localDb } from "@/lib/local-db-store"
import { type PosSyncItem, type SyncItemStatus } from "@/lib/pos-sync"
import {
  pushSingleOutboxItemById,
  readSyncCursors,
  runFullSync,
} from "@/lib/sync-engine"
import { cn } from "@/lib/utils"
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  ChevronRightIcon,
  ClockIcon,
  RefreshCwIcon,
  SearchIcon,
  Trash2Icon,
  WifiIcon,
  WifiOffIcon,
  XIcon,
} from "lucide-react"

type SyncFilter = "all" | "pending" | "failed" | "synced"

function StatusIconTile({ status }: { status: SyncItemStatus }) {
  if (status === "Tersinkron") {
    return (
      <div className="flex size-10 shrink-0 items-center justify-center rounded-[13px] bg-[#F2FBE0] text-[#5B8A00] dark:bg-lime-500/15 dark:text-lime-400">
        <CheckCircle2Icon className="size-4.5 stroke-[2.2]" />
      </div>
    )
  }
  if (status === "Gagal") {
    return (
      <div className="flex size-10 shrink-0 items-center justify-center rounded-[13px] bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
        <AlertTriangleIcon className="size-4.5 stroke-[2.2]" />
      </div>
    )
  }
  if (status === "Mengunggah") {
    return (
      <div className="flex size-10 shrink-0 items-center justify-center rounded-[13px] bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
        <RefreshCwIcon className="size-4.5 animate-spin stroke-[2.2]" />
      </div>
    )
  }
  return (
    <div className="flex size-10 shrink-0 items-center justify-center rounded-[13px] bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
      <ClockIcon className="size-4.5 stroke-[2.2]" />
    </div>
  )
}

function statusPillClass(status: SyncItemStatus) {
  switch (status) {
    case "Tersinkron":
      return "bg-[#F2FBE0] text-[#3F6212] dark:bg-lime-500/20 dark:text-lime-300"
    case "Gagal":
      return "bg-rose-50 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300"
    case "Mengunggah":
      return "bg-blue-50 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300"
    default:
      return "bg-amber-50 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
  }
}

function statusLabel(
  status: SyncItemStatus,
  t: (idText: string, enText: string) => string
) {
  switch (status) {
    case "Tersinkron":
      return t("Selesai", "Done")
    case "Tertunda":
      return t("Menunggu", "Pending")
    case "Gagal":
      return t("Gagal", "Failed")
    case "Mengunggah":
      return t("Mengunggah", "Uploading")
    default:
      return status
  }
}

export function PosSyncView({
  syncQueue,
  onReloadQueue,
  storeId = "default",
  onBack,
}: {
  syncQueue: PosSyncItem[]
  onReloadQueue?: () => Promise<void> | void
  storeId?: string
  onBack?: () => void
}) {
  const { t, locale } = useI18n()
  const [isOnline, setIsOnline] = React.useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  )
  const [isSyncingAll, setIsSyncingAll] = React.useState(false)
  const [retryingId, setRetryingId] = React.useState<string | null>(null)
  const [lastSyncedAt, setLastSyncedAt] = React.useState<string>(() => {
    const cursor = readSyncCursors(storeId).lastSyncedAt
    if (!cursor) return "-"
    const dt = new Date(cursor)
    return Number.isNaN(dt.getTime())
      ? "-"
      : dt.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })
  })
  const [statusFilter, setStatusFilter] = React.useState<SyncFilter>("all")
  const [searchQuery, setSearchQuery] = React.useState("")
  const [detailItem, setDetailItem] = React.useState<PosSyncItem | null>(null)

  React.useEffect(() => {
    const refreshLastSync = () => {
      const cursor = readSyncCursors(storeId).lastSyncedAt
      if (!cursor) {
        setLastSyncedAt("-")
        return
      }
      const dt = new Date(cursor)
      setLastSyncedAt(
        Number.isNaN(dt.getTime())
          ? "-"
          : dt.toLocaleTimeString(locale, {
              hour: "2-digit",
              minute: "2-digit",
            })
      )
    }
    refreshLastSync()
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)
    window.addEventListener("online", handleOnline)
    window.addEventListener("offline", handleOffline)
    window.addEventListener("tauri-pos-sync-queue-changed", refreshLastSync)
    return () => {
      window.removeEventListener("online", handleOnline)
      window.removeEventListener("offline", handleOffline)
      window.removeEventListener("tauri-pos-sync-queue-changed", refreshLastSync)
    }
  }, [storeId, locale])

  const stats = React.useMemo(() => {
    const pending = syncQueue.filter((i) => i.status === "Tertunda").length
    const failed = syncQueue.filter((i) => i.status === "Gagal").length
    const synced = syncQueue.filter((i) => i.status === "Tersinkron").length
    return { pending, failed, synced }
  }, [syncQueue])

  const filteredItems = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return syncQueue.filter((item) => {
      if (statusFilter === "pending" && item.status !== "Tertunda") return false
      if (statusFilter === "failed" && item.status !== "Gagal") return false
      if (statusFilter === "synced" && item.status !== "Tersinkron") return false
      if (!q) return true
      return (
        item.id.toLowerCase().includes(q) ||
        item.idempotencyKey.toLowerCase().includes(q) ||
        item.entityType.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q)
      )
    })
  }, [syncQueue, statusFilter, searchQuery])

  const syncSingleItem = async (itemId: string) => {
    if (!isOnline) {
      toast.error(
        t(
          "Sedang offline. Aktifkan internet dulu.",
          "Currently offline. Please turn on internet first."
        )
      )
      return
    }
    setRetryingId(itemId)
    try {
      const res = await pushSingleOutboxItemById(itemId)
      await onReloadQueue?.()
      if (res.success) {
        setLastSyncedAt(
          new Date().toLocaleTimeString(locale, {
            hour: "2-digit",
            minute: "2-digit",
          })
        )
        toast.success(
          t("Data berhasil disinkronkan", "Data synced successfully")
        )
      } else {
        toast.error(
          res.error ?? t("Gagal menyinkronkan data", "Failed to sync data")
        )
      }
    } finally {
      setRetryingId(null)
    }
  }

  const syncAllPending = async () => {
    if (!isOnline) {
      toast.error(
        t(
          "Sedang offline. Aktifkan internet dulu.",
          "Currently offline. Please turn on internet first."
        )
      )
      return
    }

    setIsSyncingAll(true)
    try {
      const result = await runFullSync(storeId, { mode: "manual" })
      await onReloadQueue?.()

      if (result.skippedReason === "unauthenticated") {
        toast.info(
          t(
            "Sesi belum aktif. Data tetap aman di perangkat.",
            "Session is not active. Data remains safe on device."
          )
        )
        return
      }
      if (result.skippedReason === "offline") {
        toast.error(
          t(
            "Koneksi terputus. Coba lagi saat online.",
            "Connection lost. Try again when online."
          )
        )
        return
      }
      if (result.skippedReason === "not_configured") {
        toast.error(
          t(
            "Layanan cloud belum dikonfigurasi.",
            "Cloud service is not configured yet."
          )
        )
        return
      }

      setLastSyncedAt(
        new Date().toLocaleTimeString(locale, {
          hour: "2-digit",
          minute: "2-digit",
        })
      )

      if (result.failed > 0 || result.errors.length > 0) {
        toast.error(
          t(
            `${result.pushed} berhasil, ${result.failed} gagal${result.errors[0] ? `: ${result.errors[0]}` : ""}`,
            `${result.pushed} succeeded, ${result.failed} failed${result.errors[0] ? `: ${result.errors[0]}` : ""}`
          )
        )
        return
      }

      toast.success(
        t(
          `Sinkronisasi selesai (${result.pushed} terkirim, ${result.pulledProducts} diperbarui)`,
          `Sync complete (${result.pushed} pushed, ${result.pulledProducts} updated)`
        )
      )
    } finally {
      setIsSyncingAll(false)
    }
  }

  const clearSyncedItems = async () => {
    const removed = await localDb.deleteSyncedQueue(storeId)
    await onReloadQueue?.()
    if (removed === 0) {
      toast.info(
        t(
          "Belum ada riwayat selesai untuk dibersihkan",
          "No completed history to clear yet"
        )
      )
      return
    }
    toast.success(
      t(`${removed} riwayat dibersihkan`, `${removed} history items cleared`)
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pb-8 lg:px-6">
      <PageAppBar
        title={t("Sinkronisasi", "Sync")}
        centerTitle
        backIcon="arrow"
        onBack={onBack}
        backAriaLabel={t("Kembali", "Back")}
      />

      {/* Status Koneksi & Tombol Sinkron */}
      <div className="flex items-center justify-between gap-3 rounded-[22px] border border-neutral-100 bg-white p-4 shadow-[0_3px_14px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={cn(
              "flex size-11 shrink-0 items-center justify-center rounded-[14px]",
              isOnline
                ? "bg-[#F2FBE0] text-[#6FA800] dark:bg-lime-500/20 dark:text-lime-400"
                : "bg-amber-50 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400"
            )}
          >
            {isOnline ? (
              <WifiIcon className="size-5 stroke-[2.2]" />
            ) : (
              <WifiOffIcon className="size-5 stroke-[2.2]" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-[15px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                {isOnline ? "Online" : "Offline"}
              </p>
              <span
                className={cn(
                  "size-2 rounded-full",
                  isOnline ? "bg-[#7BC100]" : "bg-amber-500"
                )}
              />
            </div>
            <p className="mt-0.5 truncate text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
              {isOnline
                ? t(
                    `Terakhir sinkron: ${lastSyncedAt}`,
                    `Last synced: ${lastSyncedAt}`
                  )
                : t(
                    "Data tersimpan aman di perangkat",
                    "Data saved safely on device"
                  )}
            </p>
          </div>
        </div>

        <Button
          type="button"
          disabled={!isOnline || isSyncingAll}
          onClick={() => void syncAllPending()}
          className="h-10 shrink-0 rounded-[14px] bg-[#9DE100] px-4 text-[13px] font-bold text-[#0E141B] hover:bg-[#93D300] active:scale-95 disabled:opacity-50"
        >
          <RefreshCwIcon
            className={cn("size-4 stroke-[2.3]", isSyncingAll && "animate-spin")}
          />
          {isSyncingAll
            ? t("Proses...", "Syncing...")
            : t("Sinkron", "Sync")}
        </Button>
      </div>

      {/* Ringkasan Cepat */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => setStatusFilter("pending")}
          className={cn(
            "rounded-[18px] border bg-white p-3.5 text-left shadow-[0_2px_10px_rgba(0,0,0,0.02)] transition-all active:scale-[0.98] dark:bg-card",
            statusFilter === "pending"
              ? "border-amber-300 dark:border-amber-500/50"
              : "border-neutral-100 dark:border-border"
          )}
        >
          <p className="text-[11.5px] font-medium text-neutral-500 dark:text-muted-foreground">
            {t("Menunggu", "Pending")}
          </p>
          <p className="mt-1 text-[22px] font-extrabold leading-none tracking-tight text-amber-600 tabular-nums dark:text-amber-400">
            {stats.pending}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("failed")}
          className={cn(
            "rounded-[18px] border bg-white p-3.5 text-left shadow-[0_2px_10px_rgba(0,0,0,0.02)] transition-all active:scale-[0.98] dark:bg-card",
            statusFilter === "failed"
              ? "border-rose-300 dark:border-rose-500/50"
              : "border-neutral-100 dark:border-border"
          )}
        >
          <p className="text-[11.5px] font-medium text-neutral-500 dark:text-muted-foreground">
            {t("Gagal", "Failed")}
          </p>
          <p className="mt-1 text-[22px] font-extrabold leading-none tracking-tight text-rose-600 tabular-nums dark:text-rose-400">
            {stats.failed}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("synced")}
          className={cn(
            "rounded-[18px] border bg-white p-3.5 text-left shadow-[0_2px_10px_rgba(0,0,0,0.02)] transition-all active:scale-[0.98] dark:bg-card",
            statusFilter === "synced"
              ? "border-[#B5E354] dark:border-lime-500/50"
              : "border-neutral-100 dark:border-border"
          )}
        >
          <p className="text-[11.5px] font-medium text-neutral-500 dark:text-muted-foreground">
            {t("Selesai", "Done")}
          </p>
          <p className="mt-1 text-[22px] font-extrabold leading-none tracking-tight text-[#7BC100] tabular-nums">
            {stats.synced}
          </p>
        </button>
      </div>

      {/* Filter Tab */}
      <div
        role="tablist"
        aria-label={t("Filter status sinkronisasi", "Sync status filter")}
        className="grid grid-cols-4 gap-1 rounded-[18px] bg-[#F2F9E4] p-1.5 dark:bg-muted/70"
      >
        {(
          [
            { id: "all", label: t("Semua", "All") },
            { id: "pending", label: t("Menunggu", "Pending") },
            { id: "failed", label: t("Gagal", "Failed") },
            { id: "synced", label: t("Selesai", "Done") },
          ] as const
        ).map((tab) => {
          const isActive = statusFilter === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setStatusFilter(tab.id)}
              className={cn(
                "h-9 rounded-[13px] px-1 text-[12.5px] transition-all duration-200 active:scale-[0.98]",
                isActive
                  ? "bg-white font-bold text-neutral-950 shadow-[0_2px_10px_rgba(0,0,0,0.06)] dark:bg-card dark:text-foreground"
                  : "font-medium text-[#66705B] hover:text-neutral-900 dark:text-muted-foreground"
              )}
            >
              <span className="truncate">{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* Pencarian & Bersihkan */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-neutral-400" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("Cari data...", "Search data...")}
            className="h-10 w-full rounded-[14px] border-neutral-200/80 bg-white pr-9 pl-10 text-sm dark:border-border dark:bg-card"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label={t("Hapus pencarian", "Clear search")}
              className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 active:scale-95 dark:hover:bg-muted dark:hover:text-foreground"
            >
              <XIcon className="size-3.5 stroke-[2.2]" />
            </button>
          )}
        </div>

        {stats.synced > 0 && (
          <button
            type="button"
            onClick={() => void clearSyncedItems()}
            title={t("Bersihkan riwayat selesai", "Clear completed history")}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[14px] border border-neutral-200/80 bg-white px-3.5 text-[12.5px] font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 active:scale-95 dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-muted"
          >
            <Trash2Icon className="size-3.5 text-neutral-500" />
            <span>{t("Bersihkan", "Clear")}</span>
          </button>
        )}
      </div>

      {/* Daftar Antrean */}
      {filteredItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-[22px] border border-dashed border-neutral-200 bg-white/70 px-6 py-12 text-center dark:border-border dark:bg-card/50">
          <div className="flex size-12 items-center justify-center rounded-full bg-[#F2FBE0] text-[#6FA800] dark:bg-lime-500/15 dark:text-lime-400">
            <CheckCircle2Icon className="size-6 stroke-[2]" />
          </div>
          <p className="text-[14px] font-bold text-neutral-900 dark:text-foreground">
            {syncQueue.length === 0
              ? t("Semua data sudah tersinkron", "All data is synced")
              : t("Tidak ada data ditemukan", "No data found")}
          </p>
          <p className="text-[12px] text-neutral-500 dark:text-muted-foreground">
            {syncQueue.length === 0
              ? t(
                  "Data baru akan otomatis masuk antrean saat offline.",
                  "New data will automatically enter the queue while offline."
                )
              : t(
                  "Coba ubah filter atau kata kunci pencarian.",
                  "Try changing the filter or search keyword."
                )}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredItems.map((item) => {
            const canRetry =
              item.status === "Tertunda" || item.status === "Gagal"
            return (
              <div
                key={item.id}
                className="flex items-center gap-3 rounded-[18px] border border-neutral-100 bg-white p-3.5 shadow-[0_2px_10px_rgba(0,0,0,0.02)] transition-colors hover:border-[#B5E354]/80 dark:border-border dark:bg-card dark:hover:border-lime-500/40"
              >
                <button
                  type="button"
                  onClick={() => setDetailItem(item)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <StatusIconTile status={item.status} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-bold text-neutral-950 dark:text-foreground">
                      {item.summary}
                    </p>
                    <p className="mt-0.5 truncate text-[11.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                      {item.entityType} • {item.createdAt}
                    </p>
                    {item.errorMessage && (
                      <p className="mt-1 truncate text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                        {item.errorMessage}
                      </p>
                    )}
                  </div>
                </button>

                {canRetry ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!isOnline || retryingId === item.id}
                    onClick={() => void syncSingleItem(item.id)}
                    className="h-8 shrink-0 rounded-[11px] px-3 text-[12px] font-bold"
                  >
                    <RefreshCwIcon
                      className={cn(
                        "size-3.5",
                        retryingId === item.id && "animate-spin"
                      )}
                    />
                    {t("Ulangi", "Retry")}
                  </Button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setDetailItem(item)}
                    aria-label={t("Lihat detail", "View details")}
                    className="flex size-8 shrink-0 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-muted dark:hover:text-foreground"
                  >
                    <ChevronRightIcon className="size-4" />
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Sheet Detail */}
      <Sheet
        open={Boolean(detailItem)}
        onOpenChange={(open) => {
          if (!open) setDetailItem(null)
        }}
      >
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="text-[17px] font-extrabold tracking-tight">
              {t("Detail Data", "Data Details")}
            </SheetTitle>
            <SheetDescription>
              {detailItem?.entityType} • {detailItem?.createdAt}
            </SheetDescription>
          </SheetHeader>
          {detailItem && (
            <div className="space-y-3.5 px-4 pb-6 text-sm">
              <div className="flex items-center justify-between gap-2 rounded-[16px] border border-neutral-100 bg-neutral-50/70 p-3.5 dark:border-border dark:bg-muted/40">
                <p className="min-w-0 truncate font-bold text-neutral-950 dark:text-foreground">
                  {detailItem.summary}
                </p>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                    statusPillClass(detailItem.status)
                  )}
                >
                  {statusLabel(detailItem.status, t)}
                </span>
              </div>

              {detailItem.errorMessage && (
                <div className="rounded-[16px] border border-rose-200 bg-rose-50 p-3.5 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                  <p className="text-[11px] font-bold">
                    {t("Penyebab Gagal", "Failure Reason")}
                  </p>
                  <p className="mt-1 text-[12.5px]">
                    {detailItem.errorMessage}
                  </p>
                </div>
              )}

              {(detailItem.status === "Tertunda" ||
                detailItem.status === "Gagal") && (
                <Button
                  type="button"
                  disabled={!isOnline || retryingId === detailItem.id}
                  onClick={() => void syncSingleItem(detailItem.id)}
                  className="h-11 w-full rounded-[14px] bg-[#9DE100] font-bold text-[#0E141B] hover:bg-[#93D300]"
                >
                  <RefreshCwIcon
                    className={cn(
                      "size-4",
                      retryingId === detailItem.id && "animate-spin"
                    )}
                  />
                  {t("Kirim Ulang Sekarang", "Resend Now")}
                </Button>
              )}

              <details className="rounded-[16px] border border-neutral-100 bg-white p-3.5 dark:border-border dark:bg-card">
                <summary className="cursor-pointer text-[12px] font-bold text-neutral-500 dark:text-muted-foreground">
                  {t("Info Teknis", "Technical Info")}
                </summary>
                <div className="mt-3 space-y-2.5 text-[11.5px]">
                  <div>
                    <span className="text-neutral-400">ID: </span>
                    <span className="font-mono break-all text-neutral-700 dark:text-foreground">
                      {detailItem.id}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-400">Key: </span>
                    <span className="font-mono break-all text-neutral-700 dark:text-foreground">
                      {detailItem.idempotencyKey}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-400">
                      {t("Percobaan: ", "Attempts: ")}
                    </span>
                    <span className="font-mono text-neutral-700 dark:text-foreground">
                      {detailItem.retryCount}/{detailItem.maxRetries}
                    </span>
                  </div>
                  <pre className="max-h-56 overflow-auto rounded-[12px] bg-neutral-100 p-2.5 font-mono text-[11px] dark:bg-muted">
                    {JSON.stringify(detailItem.payload, null, 2)}
                  </pre>
                </div>
              </details>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
