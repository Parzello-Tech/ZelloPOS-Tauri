import * as React from "react"
import { toast } from "sonner"
import { PageAppBar } from "@/components/page-app-bar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  type PosSyncItem,
  type SyncItemStatus,
} from "@/lib/pos-sync"
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  ClockIcon,
  Code2Icon,
  RefreshCwIcon,
  SearchIcon,
  Trash2Icon,
  WifiIcon,
  WifiOffIcon,
  XIcon,
} from "lucide-react"

function syncStatusBadgeVariant(
  status: SyncItemStatus
): "default" | "secondary" | "destructive" | "outline" {
  switch (status) {
    case "Tersinkron":
      return "secondary"
    case "Tertunda":
    case "Mengunggah":
      return "outline"
    case "Gagal":
      return "destructive"
  }
}

import { localDb } from "@/lib/local-db-store"
import {
  pushSingleOutboxItemById,
  readSyncCursors,
  runFullSync,
} from "@/lib/sync-engine"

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
      : dt.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
  })
  const [statusFilter, setStatusFilter] = React.useState<string>("all")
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
          : dt.toLocaleTimeString("id-ID", {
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
  }, [storeId])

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
      toast.error("Tidak dapat mengunggah saat Mode Offline")
      return
    }
    setRetryingId(itemId)
    try {
      const res = await pushSingleOutboxItemById(itemId)
      await onReloadQueue?.()
      if (res.success) {
        setLastSyncedAt(
          new Date().toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
          })
        )
        toast.success("Antrean berhasil tersinkron ke Supabase")
      } else {
        toast.error(`Gagal sync item: ${res.error ?? "Terjadi kesalahan"}`)
      }
    } finally {
      setRetryingId(null)
    }
  }

  const syncAllPending = async () => {
    if (!isOnline) {
      toast.error("Koneksi sedang offline. Aktifkan internet untuk sinkronisasi.")
      return
    }

    setIsSyncingAll(true)
    try {
      const result = await runFullSync(storeId, { mode: "manual" })
      await onReloadQueue?.()

      if (result.skippedReason === "unauthenticated") {
        toast.info(
          "Sesi Supabase belum aktif. Data tetap aman tersimpan di antrean lokal."
        )
        return
      }

      if (result.skippedReason === "offline") {
        toast.error("Koneksi terputus. Sinkronisasi dijadwalkan ulang saat online.")
        return
      }

      if (result.skippedReason === "not_configured") {
        toast.error("Supabase belum dikonfigurasi.")
        return
      }

      const nowStr = new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      })
      setLastSyncedAt(nowStr)

      if (result.failed > 0 || result.errors.length > 0) {
        toast.error(
          `Sync sebagian gagal (${result.pushed} sukses, ${result.failed} gagal): ${result.errors[0] ?? ""}`
        )
        return
      }

      toast.success(
        `Sinkronisasi selesai (${result.pushed} diunggah, ${result.pulledProducts} produk diperbarui).`
      )
    } finally {
      setIsSyncingAll(false)
    }
  }

  const clearSyncedItems = async () => {
    const removed = await localDb.deleteSyncedQueue(storeId)
    await onReloadQueue?.()
    if (removed === 0) {
      toast.info("Tidak ada riwayat tersinkron yang perlu dibersihkan")
      return
    }
    toast.success(`${removed} riwayat tersinkron dibersihkan`)
  }

  return (
    <div className="space-y-4 px-4 lg:px-6">
      <PageAppBar
        title="Sinkronisasi"
        centerTitle
        backIcon="arrow"
        onBack={onBack}
        backAriaLabel="Kembali"
      />
      {/* Banner Status Koneksi & Kontrol Sync */}
      <Card>
        <CardContent className="flex flex-col justify-between gap-4 py-4 md:flex-row md:items-center">
          <div className="flex items-start gap-3">
            <div
              className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${
                isOnline
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                  : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
              }`}
            >
              {isOnline ? (
                <WifiIcon className="size-5" />
              ) : (
                <WifiOffIcon className="size-5" />
              )}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">
                  {isOnline
                    ? "Terhubung ke Internet (Cloud Siap)"
                    : "Mode Offline Aktif (Data Disimpan Lokal)"}
                </span>
                <Badge variant={isOnline ? "secondary" : "outline"}>
                  {isOnline ? "Online" : "Offline"}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Antrean outbox SQLite diunggah otomatis setiap 3 menit dan saat
                internet kembali aktif (anti-duplikasi via UUID Idempotency Key)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              disabled={!isOnline || isSyncingAll}
              onClick={() => void syncAllPending()}
            >
              <RefreshCwIcon
                className={`size-4 ${isSyncingAll ? "animate-spin" : ""}`}
              />
              {isSyncingAll ? "Mengunggah..." : "Sinkronkan Semua"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* KPI Antrean Sync */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Menunggu (Tertunda)</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-amber-600 dark:text-amber-400">
              {stats.pending}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Gagal / Perlu Retry</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-destructive">
              {stats.failed}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Berhasil Tersinkron</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-emerald-600 dark:text-emerald-400">
              {stats.synced}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Sinkronisasi Terakhir</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {lastSyncedAt}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Tabel Antrean Sync */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">
              Daftar Antrean Sinkronisasi (Outbox)
            </CardTitle>
            <CardDescription>
              Setiap transaksi dan mutasi stok lokal tercatat dengan
              Idempotency Key unik sebelum dikirim ke cloud
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => void clearSyncedItems()}>
            <Trash2Icon className="size-4" />
            Bersihkan Tersinkron
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <Tabs value={statusFilter} onValueChange={setStatusFilter}>
              <TabsList>
                <TabsTrigger value="all">Semua ({syncQueue.length})</TabsTrigger>
                <TabsTrigger value="pending">
                  Tertunda ({stats.pending})
                </TabsTrigger>
                <TabsTrigger value="failed">Gagal ({stats.failed})</TabsTrigger>
                <TabsTrigger value="synced">
                  Tersinkron ({stats.synced})
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="relative w-full md:w-72">
              <SearchIcon className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari ID, key, atau ringkasan..."
                className="pr-9 pl-9"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Hapus pencarian"
                  className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:scale-95"
                >
                  <XIcon className="size-3.5 stroke-[2.2]" />
                </button>
              )}
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>ID / Idempotency Key</TableHead>
                  <TableHead>Jenis</TableHead>
                  <TableHead>Ringkasan Data</TableHead>
                  <TableHead>Waktu</TableHead>
                  <TableHead className="text-center">Retry</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredItems.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="h-24 text-center text-muted-foreground"
                    >
                      Tidak ada antrean sinkronisasi pada filter ini.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredItems.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="font-mono text-xs font-medium">
                          {item.id}
                        </div>
                        <div className="max-w-[170px] truncate font-mono text-[11px] text-muted-foreground">
                          {item.idempotencyKey}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{item.entityType}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm font-medium">{item.summary}</div>
                        {item.errorMessage && (
                          <div className="mt-0.5 flex items-center gap-1 text-xs text-destructive">
                            <AlertTriangleIcon className="size-3 shrink-0" />
                            <span>{item.errorMessage}</span>
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="tabular-nums text-muted-foreground">
                        {item.createdAt}
                      </TableCell>
                      <TableCell className="text-center font-mono text-xs">
                        {item.retryCount}/{item.maxRetries}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={syncStatusBadgeVariant(item.status)}
                          className="gap-1"
                        >
                          {item.status === "Tersinkron" && (
                            <CheckCircle2Icon className="size-3" />
                          )}
                          {item.status === "Tertunda" && (
                            <ClockIcon className="size-3" />
                          )}
                          {item.status === "Mengunggah" && (
                            <RefreshCwIcon className="size-3 animate-spin" />
                          )}
                          {item.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          {(item.status === "Tertunda" ||
                            item.status === "Gagal") && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={!isOnline || retryingId === item.id}
                              onClick={() => void syncSingleItem(item.id)}
                            >
                              <RefreshCwIcon
                                className={`size-3.5 ${retryingId === item.id ? "animate-spin" : ""}`}
                              />
                              Retry
                            </Button>
                          )}
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-8"
                            title="Lihat Payload JSON"
                            onClick={() => setDetailItem(item)}
                          >
                            <Code2Icon className="size-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Sheet Detail Payload */}
      <Sheet
        open={Boolean(detailItem)}
        onOpenChange={(open) => {
          if (!open) setDetailItem(null)
        }}
      >
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Detail Antrean — {detailItem?.id}</SheetTitle>
            <SheetDescription>
              {detailItem?.entityType} • {detailItem?.createdAt}
            </SheetDescription>
          </SheetHeader>
          {detailItem && (
            <div className="space-y-4 px-4 text-sm">
              <div className="space-y-1 rounded-lg border p-3">
                <div className="text-xs text-muted-foreground">
                  Idempotency Key (Anti-Duplikasi)
                </div>
                <div className="break-all font-mono text-xs">
                  {detailItem.idempotencyKey}
                </div>
              </div>

              {detailItem.errorMessage && (
                <div className="space-y-1 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-destructive">
                  <div className="text-xs font-medium">Pesan Error Terakhir</div>
                  <div className="text-xs">{detailItem.errorMessage}</div>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="text-xs font-medium text-muted-foreground">
                  Payload JSON Lokal
                </div>
                <pre className="max-h-72 overflow-auto rounded-lg bg-muted p-3 font-mono text-xs">
                  {JSON.stringify(detailItem.payload, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
