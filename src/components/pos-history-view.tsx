"use client"

import * as React from "react"
import { invoke, isTauri } from "@tauri-apps/api/core"
import { QRCodeSVG } from "qrcode.react"
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts"
import { toast } from "sonner"
import { CachedImage } from "@/components/cached-image"
import { CameraCaptureSheet } from "@/components/camera-capture-sheet"
import { PageAppBar } from "@/components/page-app-bar"
import {
  compressImageToDataUrl,
  deleteImageAssetByUrl,
} from "@/lib/supabase-storage"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { formatRupiah, type PosProduct } from "@/lib/pos-catalog"
import { useI18n } from "@/hooks/use-app-lang"
import { type PosHardwareSettings } from "@/lib/pos-hardware"
import {
  DEFAULT_RECEIPT_SETTINGS,
  type PosReceiptSettings,
} from "@/lib/pos-receipt"
import { cn } from "@/lib/utils"
import {
  ArrowDownWideNarrowIcon,
  ArrowUpNarrowWideIcon,
  BanIcon,
  BanknoteIcon,
  BoxIcon,
  CalendarIcon,
  CameraIcon,
  ChartNoAxesCombinedIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  CreditCardIcon,
  CrownIcon,
  DownloadIcon,
  GlobeIcon,
  ImageIcon,
  Loader2Icon,
  PrinterIcon,
  QrCodeIcon,
  ReceiptTextIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  SearchIcon,
  Settings2Icon,
  Share2Icon,
  ShoppingBagIcon,
  StoreIcon,
  Trash2Icon,
  TrendingUpIcon,
  WalletIcon,
  XIcon,
} from "lucide-react"

type HistoryTab = "list" | "analytics"
type DateFilter = "semua" | "hari_ini" | "kemarin" | "custom"
type AnalyticsPeriod = "hari_ini" | "minggu_ini" | "bulan_ini" | "semua"

function PaymentMethodIcon({
  method,
  className,
}: {
  method: string
  className?: string
}) {
  if (method === "QRIS") {
    return (
      <QrCodeIcon
        className={cn(
          "size-3.5 shrink-0 text-purple-600 dark:text-purple-400",
          className
        )}
      />
    )
  }
  if (method === "Tunai") {
    return (
      <BanknoteIcon
        className={cn(
          "size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400",
          className
        )}
      />
    )
  }
  if (method === "Transfer" || method === "Kartu") {
    return (
      <CreditCardIcon
        className={cn(
          "size-3.5 shrink-0 text-blue-600 dark:text-blue-400",
          className
        )}
      />
    )
  }
  return null
}

interface TransactionItem {
  productId?: string | null
  name: string
  sku?: string | null
  qty: number
  price: number
}

interface TransactionRecord {
  id: string
  uuid: string
  createdAtIso: string
  dateKey: string // YYYY-MM-DD
  dateLabel: string // e.g. "30 OCT 2026"
  time: string
  method: "Tunai" | "QRIS" | "Transfer" | "Pending"
  amount: number
  cashPaid: number
  changeAmount: number
  discountTotal: number
  status: "BERHASIL" | "PENDING" | "REFUND" | "VOID"
  cashier: string
  transferProofUrl?: string | null
  items: TransactionItem[]
}

function ReceiptBrandMark({
  size = "lg",
  logoUrl,
  storeName,
}: {
  size?: "lg" | "sm"
  logoUrl?: string | null
  storeName?: string
}) {
  const { t } = useI18n()
  const [imgError, setImgError] = React.useState(false)

  React.useEffect(() => {
    setImgError(false)
  }, [logoUrl])

  if (logoUrl && !imgError) {
    return (
      <CachedImage
        src={logoUrl}
        alt={storeName || t("Logo Toko", "Store Logo")}
        loading="eager"
        onError={() => setImgError(true)}
        className={cn(
          "shrink-0 rounded-full border border-neutral-100 object-cover shadow-xs dark:border-border",
          size === "lg" ? "size-14" : "size-6"
        )}
      />
    )
  }

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-[#9DE100] text-[#0E141B] shadow-xs",
        size === "lg" ? "size-14" : "size-6"
      )}
    >
      <StoreIcon
        className={size === "lg" ? "size-7 stroke-[2.2]" : "size-3.5 stroke-[2.3]"}
      />
    </div>
  )
}

import {
  fetchPosReportSummary,
  formatReportBucketLabel,
  invalidateAnalyticsCache,
  usePendingTxSyncCount,
  type AnalyticsRangeKey,
  type PosReportSummary,
} from "@/lib/analytics-service"
import { registerBackHandler } from "@/lib/back-handler"
import { localDb } from "@/lib/local-db-store"
import { getSupabaseClient } from "@/lib/supabase-client"
import { type PosUser } from "@/lib/pos-users"
import { adjustProductStockWithSync } from "@/lib/stock-service"
import {
  fetchRemoteTransactionCount,
  pullTransactionsBulk,
  readSyncCursors,
  type BulkPullProgress,
} from "@/lib/sync-engine"
import { DEFAULT_FREE_LIMITS } from "@/lib/pos-subscription"
import { ProBadge } from "@/components/pos-pro-gate"

export function PosHistoryView({
  products,
  setProducts,
  users = [],
  storeId = "default",
  storeName = "ZelloPOS",
  storeLogoUrl,
  receiptSettings = DEFAULT_RECEIPT_SETTINGS,
  hardware,
  hasFullHistory = true,
  onOpenSubscription,
  onSaveHardware,
  onOpenPrinter,
  onOpenReceipt,
  onDetailModeChange,
  isActive = true,
  initialTxId = null,
  initialReceiptOpen = false,
  onViewStateChange,
}: {
  products: PosProduct[]
  setProducts?: React.Dispatch<React.SetStateAction<PosProduct[]>>
  users?: PosUser[]
  storeId?: string
  storeName?: string
  storeLogoUrl?: string | null
  receiptSettings?: PosReceiptSettings
  hardware?: PosHardwareSettings
  hasFullHistory?: boolean
  onOpenSubscription?: () => void
  onSaveHardware?: (next: PosHardwareSettings) => void
  onOpenPrinter?: () => void
  onOpenReceipt?: () => void
  onDetailModeChange?: (isDetail: boolean) => void
  isActive?: boolean
  initialTxId?: string | null
  initialReceiptOpen?: boolean
  onViewStateChange?: (txId: string | null, receiptOpen: boolean) => void
}) {
  const { t, locale } = useI18n()
  const getMethodLabel = (method: string) =>
    method === "Tunai"
      ? t("Tunai", "Cash")
      : method === "Kartu"
        ? t("Kartu", "Card")
        : method === "Semua"
          ? t("Semua", "All")
          : method
  const getStatusLabel = (status: TransactionRecord["status"]) =>
    status === "BERHASIL"
      ? t("Berhasil", "Success")
      : status === "PENDING"
        ? t("Pending", "Pending")
        : status === "REFUND"
          ? t("Refund", "Refund")
          : t("Void", "Void")

  const [localTxLimit, setLocalTxLimit] = React.useState(300)
  const [dbTransactions, setDbTransactions] = React.useState<
    TransactionRecord[]
  >([])
  const [loadingOlder, setLoadingOlder] = React.useState(false)
  const [bulkProgress, setBulkProgress] = React.useState<BulkPullProgress | null>(
    null
  )
  const [remoteTxTotal, setRemoteTxTotal] = React.useState<number | null>(
    () => readSyncCursors(storeId).remoteTxTotal
  )
  const [hasMoreOlder, setHasMoreOlder] = React.useState(
    () => !readSyncCursors(storeId).allHistoryLoaded
  )
  const bulkAbortRef = React.useRef<AbortController | null>(null)
  const [voidingTx, setVoidingTx] = React.useState(false)

  React.useEffect(() => {
    const cursors = readSyncCursors(storeId)
    setRemoteTxTotal(cursors.remoteTxTotal)
    setHasMoreOlder(!cursors.allHistoryLoaded)
    return () => {
      bulkAbortRef.current?.abort()
    }
  }, [storeId])

  // Ambil total baris remote via HEAD count (0 egress baris) bila toko punya banyak transaksi
  React.useEffect(() => {
    if (dbTransactions.length < 200 || !hasMoreOlder || remoteTxTotal !== null) {
      return
    }
    let cancelled = false
    void fetchRemoteTransactionCount(storeId).then((count) => {
      if (!cancelled && count !== null) {
        setRemoteTxTotal(count)
        if (count <= dbTransactions.length) {
          setHasMoreOlder(false)
        }
      }
    })
    return () => {
      cancelled = true
    }
  }, [storeId, dbTransactions.length, hasMoreOlder, remoteTxTotal])

  const userNameById = React.useMemo(() => {
    const map = new Map<string, string>()
    for (const u of users) {
      if (u.userId) map.set(u.userId, u.name)
      map.set(u.id, u.name)
    }
    return map
  }, [users])

  const loadLocalTransactions = React.useCallback(async () => {
    const rows = await localDb.listTransactionsWithItems(storeId, {
      limit: localTxLimit,
    })
    const mapped: TransactionRecord[] = rows.map(({ transaction, items }) => {
      const createdAtIso = transaction.created_at ?? new Date().toISOString()
      const dt = new Date(createdAtIso)
      const dateKey = dt.toISOString().slice(0, 10)
      const dateLabel = dt
        .toLocaleDateString(locale, {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
        .toUpperCase()
      const time = dt.toLocaleTimeString(locale, {
        hour: "2-digit",
        minute: "2-digit",
      })
      const status: TransactionRecord["status"] =
        transaction.status === "Dibatalkan"
          ? "VOID"
          : transaction.status === "Pending"
            ? "PENDING"
            : "BERHASIL"
      const cashierName = transaction.cashier_id
        ? (userNameById.get(transaction.cashier_id) ?? t("Kasir", "Cashier"))
        : t("Kasir", "Cashier")
      const amount = Number(transaction.total_amount || 0)
      return {
        id:
          transaction.local_id ??
          `#${transaction.id.slice(0, 8).toUpperCase()}`,
        uuid: transaction.id,
        createdAtIso,
        dateKey,
        dateLabel,
        time,
        method: transaction.payment_method ?? "Tunai",
        amount,
        cashPaid: Number(transaction.cash_paid ?? amount),
        changeAmount: Number(transaction.change_amount ?? 0),
        discountTotal: Number(transaction.discount_total ?? 0),
        status,
        cashier: cashierName,
        transferProofUrl: transaction.transfer_proof_url ?? null,
        items: items.map((i) => ({
          productId: i.product_id,
          name: i.product_name,
          sku: i.product_sku,
          qty: Number(i.quantity || 1),
          price: Number(i.unit_price || 0),
        })),
      }
    })
    setDbTransactions(mapped)
  }, [storeId, userNameById, localTxLimit, locale, t])

  React.useEffect(() => {
    if (!isActive) return
    void loadLocalTransactions()
  }, [loadLocalTransactions, isActive])

  const handleBulkLoad = async (mode: "500" | "3m" | "all") => {
    if (loadingOlder || dbTransactions.length === 0) return
    const oldestIso = dbTransactions.reduce(
      (min, tx) => (tx.createdAtIso < min ? tx.createdAtIso : min),
      dbTransactions[0].createdAtIso
    )
    const controller = new AbortController()
    bulkAbortRef.current = controller
    setLoadingOlder(true)
    setBulkProgress({
      pulledTotal: 0,
      batchesDone: 0,
      localTotal: dbTransactions.length,
      remoteTotal: remoteTxTotal,
      oldestIso,
      done: false,
      cancelled: false,
    })

    const untilIso =
      mode === "3m"
        ? new Date(Date.now() - 90 * 86400000).toISOString()
        : undefined
    const maxRows = mode === "500" ? 500 : undefined

    try {
      const res = await pullTransactionsBulk({
        storeId,
        startBeforeIso: oldestIso,
        maxRows,
        untilIso,
        batchSize: 500,
        signal: controller.signal,
        onProgress: (progress) => {
          setBulkProgress(progress)
          if (progress.remoteTotal !== null) {
            setRemoteTxTotal(progress.remoteTotal)
          }
        },
      })

      setLocalTxLimit((prev) => Math.max(prev, res.pulledTotal + prev))
      await loadLocalTransactions()
      setHasMoreOlder(res.hasMore)

      if (res.error) {
        toast.error(t(`Gagal memuat arsip: ${res.error}`, `Failed to load archive: ${res.error}`))
      } else if (res.cancelled) {
        toast.info(
          t(
            `Dijeda. ${res.pulledTotal.toLocaleString(locale)} transaksi sudah tersimpan & bisa dilanjutkan kapan saja.`,
            `Paused. ${res.pulledTotal.toLocaleString(locale)} transactions saved & can be resumed anytime.`
          )
        )
      } else if (res.pulledTotal === 0) {
        toast.info(
          t(
            "Tidak ada transaksi lebih lama pada rentang ini.",
            "No older transactions found in this range."
          )
        )
      } else {
        toast.success(
          t(
            `${res.pulledTotal.toLocaleString(locale)} transaksi lama tersimpan di lokal.`,
            `${res.pulledTotal.toLocaleString(locale)} older transactions saved locally.`
          )
        )
      }
    } finally {
      bulkAbortRef.current = null
      setLoadingOlder(false)
    }
  }

  const handlePauseBulkLoad = () => {
    bulkAbortRef.current?.abort()
  }

  const handleVoidTransaction = async (tx: TransactionRecord) => {
    if (voidingTx || tx.status === "VOID") return
    setVoidingTx(true)
    try {
      await localDb.updateTransactionStatus(
        storeId,
        tx.uuid,
        "Dibatalkan",
        "Dibatalkan (Void) dari Riwayat",
        true
      )
      // Kembalikan stok produk yang ada di katalog
      if (setProducts) {
        for (const item of tx.items) {
          if (!item.productId) continue
          const prod = products.find((p) => p.id === item.productId)
          if (!prod || prod.isInfiniteStock) continue
          const nextStock = prod.stock + item.qty
          setProducts((prev) =>
            prev.map((p) =>
              p.id === prod.id ? { ...p, stock: nextStock } : p
            )
          )
          void adjustProductStockWithSync({
            storeId,
            product: prod,
            nextStock,
            movementType: "Retur",
            note: `Void transaksi ${tx.id}`,
          })
        }
      }
      setDbTransactions((prev) =>
        prev.map((row) =>
          row.uuid === tx.uuid ? { ...row, status: "VOID" } : row
        )
      )
      setSelectedTx((prev) =>
        prev && prev.uuid === tx.uuid ? { ...prev, status: "VOID" } : prev
      )
      invalidateAnalyticsCache(storeId)
      toast.success(
        t(
          `Transaksi ${tx.id} dibatalkan (Void)`,
          `Transaction ${tx.id} cancelled (Void)`
        )
      )
    } finally {
      setVoidingTx(false)
    }
  }
  const [activeTab, setActiveTab] = React.useState<HistoryTab>("list")
  const [searchQuery, setSearchQuery] = React.useState("")
  const [methodFilter, setMethodFilter] = React.useState<string>("Semua")
  const [statusFilter, setStatusFilter] = React.useState<
    "SEMUA" | "BERHASIL" | "PENDING" | "VOID"
  >("SEMUA")
  const [sortDesc, setSortDesc] = React.useState(true)
  const [dateFilter, setDateFilter] = React.useState<DateFilter>("semua")
  const [customDate, setCustomDate] = React.useState("")
  const dateInputRef = React.useRef<HTMLInputElement | null>(null)
  const [pageSize, setPageSize] = React.useState(20)
  const [currentPage, setCurrentPage] = React.useState(1)
  const [analyticsPeriod, setAnalyticsPeriod] =
    React.useState<AnalyticsPeriod>("semua")
  const [rpcAnalytics, setRpcAnalytics] =
    React.useState<PosReportSummary | null>(null)
  const [rpcAnalyticsLoading, setRpcAnalyticsLoading] = React.useState(false)
  const pendingTxSyncCount = usePendingTxSyncCount(storeId)

  const rpcAnalyticsReqIdRef = React.useRef(0)

  const loadAnalyticsRpc = React.useCallback(
    async (forceRefresh = false) => {
      const reqId = ++rpcAnalyticsReqIdRef.current
      setRpcAnalyticsLoading(true)
      try {
        const range: AnalyticsRangeKey =
          analyticsPeriod === "hari_ini"
            ? "today"
            : analyticsPeriod === "minggu_ini"
              ? "7d"
              : analyticsPeriod === "bulan_ini"
                ? "30d"
                : "all"
        const res = await fetchPosReportSummary({
          storeId,
          range,
          topLimit: 10,
          topSort: "quantity",
          forceRefresh,
        })
        if (reqId === rpcAnalyticsReqIdRef.current) {
          setRpcAnalytics(res)
        }
      } finally {
        if (reqId === rpcAnalyticsReqIdRef.current) {
          setRpcAnalyticsLoading(false)
        }
      }
    },
    [storeId, analyticsPeriod]
  )

  React.useEffect(() => {
    if (activeTab !== "analytics") return
    setRpcAnalytics(null)
    void loadAnalyticsRpc(false)
  }, [activeTab, loadAnalyticsRpc])
  const [selectedTx, setSelectedTx] = React.useState<TransactionRecord | null>(
    () =>
      initialTxId
        ? (dbTransactions.find((t) => t.id === initialTxId) ?? null)
        : null
  )
  const [receiptOpen, setReceiptOpen] = React.useState(
    () => Boolean(initialTxId && initialReceiptOpen)
  )
  const [printingReceipt, setPrintingReceipt] = React.useState(false)
  const [detectedPrinters, setDetectedPrinters] = React.useState<string[]>([])
  const [proofCameraOpen, setProofCameraOpen] = React.useState(false)
  const [savingProof, setSavingProof] = React.useState(false)
  const proofFileInputRef = React.useRef<HTMLInputElement | null>(null)

  const handleSaveTransferProof = React.useCallback(
    async (nextUrl: string | null) => {
      if (!selectedTx || !storeId) return
      const prevUrl = selectedTx.transferProofUrl ?? null
      setSavingProof(true)
      try {
        await localDb.updateTransactionTransferProof(
          storeId,
          selectedTx.uuid,
          nextUrl,
          prevUrl
        )
        // Coba hapus langsung di bucket & kosongkan kolom di Supabase bila online (juga dijadwalkan di outbox sebagai cadangan)
        if (prevUrl && prevUrl !== nextUrl && prevUrl.startsWith("http")) {
          void deleteImageAssetByUrl(prevUrl, "store-assets")
        }
        if (nextUrl === null) {
          const supabase = getSupabaseClient()
          if (supabase && (typeof navigator === "undefined" || navigator.onLine)) {
            void supabase
              .from("transactions")
              .update({ transfer_proof_url: null })
              .eq("id", selectedTx.uuid)
          }
        }
        setSelectedTx((prev) =>
          prev && prev.uuid === selectedTx.uuid
            ? { ...prev, transferProofUrl: nextUrl }
            : prev
        )
        setDbTransactions((prev) =>
          prev.map((tx) =>
            tx.uuid === selectedTx.uuid
              ? { ...tx, transferProofUrl: nextUrl }
              : tx
          )
        )
        toast.success(
          nextUrl
            ? t("Bukti transfer berhasil disimpan", "Transfer proof saved successfully")
            : t("Bukti transfer dihapus", "Transfer proof deleted")
        )
      } catch {
        toast.error(t("Gagal menyimpan bukti transfer", "Failed to save transfer proof"))
      } finally {
        setSavingProof(false)
      }
    },
    [selectedTx, storeId, t]
  )

  const handleProofFileChange = React.useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      e.target.value = ""
      if (!file) return
      if (!file.type.startsWith("image/")) {
        toast.error(
          t(
            "File bukti transfer harus berupa gambar",
            "Transfer proof file must be an image"
          )
        )
        return
      }
      try {
        const compressed = await compressImageToDataUrl(file, {
          maxDim: 1024,
          quality: 0.62,
        })
        await handleSaveTransferProof(compressed)
      } catch {
        toast.error(
          t(
            "Gagal memproses foto bukti transfer",
            "Failed to process transfer proof photo"
          )
        )
      }
    },
    [handleSaveTransferProof, t]
  )

  const handledInitialTxIdRef = React.useRef<string | null>(null)

  React.useEffect(() => {
    if (!isActive) return
    if (!selectedTx && initialTxId && handledInitialTxIdRef.current !== initialTxId) {
      return
    }
    onViewStateChange?.(selectedTx?.id ?? null, receiptOpen)
  }, [isActive, selectedTx, receiptOpen, initialTxId, onViewStateChange])

  // Pilih otomatis transaksi sekali saja ketika diarahkan dari Kasir (mis. tombol "Lihat Transaksi" setelah bayar)
  React.useEffect(() => {
    if (!isActive) return
    if (!initialTxId) {
      handledInitialTxIdRef.current = null
      return
    }
    if (handledInitialTxIdRef.current === initialTxId) return
    const matched = dbTransactions.find(
      (t) => t.id === initialTxId || t.uuid === initialTxId
    )
    if (matched) {
      handledInitialTxIdRef.current = initialTxId
      setSelectedTx(matched)
      setReceiptOpen(Boolean(initialReceiptOpen))
    }
  }, [isActive, initialTxId, initialReceiptOpen, dbTransactions])

  React.useEffect(() => {
    if (!receiptOpen || !isTauri()) return
    let cancelled = false
    invoke<string[]>("list_system_printers")
      .then((list) => {
        if (!cancelled) setDetectedPrinters(list)
      })
      .catch(() => {
        // Abaikan jika gagal membaca daftar printer
      })
    return () => {
      cancelled = true
    }
  }, [receiptOpen])

  const printerDeviceOptions = React.useMemo(() => {
    let custom: string[] = []
    try {
      const saved = localStorage.getItem("tauri-pos-custom-printers")
      if (saved) custom = JSON.parse(saved)
    } catch {
      // Abaikan error localStorage
    }
    const merged = [...detectedPrinters, ...custom]
    if (hardware?.printerNameOrPort?.trim()) {
      merged.push(hardware.printerNameOrPort.trim())
    }
    return Array.from(new Set(merged.filter(Boolean)))
  }, [detectedPrinters, hardware?.printerNameOrPort])

  React.useEffect(() => {
    if (!isActive) return
    onDetailModeChange?.(Boolean(selectedTx))
  }, [selectedTx, onDetailModeChange, isActive])

  React.useEffect(() => {
    if (!isActive) return
    return registerBackHandler(() => {
      if (receiptOpen) {
        setReceiptOpen(false)
        return true
      }
      if (selectedTx) {
        setSelectedTx(null)
        return true
      }
      return false
    })
  }, [receiptOpen, selectedTx, isActive])

  React.useEffect(() => {
    return () => {
      onDetailModeChange?.(false)
    }
  }, [onDetailModeChange])

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(label)
    } catch {
      toast.error(t("Gagal menyalin teks", "Failed to copy text"))
    }
  }

  const historyCutoffKey = React.useMemo(() => {
    if (hasFullHistory) return null
    const d = new Date(Date.now() - DEFAULT_FREE_LIMITS.historyDays * 86400000)
    return d.toISOString().slice(0, 10)
  }, [hasFullHistory])

  const hiddenOlderTxCount = React.useMemo(() => {
    if (!historyCutoffKey) return 0
    return dbTransactions.filter((tx) => tx.dateKey < historyCutoffKey).length
  }, [dbTransactions, historyCutoffKey])

  const filteredTransactions = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const todayKey = new Date().toISOString().slice(0, 10)
    const yesterdayKey = new Date(Date.now() - 86400000).toISOString().slice(0, 10)
    const list = dbTransactions.filter((tx) => {
      if (historyCutoffKey && tx.dateKey < historyCutoffKey) return false
      if (methodFilter !== "Semua" && tx.method !== methodFilter) return false
      if (statusFilter !== "SEMUA" && tx.status !== statusFilter) return false
      if (dateFilter === "hari_ini" && tx.dateKey !== todayKey) return false
      if (dateFilter === "kemarin" && tx.dateKey !== yesterdayKey) return false
      if (dateFilter === "custom" && customDate && tx.dateKey !== customDate) {
        return false
      }
      if (!q) return true
      return (
        tx.id.toLowerCase().includes(q) ||
        tx.method.toLowerCase().includes(q) ||
        tx.items.some((item) => item.name.toLowerCase().includes(q))
      )
    })

    return [...list].sort((a, b) => {
      const keyA = `${a.dateKey} ${a.time}`
      const keyB = `${b.dateKey} ${b.time}`
      return sortDesc ? keyB.localeCompare(keyA) : keyA.localeCompare(keyB)
    })
  }, [dbTransactions, historyCutoffKey, searchQuery, methodFilter, statusFilter, dateFilter, customDate, sortDesc])

  const totalPages = Math.max(
    1,
    Math.ceil(filteredTransactions.length / pageSize)
  )
  const safePage = Math.min(currentPage, totalPages)
  const paginatedTransactions = React.useMemo(() => {
    const start = (safePage - 1) * pageSize
    return filteredTransactions.slice(start, start + pageSize)
  }, [filteredTransactions, safePage, pageSize])

  const groupedByDate = React.useMemo(() => {
    const groups: { dateLabel: string; items: TransactionRecord[] }[] = []
    for (const tx of paginatedTransactions) {
      const last = groups[groups.length - 1]
      if (last && last.dateLabel === tx.dateLabel) {
        last.items.push(tx)
      } else {
        groups.push({ dateLabel: tx.dateLabel, items: [tx] })
      }
    }
    return groups
  }, [paginatedTransactions])

  const totalOmzet = React.useMemo(
    () =>
      filteredTransactions
        .filter((tx) => tx.status === "BERHASIL")
        .reduce((sum, tx) => sum + tx.amount, 0),
    [filteredTransactions]
  )

  const successfulTxCount = React.useMemo(
    () => filteredTransactions.filter((tx) => tx.status === "BERHASIL").length,
    [filteredTransactions]
  )

  const analyticsFilteredTxs = React.useMemo(() => {
    const now = new Date()
    const startOfDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    ).getTime()
    return dbTransactions.filter((tx) => {
      if (tx.status !== "BERHASIL") return false
      if (analyticsPeriod === "semua") return true
      const ts = new Date(tx.createdAtIso).getTime()
      if (Number.isNaN(ts)) return false
      if (analyticsPeriod === "hari_ini") return ts >= startOfDay
      if (analyticsPeriod === "minggu_ini") return ts >= startOfDay - 6 * 86400000
      return ts >= startOfDay - 29 * 86400000
    })
  }, [dbTransactions, analyticsPeriod])

  const analytics = React.useMemo(() => {
    const subtitle =
      analyticsPeriod === "hari_ini"
        ? t("HARIAN", "DAILY")
        : analyticsPeriod === "minggu_ini"
          ? t("MINGGUAN", "WEEKLY")
          : analyticsPeriod === "bulan_ini"
            ? t("30 HARI TERAKHIR", "LAST 30 DAYS")
            : t("KESELURUHAN", "ALL TIME")

    if (rpcAnalytics) {
      return {
        subtitle: `${subtitle} • ${rpcAnalytics.total_transactions.toLocaleString(locale)} ${t("TRANSAKSI", "TRANSACTIONS")}`,
        sourceLabel: t("Cloud RPC", "Cloud RPC"),
        points: rpcAnalytics.series.map((row) => ({
          label: formatReportBucketLabel(row.bucket, rpcAnalytics.bucket),
          value: row.net_total,
        })),
      }
    }

    const sortedAsc = [...analyticsFilteredTxs].sort((a, b) =>
      a.createdAtIso.localeCompare(b.createdAtIso)
    )
    const buckets = new Map<string, number>()
    for (const tx of sortedAsc) {
      const dt = new Date(tx.createdAtIso)
      const label =
        analyticsPeriod === "hari_ini"
          ? `${String(dt.getHours()).padStart(2, "0")}:00`
          : dt.toLocaleDateString(locale, { day: "2-digit", month: "short" })
      buckets.set(label, (buckets.get(label) ?? 0) + tx.amount)
    }
    return {
      subtitle: `${subtitle} • ${sortedAsc.length.toLocaleString(locale)} ${t("TRANSAKSI", "TRANSACTIONS")}`,
      sourceLabel: t("Data Lokal", "Local Data"),
      points: Array.from(buckets.entries()).map(([label, value]) => ({
        label,
        value,
      })),
    }
  }, [analyticsFilteredTxs, analyticsPeriod, rpcAnalytics, t, locale])

  const topProducts = React.useMemo(() => {
    const prodById = new Map(products.map((p) => [p.id, p]))
    if (rpcAnalytics) {
      return rpcAnalytics.top_products.slice(0, 10).map((item, idx) => {
        const matched = item.product_id ? prodById.get(item.product_id) : undefined
        return {
          id: item.product_id || `${item.name}-${idx}`,
          name: item.name,
          sku: item.sku || matched?.sku || "-",
          image: matched?.image,
          sold: item.quantity,
          rank: String(idx + 1).padStart(2, "0"),
        }
      })
    }

    const aggregated = new Map<
      string,
      { id: string; name: string; sku: string; image?: string; sold: number }
    >()
    for (const tx of analyticsFilteredTxs) {
      for (const item of tx.items) {
        const key = item.productId || item.name
        const matched = item.productId ? prodById.get(item.productId) : undefined
        const existing = aggregated.get(key)
        if (existing) {
          existing.sold += item.qty
        } else {
          aggregated.set(key, {
            id: key,
            name: item.name,
            sku: item.sku || matched?.sku || "-",
            image: matched?.image,
            sold: item.qty,
          })
        }
      }
    }
    return Array.from(aggregated.values())
      .sort((a, b) => b.sold - a.sold)
      .slice(0, 10)
      .map((item, idx) => ({
        ...item,
        rank: String(idx + 1).padStart(2, "0"),
      }))
  }, [analyticsFilteredTxs, products, rpcAnalytics])

  if (selectedTx && receiptOpen) {
    const displayStore = receiptSettings.storeName.trim() || storeName
    const prefix = receiptSettings.receiptPrefix.trim()
    const displayTxNo = prefix ? `${prefix}${selectedTx.id}` : selectedTx.id
    const receiptBase =
      (import.meta.env.VITE_RECEIPT_BASE_URL as string | undefined)?.trim() ||
      "https://zellopos.vercel.app"
    const receiptUrl = `${receiptBase.replace(/\/$/, "")}/receipt/${selectedTx.uuid}`
    const receiptText = [
      displayStore,
      receiptSettings.showAddress ? receiptSettings.storeAddress : "",
      receiptSettings.showPhone ? `${t("Telp", "Phone")}: ${receiptSettings.storePhone}` : "",
      receiptSettings.showHeaderMessage ? receiptSettings.headerMessage : "",
      "------------------------",
      `${t("No. Transaksi", "Transaction No.")}: ${displayTxNo}`,
      `${t("Tanggal", "Date")}: ${selectedTx.dateLabel}, ${selectedTx.time}`,
      receiptSettings.showCashier ? `${t("Kasir", "Cashier")}: ${selectedTx.cashier}` : "",
      receiptSettings.showPaymentMethod ? `${t("Metode", "Method")}: ${getMethodLabel(selectedTx.method)}` : "",
      "------------------------",
      ...selectedTx.items.map(
        (item) =>
          `${item.name}\n${item.qty} x ${formatRupiah(item.price)}  ${formatRupiah(item.qty * item.price)}`
      ),
      "------------------------",
      `${t("Total Belanja", "Total")}: ${formatRupiah(selectedTx.amount)}`,
      `${t("Bayar", "Paid")}: ${formatRupiah(selectedTx.cashPaid)}`,
      `${t("Kembalian", "Change")}: ${formatRupiah(selectedTx.changeAmount)}`,
      receiptSettings.showQrCode ? receiptUrl : "",
      receiptSettings.freeSection.trim(),
      receiptSettings.website.trim(),
      receiptSettings.showFooterMessage ? receiptSettings.footerMessage : "",
      receiptSettings.showWatermark ? "Powered by ZelloPOS" : "",
    ]
      .filter(Boolean)
      .join("\n")

    const handlePrintDigitalReceipt = async () => {
      if (!isTauri() || !hardware) {
        toast.info(
          t(
            "Cetak langsung tersedia saat dijalankan di aplikasi Tauri.",
            "Direct printing is available when running in the Tauri app."
          )
        )
        return
      }
      setPrintingReceipt(true)
      try {
        if (hardware.printerConnection === "LAN") {
          await invoke("print_escpos_lan", {
            ip: hardware.printerIp,
            port: hardware.printerPort,
            autoCut: hardware.autoCut,
            text: receiptText,
          })
          toast.success(
            t(`Struk ${selectedTx.id} dicetak`, `Receipt ${selectedTx.id} printed`)
          )
        } else if (hardware.printerConnection === "USB") {
          await invoke("print_raw_system", {
            printerName: hardware.printerNameOrPort,
            text: receiptText,
          })
          toast.success(
            t(`Struk ${selectedTx.id} dicetak`, `Receipt ${selectedTx.id} printed`)
          )
        } else {
          toast.info(
            t(
              "Bluetooth SPP membutuhkan plugin native Android.",
              "Bluetooth SPP requires the native Android plugin."
            )
          )
        }
      } catch (err) {
        toast.error(
          typeof err === "string"
            ? err
            : err instanceof Error
              ? err.message
              : t("Gagal mencetak struk", "Failed to print receipt")
        )
      } finally {
        setPrintingReceipt(false)
      }
    }

    const handleShareReceipt = async () => {
      if (navigator.share) {
        try {
          await navigator.share({
            title: `${t("Struk", "Receipt")} ${selectedTx.id}`,
            text: receiptText,
          })
          return
        } catch {
          return
        }
      }
      await copyText(
        receiptText,
        t("Teks struk disalin untuk dibagikan", "Receipt text copied to share")
      )
    }

    const handleSaveReceiptImage = async () => {
      const canvas = document.createElement("canvas")
      const width = 620
      const lineCount = selectedTx.items.length * 2 + 12
      canvas.width = width
      canvas.height = Math.max(680, lineCount * 36 + 180)
      const ctx = canvas.getContext("2d")
      if (!ctx) return

      ctx.fillStyle = "#FFFFFF"
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      let y = 64
      ctx.textAlign = "center"
      ctx.fillStyle = "#0A0A0A"
      ctx.font = "800 30px system-ui, -apple-system, sans-serif"
      ctx.fillText(displayStore, width / 2, y)
      y += 34

      if (receiptSettings.showPhone && receiptSettings.storePhone) {
        ctx.fillStyle = "#525252"
        ctx.font = "500 18px system-ui, -apple-system, sans-serif"
        ctx.fillText(`${t("Telp", "Phone")}: ${receiptSettings.storePhone}`, width / 2, y)
        y += 30
      }

      ctx.strokeStyle = "#E5E5E5"
      ctx.setLineDash([8, 6])
      ctx.beginPath()
      ctx.moveTo(40, y)
      ctx.lineTo(width - 40, y)
      ctx.stroke()
      ctx.setLineDash([])
      y += 36

      ctx.font = "600 19px system-ui, -apple-system, sans-serif"
      ctx.textAlign = "left"
      ctx.fillStyle = "#737373"
      ctx.fillText(t("No. Transaksi", "Transaction No."), 40, y)
      ctx.textAlign = "right"
      ctx.fillStyle = "#0A0A0A"
      ctx.fillText(selectedTx.id, width - 40, y)
      y += 30

      ctx.textAlign = "left"
      ctx.fillStyle = "#737373"
      ctx.fillText(t("Tanggal", "Date"), 40, y)
      ctx.textAlign = "right"
      ctx.fillStyle = "#0A0A0A"
      ctx.fillText(`${selectedTx.dateLabel}, ${selectedTx.time}`, width - 40, y)
      y += 40

      for (const item of selectedTx.items) {
        ctx.textAlign = "left"
        ctx.fillStyle = "#0A0A0A"
        ctx.font = "700 20px system-ui, -apple-system, sans-serif"
        ctx.fillText(item.name, 40, y)
        ctx.textAlign = "right"
        ctx.fillText(formatRupiah(item.qty * item.price), width - 40, y)
        y += 26
        ctx.textAlign = "left"
        ctx.fillStyle = "#737373"
        ctx.font = "500 17px system-ui, -apple-system, sans-serif"
        ctx.fillText(`${item.qty} x ${formatRupiah(item.price)}`, 40, y)
        y += 34
      }

      y += 10
      ctx.strokeStyle = "#E5E5E5"
      ctx.beginPath()
      ctx.moveTo(40, y)
      ctx.lineTo(width - 40, y)
      ctx.stroke()
      y += 38

      ctx.textAlign = "left"
      ctx.fillStyle = "#0A0A0A"
      ctx.font = "800 22px system-ui, -apple-system, sans-serif"
      ctx.fillText(t("Total Belanja", "Total"), 40, y)
      ctx.textAlign = "right"
      ctx.fillText(formatRupiah(selectedTx.amount), width - 40, y)
      y += 48

      ctx.textAlign = "center"
      ctx.fillStyle = "#525252"
      ctx.font = "600 18px system-ui, -apple-system, sans-serif"
      if (receiptSettings.showFooterMessage && receiptSettings.footerMessage) {
        ctx.fillText(receiptSettings.footerMessage, width / 2, y)
        y += 28
      }
      if (receiptSettings.showWatermark) {
        ctx.fillStyle = "#737373"
        ctx.font = "700 16px system-ui, -apple-system, sans-serif"
        ctx.fillText("Powered by ZelloPOS", width / 2, y)
      }

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((res) => {
          if (res) resolve(res)
          else reject(new Error(t("Gagal membuat gambar struk", "Failed to create receipt image")))
        }, "image/png")
      })

      const fileName = `${t("Struk", "Receipt")} ${selectedTx.id.replace("#", "")}.png`
      if (typeof window.showSaveFilePicker === "function") {
        try {
          const handle = await window.showSaveFilePicker({
            suggestedName: fileName,
            types: [
              { description: t("Gambar PNG", "PNG Image"), accept: { "image/png": [".png"] } },
            ],
          })
          const writable = await handle.createWritable()
          await writable.write(blob)
          await writable.close()
          toast.success(t("Gambar struk berhasil disimpan", "Receipt image saved successfully"))
          return
        } catch (err) {
          if (err instanceof DOMException && err.name === "AbortError") return
        }
      }

      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = fileName
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      toast.success(t("Gambar struk diunduh", "Receipt image downloaded"))
    }

    return (
      <div className="mx-auto flex w-full max-w-lg flex-col gap-5 px-4 pb-8 lg:px-6">
        {/* Sticky Header Struk Digital */}
        <PageAppBar
          title={t("Struk Digital", "Digital Receipt")}
          centerTitle
          backIcon="arrow"
          onBack={() => setReceiptOpen(false)}
          backAriaLabel={t("Kembali ke detail transaksi", "Back to transaction details")}
          right={
            <div className="flex items-center gap-1.5">
              {onOpenReceipt && (
                <button
                  type="button"
                  onClick={() => onOpenReceipt()}
                  aria-label={t("Kustomisasi struk", "Customize receipt")}
                  title={t("Kustomisasi Struk", "Customize Receipt")}
                  className="flex size-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-800 transition-colors hover:bg-neutral-200 active:scale-95 dark:bg-muted dark:text-foreground"
                >
                  <ReceiptTextIcon className="size-5 stroke-[1.9]" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenPrinter?.()}
                aria-label={t("Pengaturan printer", "Printer settings")}
                title={t("Atur Printer", "Printer Settings")}
                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-800 transition-colors hover:bg-neutral-200 active:scale-95 dark:bg-muted dark:text-foreground"
              >
                <Settings2Icon className="size-5 stroke-[1.9]" />
              </button>
            </div>
          }
        />

        {/* Kartu Struk Digital */}
        <div className="rounded-[24px] border border-neutral-100 bg-white px-6 py-7 shadow-[0_6px_28px_rgba(0,0,0,0.04)] dark:border-border dark:bg-card">
          <div className="flex flex-col items-center text-center">
            {receiptSettings.showLogo && (
              <div className="mb-3">
                <ReceiptBrandMark
                  size="lg"
                  logoUrl={storeLogoUrl}
                  storeName={displayStore}
                />
              </div>
            )}
            <p className="text-[20px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
              {displayStore}
            </p>
            {receiptSettings.showAddress && receiptSettings.storeAddress && (
              <p className="mt-0.5 text-[12px] text-neutral-500 dark:text-muted-foreground">
                {receiptSettings.storeAddress}
              </p>
            )}
            {receiptSettings.showPhone && receiptSettings.storePhone && (
              <p className="mt-0.5 text-[12.5px] font-medium text-neutral-600 dark:text-muted-foreground">
                {t("Telp", "Phone")}: {receiptSettings.storePhone}
              </p>
            )}
            {receiptSettings.showHeaderMessage &&
              receiptSettings.headerMessage && (
                <span className="mt-2.5 inline-block rounded-md bg-neutral-100 px-3 py-1 text-[11.5px] italic text-neutral-600 dark:bg-muted dark:text-muted-foreground">
                  {receiptSettings.headerMessage}
                </span>
              )}
          </div>

          <div className="my-5 border-t border-neutral-100 dark:border-border" />

          {/* Meta Transaksi */}
          <div className="space-y-2.5 text-[13.5px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-neutral-500 dark:text-muted-foreground">
                {t("No. Transaksi", "Transaction No.")}
              </span>
              <span className="font-mono font-extrabold text-neutral-950 dark:text-foreground">
                {displayTxNo}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-neutral-500 dark:text-muted-foreground">
                {t("Tanggal", "Date")}
              </span>
              <span className="font-bold text-neutral-950 tabular-nums dark:text-foreground">
                {selectedTx.dateLabel}, {selectedTx.time}
              </span>
            </div>
            {receiptSettings.showCashier && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-neutral-500 dark:text-muted-foreground">
                  {t("Kasir", "Cashier")}
                </span>
                <span className="font-bold text-neutral-950 dark:text-foreground">
                  {selectedTx.cashier}
                </span>
              </div>
            )}
            {receiptSettings.showPaymentMethod && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-neutral-500 dark:text-muted-foreground">
                  {t("Pembayaran", "Payment")}
                </span>
                <span className="font-bold text-neutral-950 dark:text-foreground">
                  {getMethodLabel(selectedTx.method)}
                </span>
              </div>
            )}
          </div>

          <div className="my-5 border-t border-neutral-100 dark:border-border" />

          {/* Item Pesanan */}
          <div className="space-y-3 text-[13.5px]">
            {selectedTx.items.map((item, idx) => (
              <div key={idx} className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-bold text-neutral-950 dark:text-foreground">
                    {item.name}
                  </p>
                  <p className="mt-0.5 text-[12px] text-neutral-500 tabular-nums dark:text-muted-foreground">
                    {item.qty} x {formatRupiah(item.price)}
                  </p>
                </div>
                <span className="shrink-0 font-bold text-neutral-950 tabular-nums dark:text-foreground">
                  {formatRupiah(item.qty * item.price)}
                </span>
              </div>
            ))}
          </div>

          <div className="my-5 border-t border-neutral-100 dark:border-border" />

          {/* Ringkasan Pembayaran */}
          <div className="space-y-2.5 text-[14px]">
            <div className="flex items-center justify-between">
              <span className="text-neutral-500 dark:text-muted-foreground">
                {t("Total Belanja", "Total")}
              </span>
              <span className="text-[15.5px] font-extrabold text-neutral-950 tabular-nums dark:text-foreground">
                {formatRupiah(selectedTx.amount)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-neutral-500 dark:text-muted-foreground">
                {t("Bayar", "Paid")}
              </span>
              <span className="font-bold text-neutral-950 tabular-nums dark:text-foreground">
                {formatRupiah(selectedTx.cashPaid)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-neutral-500 dark:text-muted-foreground">
                {t("Kembalian", "Change")}
              </span>
              <span className="font-bold text-neutral-950 tabular-nums dark:text-foreground">
                {formatRupiah(selectedTx.changeAmount)}
              </span>
            </div>
          </div>

          {receiptSettings.freeSection.trim() && (
            <>
              <div className="my-5 border-t border-dashed border-neutral-200 dark:border-border" />
              <p className="whitespace-pre-line text-center text-[12px] leading-relaxed text-neutral-600 dark:text-muted-foreground">
                {receiptSettings.freeSection.trim()}
              </p>
            </>
          )}

          <div className="my-5 border-t border-dashed border-neutral-200 dark:border-border" />

          {/* QR & Brand Footer */}
          <div className="flex flex-col items-center text-center">
            {receiptSettings.showQrCode && (
              <>
                <a
                  href={receiptUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-center rounded-[20px] border border-neutral-100 bg-white p-3.5 shadow-[0_4px_16px_rgba(0,0,0,0.05)] transition-transform active:scale-95"
                >
                  <QRCodeSVG
                    value={receiptUrl}
                    size={112}
                    level="M"
                    bgColor="#FFFFFF"
                    fgColor="#0A0A0A"
                  />
                </a>
                <p className="mt-3 text-[11.5px] font-bold text-neutral-800 dark:text-foreground">
                  {t("Pindai untuk melihat struk online", "Scan to view online receipt")}
                </p>
                <a
                  href={receiptUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 max-w-[270px] break-all font-mono text-[10px] leading-relaxed text-neutral-400 hover:underline"
                >
                  {receiptUrl}
                </a>
              </>
            )}

            <div className="mt-3.5 flex items-center gap-1.5">
              <ReceiptBrandMark
                size="sm"
                logoUrl={storeLogoUrl}
                storeName={displayStore}
              />
              <span className="text-[12.5px] font-extrabold text-neutral-950 dark:text-foreground">
                {displayStore}
              </span>
            </div>
            {receiptSettings.website && (
              <p className="mt-1 inline-flex items-center gap-1 text-[11.5px] text-neutral-500">
                <GlobeIcon className="size-3.5" />
                <span>{receiptSettings.website}</span>
              </p>
            )}
          </div>

          <div className="my-5 border-t border-dashed border-neutral-200 dark:border-border" />

          <div className="space-y-1 text-center">
            {receiptSettings.showFooterMessage &&
              receiptSettings.footerMessage && (
                <p className="text-[12.5px] font-bold text-neutral-900 dark:text-foreground">
                  {receiptSettings.footerMessage}
                </p>
              )}
            {receiptSettings.showWatermark && (
              <p className="text-[11px] font-bold text-neutral-600 dark:text-muted-foreground">
                Powered by ZelloPOS
              </p>
            )}
          </div>
        </div>

        {/* Dropdown Pilih Device Printer */}
        {hardware && onSaveHardware && (
          <div className="flex items-center gap-2.5 rounded-[16px] border border-neutral-100 bg-white px-3.5 py-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card">
            <PrinterIcon className="size-4 shrink-0 text-[#6FA800]" />
            <Select
              value={hardware.printerNameOrPort}
              onValueChange={(val) => {
                if (val) {
                  onSaveHardware({
                    ...hardware,
                    printerEnabled: true,
                    printerConnection: "USB",
                    printerNameOrPort: val,
                  })
                  toast.success(t(`Printer aktif: ${val}`, `Active printer: ${val}`))
                }
              }}
            >
              <SelectTrigger className="flex-1 border-0 bg-transparent px-1 text-[13px] font-bold shadow-none focus-visible:ring-0 data-[size=default]:h-8 dark:bg-transparent">
                <SelectValue placeholder={t("Pilih device printer...", "Select printer device...")}>
                  {hardware.printerConnection === "LAN"
                    ? `LAN • ${hardware.printerIp}:${hardware.printerPort}`
                    : hardware.printerConnection === "Bluetooth"
                      ? `BT • ${hardware.printerBluetoothAddr}`
                      : hardware.printerNameOrPort || t("Pilih device printer...", "Select printer device...")}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {printerDeviceOptions.length === 0 ? (
                  <SelectItem value="__empty__" disabled>
                    {t("Belum ada printer terdeteksi", "No printers detected yet")}
                  </SelectItem>
                ) : (
                  printerDeviceOptions.map((name) => (
                    <SelectItem key={name} value={name}>
                      {name}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Bottom 3-Button Row */}
        <div className="grid grid-cols-[1fr_1.15fr_1.25fr] gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleShareReceipt}
            className="h-12 rounded-[14px] border-neutral-200 bg-white px-2 text-[13px] font-bold text-neutral-800 hover:bg-neutral-50 active:scale-[0.98] dark:border-border dark:bg-card dark:text-foreground"
          >
            <Share2Icon className="size-4 stroke-[2]" />
            <span>{t("Bagikan", "Share")}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleSaveReceiptImage}
            className="h-12 rounded-[14px] border-neutral-200 bg-white px-2 text-[13px] font-bold text-neutral-800 hover:bg-neutral-50 active:scale-[0.98] dark:border-border dark:bg-card dark:text-foreground"
          >
            <DownloadIcon className="size-4 stroke-[2]" />
            <span>{t("Simpan PNG", "Save PNG")}</span>
          </Button>
          <Button
            type="button"
            disabled={printingReceipt}
            onClick={handlePrintDigitalReceipt}
            className="h-12 rounded-[14px] bg-[#A3E60D] px-3 text-[13.5px] font-extrabold text-neutral-950 hover:bg-[#95D60A] active:scale-[0.98] disabled:opacity-60"
          >
            {printingReceipt ? (
              <Loader2Icon className="size-4 animate-spin" />
            ) : (
              <PrinterIcon className="size-4 stroke-[2.2]" />
            )}
            <span>{t("Cetak", "Print")}</span>
          </Button>
        </div>
      </div>
    )
  }

  if (selectedTx) {
    const totalQty = selectedTx.items.reduce((sum, item) => sum + item.qty, 0)
    const subtotal = selectedTx.items.reduce(
      (sum, item) => sum + item.qty * item.price,
      0
    )
    const statusLabel = getStatusLabel(selectedTx.status)
    const summaryText = [
      `${t("Detail Transaksi", "Transaction Details")} ${selectedTx.id}`,
      `${t("Toko", "Store")}: ${storeName}`,
      `${t("Waktu", "Time")}: ${selectedTx.dateLabel} • ${selectedTx.time}`,
      `${t("Metode", "Method")}: ${getMethodLabel(selectedTx.method)}`,
      `${t("Status", "Status")}: ${statusLabel}`,
      "---",
      ...selectedTx.items.map(
        (i) => `${i.qty}x ${i.name} = ${formatRupiah(i.qty * i.price)}`
      ),
      "---",
      `${t("Total", "Total")}: ${formatRupiah(selectedTx.amount)}`,
    ].join("\n")

    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pb-24 lg:px-6 lg:pb-8">
        {/* Sticky Header Detail Transaksi */}
        <PageAppBar
          title={t("Detail Transaksi", "Transaction Details")}
          centerTitle
          backIcon="arrow"
          onBack={() => setSelectedTx(null)}
          backAriaLabel={t("Kembali ke riwayat", "Back to history")}
        />

        {/* Hero Status Card */}
        <div className="flex flex-col items-center rounded-[24px] border border-neutral-100 bg-white px-6 py-7 text-center shadow-[0_3px_14px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
          <div
            className={cn(
              "flex size-16 items-center justify-center rounded-full",
              selectedTx.status === "BERHASIL"
                ? "bg-[#E6FAF2] text-[#059669] dark:bg-emerald-500/15 dark:text-emerald-400"
                : selectedTx.status === "REFUND"
                  ? "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400"
                  : "bg-red-50 text-red-500 dark:bg-red-500/15 dark:text-red-400"
            )}
          >
            {selectedTx.status === "BERHASIL" ? (
              <CheckIcon className="size-7 stroke-[2.5]" />
            ) : selectedTx.status === "REFUND" ? (
              <RotateCcwIcon className="size-7 stroke-[2.2]" />
            ) : (
              <BanIcon className="size-7 stroke-[2.2]" />
            )}
          </div>

          <span
            className={cn(
              "mt-3.5 rounded-full px-3.5 py-1 text-[12px] font-bold",
              selectedTx.status === "BERHASIL"
                ? "bg-[#E6FAF2] text-[#059669] dark:bg-emerald-500/15 dark:text-emerald-300"
                : selectedTx.status === "REFUND"
                  ? "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                  : "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300"
            )}
          >
            {statusLabel}
          </span>

          <p className="mt-4 text-[13px] font-medium text-neutral-500 dark:text-muted-foreground">
            {t("Total Bayar", "Total Paid")}
          </p>
          <p className="mt-1 text-[32px] font-extrabold leading-none tracking-tight text-neutral-950 tabular-nums dark:text-foreground">
            {formatRupiah(selectedTx.amount)}
          </p>

          <button
            type="button"
            onClick={() =>
              copyText(
                selectedTx.id,
                t(`ID ${selectedTx.id} disalin`, `ID ${selectedTx.id} copied`)
              )
            }
            title={t("Salin ID transaksi", "Copy transaction ID")}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#F3F4F6] px-3.5 py-1.5 font-mono text-[12.5px] font-bold tracking-wide text-neutral-700 transition-colors hover:bg-neutral-200/80 active:scale-95 dark:bg-muted dark:text-foreground"
          >
            <span>ID: {selectedTx.id}</span>
            <CopyIcon className="size-3.5 text-neutral-500 stroke-[2.1]" />
          </button>
        </div>

        {/* Informasi Transaksi */}
        <div className="space-y-3.5 rounded-[22px] border border-neutral-100 bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card">
          <div className="flex items-center gap-2">
            <ReceiptTextIcon className="size-4.5 text-[#8CD600] stroke-[2.1]" />
            <h2 className="text-[15px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
              {t("Informasi Transaksi", "Transaction Information")}
            </h2>
          </div>

          <div className="space-y-3 text-[13.5px]">
            <div className="flex items-center justify-between gap-3">
              <span className="text-neutral-500 dark:text-muted-foreground">
                {t("Toko", "Store")}
              </span>
              <span className="truncate font-bold text-neutral-950 dark:text-foreground">
                {storeName}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-neutral-500 dark:text-muted-foreground">
                {t("Waktu Transaksi", "Transaction Time")}
              </span>
              <span className="font-bold text-neutral-950 tabular-nums dark:text-foreground">
                {selectedTx.dateLabel} &bull; {selectedTx.time}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-neutral-500 dark:text-muted-foreground">
                {t("Metode Pembayaran", "Payment Method")}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#EEF9CE] px-2.5 py-0.5 text-[12px] font-bold text-[#3F6212] dark:bg-lime-500/20 dark:text-lime-300">
                <PaymentMethodIcon method={selectedTx.method} />
                <span>{getMethodLabel(selectedTx.method)}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Rincian Pesanan */}
        <div className="space-y-3 rounded-[22px] border border-neutral-100 bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card">
          <div className="flex items-center gap-2">
            <ShoppingBagIcon className="size-4.5 text-[#8CD600] stroke-[2.1]" />
            <h2 className="text-[15px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
              {t(`Rincian Pesanan (${totalQty} item)`, `Order Details (${totalQty} item)`)}
            </h2>
          </div>

          <div className="divide-y divide-neutral-100 dark:divide-border">
            {selectedTx.items.map((item, idx) => {
              const matchedProduct = products.find(
                (p) => p.name.trim().toLowerCase() === item.name.trim().toLowerCase()
              )
              return (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-[#F5F7F9] dark:bg-muted">
                      {matchedProduct?.image ? (
                        <CachedImage
                          src={matchedProduct.image}
                          alt={item.name}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <BoxIcon className="size-5 text-neutral-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-bold text-neutral-950 dark:text-foreground">
                        {item.name}
                      </p>
                      <p className="mt-0.5 text-[12px] font-medium text-neutral-500 tabular-nums dark:text-muted-foreground">
                        {item.qty} x {formatRupiah(item.price)}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-[14px] font-extrabold text-neutral-950 tabular-nums dark:text-foreground">
                    {formatRupiah(item.qty * item.price)}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Rincian Pembayaran */}
        <div className="space-y-3 rounded-[22px] border border-neutral-100 bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card">
          <div className="flex items-center gap-2">
            <WalletIcon className="size-4.5 text-[#8CD600] stroke-[2.1]" />
            <h2 className="text-[15px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
              {t("Rincian Pembayaran", "Payment Details")}
            </h2>
          </div>

          <div className="space-y-2.5 text-[13.5px]">
            <div className="flex items-center justify-between">
              <span className="text-neutral-500 dark:text-muted-foreground">
                {t("Subtotal Produk", "Product Subtotal")}
              </span>
              <span className="font-bold text-neutral-950 tabular-nums dark:text-foreground">
                {formatRupiah(subtotal)}
              </span>
            </div>
            <Separator />
            <div className="flex items-center justify-between text-[15.5px] font-extrabold">
              <span>{t("Total Belanja", "Total")}</span>
              <span className="tabular-nums">
                {formatRupiah(selectedTx.amount)}
              </span>
            </div>
          </div>

          {/* Kartu Bukti Transfer (tampil untuk Transfer, QRIS, atau jika ada bukti terlampir) */}
          {(selectedTx.method === "Transfer" ||
            selectedTx.method === "QRIS" ||
            Boolean(selectedTx.transferProofUrl)) && (
            <div className="rounded-[20px] border border-neutral-100 bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.03)] dark:border-border dark:bg-card">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-[14px] font-extrabold text-neutral-950 dark:text-foreground">
                    {t("Bukti Transfer", "Transfer Proof")}
                  </h3>
                  <p className="text-[11.5px] text-neutral-500 dark:text-muted-foreground">
                    {selectedTx.transferProofUrl
                      ? t("Foto bukti pembayaran tersimpan", "Payment proof photo saved")
                      : t("Belum ada foto bukti transfer", "No transfer proof photo yet")}
                  </p>
                </div>
                {savingProof && (
                  <Loader2Icon className="size-4 animate-spin text-[#78B700]" />
                )}
              </div>

              <input
                ref={proofFileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleProofFileChange(e)}
                className="hidden"
              />

              {selectedTx.transferProofUrl ? (
                <div className="space-y-3">
                  <div className="overflow-hidden rounded-[16px] border border-neutral-200 bg-neutral-50 dark:border-border dark:bg-muted/30">
                    <CachedImage
                      src={selectedTx.transferProofUrl}
                      alt={t(`Bukti transfer ${selectedTx.id}`, `Transfer proof ${selectedTx.id}`)}
                      className="max-h-80 w-full object-contain"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={savingProof}
                      onClick={() => setProofCameraOpen(true)}
                      className="flex h-10 flex-1 items-center justify-center gap-2 rounded-[12px] border border-neutral-200 bg-white text-[13px] font-bold text-neutral-800 transition-colors hover:bg-neutral-50 active:scale-[0.98] disabled:opacity-50 dark:border-border dark:bg-card dark:text-foreground"
                    >
                      <CameraIcon className="size-4 stroke-[2]" />
                      <span>{t("Foto Ulang", "Retake")}</span>
                    </button>
                    <button
                      type="button"
                      disabled={savingProof}
                      onClick={() => proofFileInputRef.current?.click()}
                      className="flex h-10 flex-1 items-center justify-center gap-2 rounded-[12px] border border-neutral-200 bg-white text-[13px] font-bold text-neutral-800 transition-colors hover:bg-neutral-50 active:scale-[0.98] disabled:opacity-50 dark:border-border dark:bg-card dark:text-foreground"
                    >
                      <ImageIcon className="size-4 stroke-[2]" />
                      <span>{t("Galeri", "Gallery")}</span>
                    </button>
                    <button
                      type="button"
                      disabled={savingProof}
                      onClick={() => void handleSaveTransferProof(null)}
                      aria-label={t("Hapus bukti transfer", "Delete transfer proof")}
                      className="flex size-10 shrink-0 items-center justify-center rounded-[12px] border border-red-200 bg-white text-red-500 transition-colors hover:bg-red-50 active:scale-95 disabled:opacity-50 dark:border-red-500/30 dark:bg-card dark:hover:bg-red-500/10"
                    >
                      <Trash2Icon className="size-4 stroke-[2]" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={savingProof}
                    onClick={() => setProofCameraOpen(true)}
                    className="flex h-12 items-center justify-center gap-2 rounded-[14px] border border-dashed border-[#A3E60D] bg-[#F6FDEA] text-[13.5px] font-bold text-neutral-900 transition-colors hover:bg-[#EEF9CE] active:scale-[0.98] disabled:opacity-50 dark:border-lime-500/50 dark:bg-lime-500/10 dark:text-foreground"
                  >
                    <CameraIcon className="size-4.5 stroke-[2] text-[#6FA800] dark:text-lime-400" />
                    <span>{t("Ambil Foto", "Take Photo")}</span>
                  </button>
                  <button
                    type="button"
                    disabled={savingProof}
                    onClick={() => proofFileInputRef.current?.click()}
                    className="flex h-12 items-center justify-center gap-2 rounded-[14px] border border-dashed border-neutral-300 bg-white text-[13.5px] font-bold text-neutral-800 transition-colors hover:bg-neutral-50 active:scale-[0.98] disabled:opacity-50 dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-accent"
                  >
                    <ImageIcon className="size-4.5 stroke-[2] text-neutral-500 dark:text-muted-foreground" />
                    <span>{t("Pilih Galeri", "Choose Gallery")}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <CameraCaptureSheet
          open={proofCameraOpen}
          onOpenChange={setProofCameraOpen}
          title={t("Foto Bukti Transfer", "Transfer Proof Photo")}
          onCapture={(dataUrl) => {
            void handleSaveTransferProof(dataUrl)
          }}
        />

        {/* Sticky Bottom Action Bar */}
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-neutral-100 bg-white px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] md:bg-white/95 md:backdrop-blur-md lg:static lg:border-t-0 lg:bg-transparent lg:p-0 dark:border-border dark:bg-card md:dark:bg-card/95">
            <div className="mx-auto grid max-w-2xl grid-cols-[1fr_1fr_1.5fr] gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                copyText(
                  summaryText,
                  t("Detail transaksi disalin", "Transaction details copied")
                )
              }
              className="h-12 rounded-[14px] font-bold"
            >
              <CopyIcon className="size-4 stroke-[2]" />
              {t("Salin", "Copy")}
            </Button>
            {selectedTx.status !== "VOID" ? (
              <Button
                type="button"
                variant="outline"
                disabled={voidingTx}
                onClick={() => void handleVoidTransaction(selectedTx)}
                className="h-12 rounded-[14px] border-red-200 font-bold text-red-600 hover:bg-red-50 hover:text-red-700 dark:border-red-500/30 dark:text-red-400"
              >
                <BanIcon className="size-4 stroke-[2]" />
                {voidingTx ? "..." : t("Void", "Void")}
              </Button>
            ) : (
              <div />
            )}
            <Button
              type="button"
              onClick={() => setReceiptOpen(true)}
              className="h-12 rounded-[14px] bg-[#A3E60D] text-[14.5px] font-bold text-neutral-950 hover:bg-[#95D60A]"
            >
              <ReceiptTextIcon className="size-4.5 stroke-[2]" />
              {t("Lihat Struk", "View Receipt")}
            </Button>
          </div>
        </div>

      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4 px-4 lg:px-6">
      {/* Top Segmented Tab Switcher */}
      <div
        role="tablist"
        aria-label={t("Tab riwayat dan analitik", "History and analytics tabs")}
        className="grid grid-cols-2 gap-1 rounded-[18px] bg-[#F2F3F4] p-1 dark:bg-muted"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "list"}
          onClick={() => setActiveTab("list")}
          className={cn(
            "flex h-11 items-center justify-center gap-2 rounded-[14px] text-[13.5px] transition-all active:scale-[0.98]",
            activeTab === "list"
              ? "bg-white font-bold text-neutral-950 shadow-[0_2px_10px_rgba(0,0,0,0.06)] dark:bg-card dark:text-foreground"
              : "font-semibold text-neutral-500 hover:text-neutral-900 dark:text-muted-foreground"
          )}
        >
          <ReceiptTextIcon
            className={cn(
              "size-4",
              activeTab === "list" ? "text-[#8CD600]" : "text-neutral-400"
            )}
          />
          <span>{t("Daftar Transaksi", "Transactions")}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "analytics"}
          onClick={() => setActiveTab("analytics")}
          className={cn(
            "flex h-11 items-center justify-center gap-2 rounded-[14px] text-[13.5px] transition-all active:scale-[0.98]",
            activeTab === "analytics"
              ? "bg-white font-bold text-neutral-950 shadow-[0_2px_10px_rgba(0,0,0,0.06)] dark:bg-card dark:text-foreground"
              : "font-semibold text-neutral-500 hover:text-neutral-900 dark:text-muted-foreground"
          )}
        >
          <ChartNoAxesCombinedIcon
            className={cn(
              "size-4",
              activeTab === "analytics" ? "text-[#8CD600]" : "text-neutral-400"
            )}
          />
          <span>{t("Tren & Terlaris", "Trends & Top")}</span>
        </button>
      </div>

      {activeTab === "list" ? (
        <>
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-2 gap-2.5 lg:max-w-[520px]">
            <div className="rounded-[16px] border border-neutral-100 bg-white px-3.5 py-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10.5px] font-bold tracking-[0.1em] text-neutral-500 uppercase dark:text-muted-foreground">
                  {t("Omzet", "Revenue")}
                </p>
                <div className="h-1 w-5 rounded-full bg-[#9DE100]" />
              </div>
              <p className="mt-1 text-[18px] font-extrabold leading-tight tracking-tight text-neutral-950 tabular-nums dark:text-foreground">
                {formatRupiah(totalOmzet)}
              </p>
            </div>

            <div className="rounded-[16px] border border-neutral-100 bg-white px-3.5 py-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10.5px] font-bold tracking-[0.1em] text-neutral-500 uppercase dark:text-muted-foreground">
                  {t("Transaksi", "Transactions")}
                </p>
                <div className="h-1 w-5 rounded-full bg-[#3B82F6]" />
              </div>
              <p className="mt-1 text-[18px] font-extrabold leading-tight tracking-tight text-neutral-950 tabular-nums dark:text-foreground">
                {successfulTxCount}
              </p>
            </div>
          </div>

          {/* Search + Method Filter + Sort */}
          <div className="flex flex-col gap-2">
            <div className="relative w-full">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-neutral-400" />
              <Input
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  setCurrentPage(1)
                }}
                placeholder={t("Cari transaksi...", "Search transactions...")}
                className="h-11 rounded-[14px] border-neutral-200/80 bg-white pr-9 pl-10 text-sm dark:border-border dark:bg-card"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("")
                    setCurrentPage(1)
                  }}
                  aria-label={t("Hapus pencarian", "Clear search")}
                  className="absolute top-1/2 right-2.5 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 active:scale-95 dark:hover:bg-muted dark:hover:text-foreground"
                >
                  <XIcon className="size-3.5 stroke-[2.2]" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Select
                value={methodFilter}
                onValueChange={(val) => {
                  if (val) {
                    setMethodFilter(val)
                    setCurrentPage(1)
                  }
                }}
              >
                <SelectTrigger className="h-11 min-w-0 flex-1 rounded-[14px] border-neutral-200/80 bg-white text-[13px] font-semibold data-[size=default]:h-11 dark:border-border dark:bg-card">
                  <SelectValue>
                    <span className="flex items-center gap-1.5">
                      {methodFilter !== "Semua" && (
                        <PaymentMethodIcon method={methodFilter} />
                      )}
                      <span>{getMethodLabel(methodFilter)}</span>
                    </span>
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Semua">
                    <span className="flex items-center gap-2">{t("Semua", "All")}</span>
                  </SelectItem>
                  <SelectItem value="QRIS">
                    <span className="flex items-center gap-2">
                      <PaymentMethodIcon method="QRIS" />
                      QRIS
                    </span>
                  </SelectItem>
                  <SelectItem value="Tunai">
                    <span className="flex items-center gap-2">
                      <PaymentMethodIcon method="Tunai" />
                      {t("Tunai", "Cash")}
                    </span>
                  </SelectItem>
                  <SelectItem value="Transfer">
                    <span className="flex items-center gap-2">
                      <PaymentMethodIcon method="Transfer" />
                      Transfer
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={statusFilter}
                onValueChange={(val) => {
                  if (val) {
                    setStatusFilter(
                      val as "SEMUA" | "BERHASIL" | "PENDING" | "VOID"
                    )
                    setCurrentPage(1)
                  }
                }}
              >
                <SelectTrigger className="h-11 w-[132px] shrink-0 rounded-[14px] border-neutral-200/80 bg-white text-[13px] font-semibold data-[size=default]:h-11 dark:border-border dark:bg-card">
                  <SelectValue>
                    <span>
                      {statusFilter === "SEMUA"
                        ? t("Semua Status", "All Statuses")
                        : getStatusLabel(statusFilter)}
                    </span>
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="SEMUA">{t("Semua Status", "All Statuses")}</SelectItem>
                  <SelectItem value="BERHASIL">{t("Berhasil", "Success")}</SelectItem>
                  <SelectItem value="PENDING">{t("Pending", "Pending")}</SelectItem>
                  <SelectItem value="VOID">{t("Void", "Void")}</SelectItem>
                </SelectContent>
              </Select>

              <button
                type="button"
                onClick={() => setSortDesc((prev) => !prev)}
                aria-label={t("Urutkan transaksi", "Sort transactions")}
                className="flex size-11 shrink-0 items-center justify-center rounded-[14px] border border-neutral-200/80 bg-white text-[#8CD600] transition-colors hover:bg-[#F5FDE6] active:scale-95 dark:border-border dark:bg-card"
              >
                {sortDesc ? (
                  <ArrowDownWideNarrowIcon className="size-4.5 stroke-[2.2]" />
                ) : (
                  <ArrowUpNarrowWideIcon className="size-4.5 stroke-[2.2]" />
                )}
              </button>
            </div>
          </div>

          {/* Date Quick Filter Chips */}
          <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0">
            {[
              { id: "semua", label: t("Semua", "All") },
              { id: "hari_ini", label: t("Hari Ini", "Today") },
              { id: "kemarin", label: t("Kemarin", "Yesterday") },
            ].map((chip) => {
              const isActive = dateFilter === chip.id
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => {
                    setDateFilter(chip.id as DateFilter)
                    setCurrentPage(1)
                  }}
                  className={cn(
                    "h-10 shrink-0 rounded-[12px] px-4 text-[13px] font-semibold whitespace-nowrap transition-all active:scale-95",
                    isActive
                      ? "bg-neutral-950 text-white dark:bg-foreground dark:text-background"
                      : "border border-neutral-200/80 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-muted-foreground"
                  )}
                >
                  {chip.label}
                </button>
              )
            })}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  const input = dateInputRef.current
                  if (!input) return
                  if (typeof input.showPicker === "function") {
                    try {
                      input.showPicker()
                      return
                    } catch {
                      // Fallback jika browser/webview menolak showPicker
                    }
                  }
                  input.focus()
                  input.click()
                }}
                className={cn(
                  "flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-[12px] border px-3.5 text-[13px] font-semibold whitespace-nowrap transition-colors active:scale-95",
                  dateFilter === "custom"
                    ? "border-neutral-950 bg-neutral-950 text-white dark:border-foreground dark:bg-foreground dark:text-background"
                    : "border-neutral-200/80 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-muted-foreground"
                )}
              >
                <CalendarIcon className="size-3.5" />
                <span>{customDate ? customDate : t("Pilih Tanggal", "Pick Date")}</span>
              </button>
              <input
                ref={dateInputRef}
                type="date"
                aria-label={t("Pilih tanggal transaksi", "Select transaction date")}
                value={customDate}
                onChange={(e) => {
                  setCustomDate(e.target.value)
                  setDateFilter(e.target.value ? "custom" : "semua")
                  setCurrentPage(1)
                }}
                className="pointer-events-none absolute top-full left-0 h-0 w-0 opacity-0"
                tabIndex={-1}
              />
            </div>
          </div>

          {hiddenOlderTxCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[#A3E60D]/40 bg-[#131C26] px-3.5 py-2.5 text-white">
              <div className="flex items-center gap-2 text-[12px] text-neutral-200">
                <ProBadge />
                <span>
                  {t(
                    `${hiddenOlderTxCount} transaksi lebih dari ${DEFAULT_FREE_LIMITS.historyDays} hari disembunyikan. Upgrade ke Pro untuk melihat semua riwayat.`,
                    `${hiddenOlderTxCount} transactions older than ${DEFAULT_FREE_LIMITS.historyDays} days are hidden. Upgrade to Pro to view all history.`
                  )}
                </span>
              </div>
              {onOpenSubscription && (
                <button
                  type="button"
                  onClick={onOpenSubscription}
                  className="rounded-lg bg-[#A3E60D] px-2.5 py-1 text-[11px] font-extrabold text-neutral-950 transition-colors hover:bg-[#95D60A]"
                >
                  {t("Upgrade", "Upgrade")}
                </button>
              )}
            </div>
          )}

          {/* Count + Page Size Row */}
          <div className="flex items-center justify-between pt-1 text-[12.5px] font-medium text-neutral-500 dark:text-muted-foreground">
            <span className="tabular-nums">
              {filteredTransactions.length === 0
                ? t("0 transaksi", "0 transactions")
                : t(
                    `Menampilkan ${(safePage - 1) * pageSize + 1}–${Math.min(
                      safePage * pageSize,
                      filteredTransactions.length
                    )} dari ${filteredTransactions.length} transaksi`,
                    `Showing ${(safePage - 1) * pageSize + 1}–${Math.min(
                      safePage * pageSize,
                      filteredTransactions.length
                    )} of ${filteredTransactions.length} transactions`
                  )}
            </span>
            <Select
              value={String(pageSize)}
              onValueChange={(val) => {
                if (val) {
                  setPageSize(Number(val))
                  setCurrentPage(1)
                }
              }}
            >
              <SelectTrigger className="h-8 w-[88px] rounded-full border-neutral-200/80 bg-white px-2.5 text-[12px] font-semibold dark:border-border dark:bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="10">{t("10 / hal", "10 / page")}</SelectItem>
                <SelectItem value="20">{t("20 / hal", "20 / page")}</SelectItem>
                <SelectItem value="50">{t("50 / hal", "50 / page")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Grouped Transactions List */}
          {groupedByDate.length === 0 ? (
            <div className="rounded-[20px] border border-dashed py-12 text-center text-sm text-muted-foreground">
              {t("Tidak ada transaksi yang cocok.", "No matching transactions.")}
            </div>
          ) : (
            <div className="space-y-4 pb-2">
              {groupedByDate.map((group) => (
                <div key={group.dateLabel} className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-[11px] font-bold tracking-[0.14em] text-neutral-500 uppercase dark:text-muted-foreground">
                      {group.dateLabel}
                    </span>
                    <span className="rounded-full border border-neutral-200/80 bg-white px-2.5 py-0.5 text-[11px] font-medium text-neutral-600 dark:border-border dark:bg-card dark:text-muted-foreground">
                      {group.items.length} {t("transaksi", "transactions")}
                    </span>
                  </div>

                  <div className="flex flex-col divide-y divide-neutral-100 rounded-[20px] border border-neutral-100 bg-white shadow-[0_2px_10px_rgba(0,0,0,0.02)] lg:grid lg:grid-cols-2 lg:gap-2.5 lg:divide-y-0 lg:rounded-none lg:border-0 lg:bg-transparent lg:shadow-none dark:divide-border dark:border-border dark:bg-card dark:lg:bg-transparent">
                    {group.items.map((tx) => (
                      <button
                        key={tx.id}
                        type="button"
                        onClick={() => setSelectedTx(tx)}
                        className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left transition-all duration-150 first:rounded-t-[20px] last:rounded-b-[20px] hover:bg-neutral-50/70 active:bg-neutral-100/70 lg:rounded-[16px] lg:border lg:border-neutral-100 lg:bg-white lg:px-4 lg:py-3 lg:shadow-[0_2px_10px_rgba(0,0,0,0.02)] lg:first:rounded-[16px] lg:last:rounded-[16px] lg:hover:-translate-y-0.5 lg:hover:border-[#B5E354]/80 lg:hover:bg-white lg:hover:shadow-[0_6px_20px_rgba(163,230,13,0.12)] dark:hover:bg-accent/50 dark:lg:border-border dark:lg:bg-card dark:lg:hover:border-lime-500/40 dark:lg:hover:bg-card dark:lg:hover:shadow-[0_6px_20px_rgba(0,0,0,0.28)]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[15px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                            {tx.id}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1.5 text-[12.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                            <span>{tx.time}</span>
                            <span>&bull;</span>
                            <span className="inline-flex items-center gap-1">
                              <PaymentMethodIcon method={tx.method} />
                              <span>{getMethodLabel(tx.method)}</span>
                            </span>
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-[15px] font-extrabold tracking-tight text-neutral-950 tabular-nums dark:text-foreground">
                            {formatRupiah(tx.amount)}
                          </p>
                          <p
                            className={cn(
                              "mt-0.5 text-[10.5px] font-extrabold tracking-[0.08em] uppercase",
                              tx.status === "BERHASIL"
                                ? "text-[#92D800]"
                                : tx.status === "PENDING"
                                  ? "text-sky-500"
                                  : tx.status === "REFUND"
                                    ? "text-amber-500"
                                    : "text-red-500"
                            )}
                          >
                            {getStatusLabel(tx.status)}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              {/* Standard Bottom Pagination */}
              {totalPages > 1 && (
                <div className="flex flex-col items-center justify-between gap-3 pt-3 sm:flex-row">
                  <p className="text-[12.5px] font-medium text-neutral-500 tabular-nums dark:text-muted-foreground">
                    {t("Halaman", "Page")}{" "}
                    <span className="font-bold text-neutral-900 dark:text-foreground">
                      {safePage}
                    </span>{" "}
                    {t("dari", "of")}{" "}
                    <span className="font-bold text-neutral-900 dark:text-foreground">
                      {totalPages}
                    </span>
                  </p>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() =>
                        setCurrentPage((p) => Math.max(1, p - 1))
                      }
                      aria-label={t("Halaman sebelumnya", "Previous page")}
                      className="inline-flex h-9 items-center gap-1 rounded-full border border-neutral-200/80 bg-white px-3 text-[12.5px] font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 dark:border-border dark:bg-card dark:text-foreground"
                    >
                      <ChevronLeftIcon className="size-4" />
                      <span className="hidden sm:inline">{t("Sebelumnya", "Previous")}</span>
                    </button>

                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                      .filter(
                        (page) =>
                          page === 1 ||
                          page === totalPages ||
                          Math.abs(page - safePage) <= 1
                      )
                      .reduce<(number | "ellipsis")[]>((acc, page, idx, arr) => {
                        if (idx > 0 && page - arr[idx - 1] > 1) {
                          acc.push("ellipsis")
                        }
                        acc.push(page)
                        return acc
                      }, [])
                      .map((item, idx) =>
                        item === "ellipsis" ? (
                          <span
                            key={`el-${idx}`}
                            className="px-1 text-xs text-neutral-400"
                          >
                            …
                          </span>
                        ) : (
                          <button
                            key={item}
                            type="button"
                            aria-current={item === safePage ? "page" : undefined}
                            onClick={() => setCurrentPage(item)}
                            className={cn(
                              "flex size-9 items-center justify-center rounded-full text-[13px] tabular-nums transition-all active:scale-95",
                              item === safePage
                                ? "bg-[#9AE600] font-bold text-neutral-950 shadow-xs"
                                : "border border-neutral-200/80 bg-white font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-foreground"
                            )}
                          >
                            {item}
                          </button>
                        )
                      )}

                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() =>
                        setCurrentPage((p) => Math.min(totalPages, p + 1))
                      }
                      aria-label={t("Halaman berikutnya", "Next page")}
                      className="inline-flex h-9 items-center gap-1 rounded-full border border-neutral-200/80 bg-white px-3 text-[12.5px] font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 dark:border-border dark:bg-card dark:text-foreground"
                    >
                      <span className="hidden sm:inline">{t("Berikutnya", "Next")}</span>
                      <ChevronRightIcon className="size-4" />
                    </button>
                  </div>
                </div>
              )}

              {hasMoreOlder && dbTransactions.length >= 200 && (() => {
                const localCount = loadingOlder && bulkProgress
                  ? bulkProgress.localTotal
                  : dbTransactions.length
                const totalRemote = remoteTxTotal
                const pct =
                  totalRemote && totalRemote > 0
                    ? Math.min(100, Math.round((localCount / totalRemote) * 100))
                    : null
                return (
                  <div className="mt-2 space-y-3 rounded-[18px] border border-neutral-100 bg-white p-4 shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[13px] font-bold text-neutral-950 dark:text-foreground">
                          {t("Arsip Transaksi Lama (Hemat Egress)", "Older Transaction Archive (Low Egress)")}
                        </p>
                        <p className="text-[12px] text-neutral-500 tabular-nums dark:text-muted-foreground">
                          {totalRemote !== null
                            ? t(
                                `Tersimpan ${localCount.toLocaleString(locale)} / ${totalRemote.toLocaleString(locale)} transaksi lokal${pct !== null ? ` (${pct}%)` : ""}`,
                                `Saved ${localCount.toLocaleString(locale)} / ${totalRemote.toLocaleString(locale)} local transactions${pct !== null ? ` (${pct}%)` : ""}`
                              )
                            : t(
                                `Tersimpan ${localCount.toLocaleString(locale)} transaksi lokal • Lanjut otomatis dari checkpoint`,
                                `Saved ${localCount.toLocaleString(locale)} local transactions • Resumes automatically from checkpoint`
                              )}
                        </p>
                      </div>
                      {loadingOlder && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handlePauseBulkLoad}
                          className="h-8 rounded-full px-3.5 text-[12px] font-bold text-red-600 hover:bg-red-50 dark:text-red-400"
                        >
                          {t("Jeda", "Pause")}
                        </Button>
                      )}
                    </div>

                    {loadingOlder && (
                      <div className="space-y-1.5">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-muted">
                          <div
                            className="h-full rounded-full bg-[#A3E60D] transition-all duration-300"
                            style={{ width: `${pct ?? 15}%` }}
                          />
                        </div>
                        <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-neutral-500 tabular-nums">
                          <Loader2Icon className="size-3 animate-spin" />
                          <span>
                            {t(
                              `Menarik batch ${bulkProgress?.batchesDone ?? 0} (+${(bulkProgress?.pulledTotal ?? 0).toLocaleString(locale)} baru)`,
                              `Pulling batch ${bulkProgress?.batchesDone ?? 0} (+${(bulkProgress?.pulledTotal ?? 0).toLocaleString(locale)} new)`
                            )}
                          </span>
                        </p>
                      </div>
                    )}

                    {!loadingOlder && (
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void handleBulkLoad("500")}
                          className="h-9 rounded-full px-4 text-[12.5px] font-bold"
                        >
                          {t("+500 Lagi", "+500 More")}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void handleBulkLoad("3m")}
                          className="h-9 rounded-full px-4 text-[12.5px] font-bold"
                        >
                          {t("3 Bulan Terakhir", "Last 3 Months")}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => void handleBulkLoad("all")}
                          className="h-9 rounded-full bg-[#A3E60D] px-4 text-[12.5px] font-bold text-neutral-950 hover:bg-[#95D60A]"
                        >
                          <DownloadIcon className="size-3.5" />
                          {t("Muat Semua (Bulk)", "Load All (Bulk)")}
                        </Button>
                      </div>
                    )}
                  </div>
                )
              })()}
            </div>
          )}
        </>
      ) : (
        <>
          {/* Period Filter */}
          <div
            role="tablist"
            aria-label={t("Filter periode analitik", "Analytics period filter")}
            className="grid grid-cols-4 gap-1 rounded-[18px] bg-[#F2F3F4] p-1 dark:bg-muted"
          >
            {[
              { id: "hari_ini", label: t("Hari Ini", "Today") },
              { id: "minggu_ini", label: t("Minggu Ini", "This Week") },
              { id: "bulan_ini", label: t("Bulan Ini", "This Month") },
              { id: "semua", label: t("Semua", "All") },
            ].map((option) => {
              const isActive = analyticsPeriod === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() =>
                    setAnalyticsPeriod(option.id as AnalyticsPeriod)
                  }
                  className={cn(
                    "h-10 rounded-[13px] px-1 text-[13px] transition-all active:scale-[0.98]",
                    isActive
                      ? "bg-white font-bold text-neutral-950 shadow-[0_2px_10px_rgba(0,0,0,0.06)] dark:bg-card dark:text-foreground"
                      : "font-medium text-neutral-500 hover:text-neutral-900 dark:text-muted-foreground"
                  )}
                >
                  {option.label}
                </button>
              )
            })}
          </div>

          {/* Tren Penjualan Card */}
          <div className="rounded-[24px] border border-neutral-100 bg-white p-5 shadow-[0_3px_14px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-[17px] font-extrabold leading-tight tracking-tight text-neutral-950 dark:text-foreground">
                    {t("Tren Penjualan", "Sales Trend")}
                  </h3>
                  <span
                    className={cn(
                      "inline-flex h-5 items-center gap-1 rounded-full px-2 text-[10px] font-bold",
                      rpcAnalytics
                        ? "bg-[#F2FBE0] text-[#3F6212] dark:bg-lime-500/20 dark:text-lime-300"
                        : "bg-neutral-100 text-neutral-500 dark:bg-muted dark:text-muted-foreground"
                    )}
                  >
                    {rpcAnalyticsLoading ? (
                      <Loader2Icon className="size-2.5 animate-spin" />
                    ) : null}
                    {analytics.sourceLabel}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] font-bold tracking-[0.14em] text-neutral-400 uppercase dark:text-muted-foreground">
                  {analytics.subtitle}
                </p>
                {rpcAnalytics && pendingTxSyncCount > 0 && (
                  <p className="mt-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                    {t(
                      `${pendingTxSyncCount} transaksi lokal belum tersinkron ke cloud`,
                      `${pendingTxSyncCount} local transactions not yet synced to cloud`
                    )}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  disabled={rpcAnalyticsLoading}
                  onClick={() => void loadAnalyticsRpc(true)}
                  aria-label={t("Segarkan analitik server", "Refresh server analytics")}
                  className="flex size-8 items-center justify-center rounded-full border border-neutral-200/80 text-neutral-500 transition-colors hover:bg-neutral-50 active:scale-95 disabled:opacity-50 dark:border-border dark:hover:bg-muted"
                >
                  <RefreshCwIcon
                    className={cn(
                      "size-3.5",
                      rpcAnalyticsLoading && "animate-spin"
                    )}
                  />
                </button>
                <TrendingUpIcon className="size-5 shrink-0 text-[#93D900] stroke-[2.2]" />
              </div>
            </div>

            <div className="mt-5 h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={analytics.points}
                  margin={{ top: 14, right: 12, left: 12, bottom: 4 }}
                >
                  <defs>
                    <linearGradient
                      id="historyTrendGrad"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#93D900"
                        stopOpacity={0.22}
                      />
                      <stop
                        offset="100%"
                        stopColor="#93D900"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#737373", fontSize: 11 }}
                    dy={6}
                  />
                  <Tooltip
                    cursor={{
                      stroke: "#93D900",
                      strokeWidth: 1,
                      strokeDasharray: "3 3",
                    }}
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null
                      const val = Number(payload[0].value ?? 0)
                      return (
                        <div className="rounded-xl border border-neutral-100 bg-white px-3 py-2 text-xs shadow-md dark:border-border dark:bg-popover">
                          <div className="font-medium text-neutral-500">
                            {label}
                          </div>
                          <div className="mt-0.5 text-sm font-bold text-neutral-950 tabular-nums dark:text-foreground">
                            {formatRupiah(val)}
                          </div>
                        </div>
                      )
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#93D900"
                    strokeWidth={3.2}
                    fill="url(#historyTrendGrad)"
                    dot={{
                      r: 4.5,
                      fill: "#ffffff",
                      stroke: "#93D900",
                      strokeWidth: 2.5,
                    }}
                    activeDot={{
                      r: 6,
                      fill: "#93D900",
                      stroke: "#ffffff",
                      strokeWidth: 2,
                    }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Produk Terlaris Card */}
          <div className="rounded-[24px] border border-neutral-100 bg-white p-5 shadow-[0_3px_14px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[17px] font-extrabold leading-tight tracking-tight text-neutral-950 dark:text-foreground">
                  {t("Produk Terlaris", "Top Products")}
                </h3>
                <p className="mt-0.5 text-[12.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                  {t("Volume penjualan tertinggi", "Highest sales volume")}
                </p>
              </div>
              <CrownIcon className="mt-0.5 size-5 shrink-0 text-[#93D900] stroke-[2]" />
            </div>

            <div className="divide-y divide-neutral-100 dark:divide-border">
              {topProducts.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <span
                    className={cn(
                      "w-6 shrink-0 text-[13px] font-extrabold tabular-nums",
                      idx === 0 ? "text-[#93D900]" : "text-neutral-400"
                    )}
                  >
                    {item.rank}
                  </span>
                  <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-neutral-100 dark:bg-muted">
                    {item.image ? (
                      <CachedImage
                        src={item.image}
                        alt={item.name}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <BoxIcon className="size-5 text-neutral-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-bold text-neutral-950 dark:text-foreground">
                      {item.name}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-neutral-400">
                      {item.sku}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[16px] font-extrabold leading-none text-neutral-950 tabular-nums dark:text-foreground">
                      {item.sold}
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-neutral-500">
                      {t("terjual", "sold")}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
