import * as React from "react"
import { QRCodeSVG } from "qrcode.react"
import { toast } from "sonner"
import { Toaster } from "@/components/ui/sonner"
import { useI18n } from "@/hooks/use-app-lang"
import { formatRupiah } from "@/lib/pos-catalog"
import { getSupabaseClient } from "@/lib/supabase-client"
import {
  CheckCircle2Icon,
  ClockIcon,
  CopyIcon,
  PrinterIcon,
  ReceiptTextIcon,
  StoreIcon,
  XCircleIcon,
} from "lucide-react"

interface PublicReceiptPayload {
  transaction: {
    id: string
    local_id: string | null
    total_amount: number
    discount_total: number
    tax_amount: number
    tax_rate: number
    tax_mode: "exclusive" | "inclusive"
    payment_method: string
    cash_paid: number
    change_amount: number
    status: string
    created_at: string | null
  }
  store: {
    name?: string | null
    address?: string | null
    phone?: string | null
    logo_url?: string | null
    receipt?: {
      show_logo?: boolean
      store_name?: string
      show_address?: boolean
      store_address?: string
      show_phone?: boolean
      store_phone?: string
      show_header_message?: boolean
      header_message?: string
      show_footer_message?: boolean
      footer_message?: string
      website?: string
      free_section?: string
      show_qr_code?: boolean
      show_cashier?: boolean
      show_payment_method?: boolean
      show_watermark?: boolean
      receipt_prefix?: string
    } | null
  }
  cashier_name: string
  items: Array<{
    id: string
    product_name: string
    product_sku: string | null
    unit_price: number
    quantity: number
    subtotal: number
    selected_variants: { name?: string } | null
    discount_applied: { type?: string; value?: number } | null
  }>
}

function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  )
}

export function PosPublicReceiptView({
  transactionId,
}: {
  transactionId: string
}) {
  const { t } = useI18n()
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [data, setData] = React.useState<PublicReceiptPayload | null>(null)
  const [logoError, setLogoError] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false

    async function load() {
      const cleanId = transactionId.trim()
      if (!cleanId || cleanId.toLowerCase() === "preview") {
        setError(
          t(
            "Ini adalah tautan pratinjau contoh struk digital.",
            "This is a sample digital receipt preview link."
          )
        )
        setLoading(false)
        return
      }
      if (!isValidUuid(cleanId)) {
        setError(t("ID transaksi tidak valid.", "Invalid transaction ID."))
        setLoading(false)
        return
      }

      const supabase = getSupabaseClient()
      if (!supabase) {
        setError(
          t(
            "Koneksi server struk belum dikonfigurasi.",
            "Receipt server connection is not configured."
          )
        )
        setLoading(false)
        return
      }

      try {
        const { data: res, error: rpcErr } = await supabase.rpc(
          "get_public_receipt",
          { p_transaction_id: cleanId }
        )
        if (cancelled) return
        if (rpcErr) {
          setError(
            t(
              "Gagal memuat struk digital. Silakan coba lagi.",
              "Failed to load digital receipt. Please try again."
            )
          )
          setLoading(false)
          return
        }
        if (!res) {
          setError(
            t(
              "Struk tidak ditemukan atau telah dihapus.",
              "Receipt not found or has been deleted."
            )
          )
          setLoading(false)
          return
        }
        setData(res as PublicReceiptPayload)
      } catch {
        if (!cancelled) {
          setError(
            t(
              "Terjadi kesalahan saat memuat struk.",
              "An error occurred while loading the receipt."
            )
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [transactionId, t])

  const receiptUrl = React.useMemo(() => {
    if (typeof window !== "undefined") {
      return window.location.href
    }
    return `https://zellopos.vercel.app/receipt/${transactionId}`
  }, [transactionId])

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(receiptUrl)
      toast.success(t("Link struk disalin", "Receipt link copied"))
    } catch {
      toast.error(t("Gagal menyalin link", "Failed to copy link"))
    }
  }

  return (
    <div className="min-h-dvh bg-[#F4F6F4] px-4 py-8 text-neutral-950 print:bg-white print:p-0">
      <Toaster />
      <div className="mx-auto max-w-[420px]">
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-[28px] bg-white p-10 shadow-[0_8px_32px_rgba(0,0,0,0.06)]">
            <div className="size-9 animate-spin rounded-full border-[3px] border-neutral-200 border-t-[#9DE100]" />
            <p className="text-[13.5px] font-medium text-neutral-500">
              {t("Memuat struk digital...", "Loading digital receipt...")}
            </p>
          </div>
        ) : error || !data ? (
          <div className="flex flex-col items-center justify-center rounded-[28px] bg-white px-6 py-12 text-center shadow-[0_8px_32px_rgba(0,0,0,0.06)]">
            <div className="flex size-16 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-400">
              <ReceiptTextIcon className="size-8 stroke-[1.8]" />
            </div>
            <h1 className="mt-4 text-[18px] font-extrabold tracking-tight text-neutral-950">
              {t("Struk Tidak Tersedia", "Receipt Unavailable")}
            </h1>
            <p className="mt-1.5 max-w-[280px] text-[13px] leading-relaxed text-neutral-500">
              {error ??
                t(
                  "Struk yang Anda cari tidak ditemukan.",
                  "The receipt you are looking for could not be found."
                )}
            </p>
          </div>
        ) : (
          <ReceiptPaper
            data={data}
            receiptUrl={receiptUrl}
            logoError={logoError}
            onLogoError={() => setLogoError(true)}
            onCopyLink={handleCopyLink}
          />
        )}
      </div>
    </div>
  )
}

function ReceiptPaper({
  data,
  receiptUrl,
  logoError,
  onLogoError,
  onCopyLink,
}: {
  data: PublicReceiptPayload
  receiptUrl: string
  logoError: boolean
  onLogoError: () => void
  onCopyLink: () => void
}) {
  const { t, locale } = useI18n()
  const { transaction: tx, store, items, cashier_name: cashierName } = data
  const rs = store.receipt ?? {}

  const storeName =
    (typeof rs.store_name === "string" && rs.store_name.trim()) ||
    store.name ||
    "ZelloPOS"
  const storeAddress =
    (typeof rs.store_address === "string" && rs.store_address.trim()) ||
    store.address ||
    ""
  const storePhone =
    (typeof rs.store_phone === "string" && rs.store_phone.trim()) ||
    store.phone ||
    ""

  const prefix =
    typeof rs.receipt_prefix === "string" ? rs.receipt_prefix.trim() : ""
  const shortId = tx.local_id || tx.id.slice(0, 8).toUpperCase()
  const displayNo = prefix ? `${prefix}${shortId}` : shortId

  const dt = tx.created_at ? new Date(tx.created_at) : new Date()
  const dateStr = dt.toLocaleDateString(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
  const timeStr = dt.toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
  })

  const subtotal = items.reduce((s, i) => s + Number(i.subtotal || 0), 0)
  const isSuccess = tx.status === "Berhasil"
  const isCancelled = tx.status === "Dibatalkan"
  const statusLabel = isSuccess
    ? t("Berhasil", "Succeeded")
    : isCancelled
      ? t("Dibatalkan", "Cancelled")
      : tx.status === "Menunggu"
        ? t("Menunggu", "Pending")
        : tx.status
  const paymentMethodLabel =
    tx.payment_method === "Tunai"
      ? t("Tunai", "Cash")
      : tx.payment_method === "Kartu"
        ? t("Kartu", "Card")
        : tx.payment_method

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-[28px] border border-neutral-100 bg-white shadow-[0_10px_36px_rgba(0,0,0,0.06)] print:rounded-none print:border-0 print:shadow-none">
        {/* Top Accent Strip */}
        <div className="h-1.5 w-full bg-[#A3E60D]" />

        <div className="px-6 pt-6 pb-7">
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center">
            {rs.show_logo !== false &&
              (store.logo_url && !logoError ? (
                <img
                  src={store.logo_url}
                  alt={storeName}
                  onError={onLogoError}
                  className="size-16 rounded-full border border-neutral-100 object-cover shadow-xs"
                />
              ) : (
                <div className="flex size-16 items-center justify-center rounded-full bg-[#9DE100] text-[#0E141B] shadow-xs">
                  <StoreIcon className="size-7 stroke-[2.2]" />
                </div>
              ))}

            <h1 className="mt-3 text-[20px] font-extrabold tracking-tight text-neutral-950">
              {storeName}
            </h1>
            {rs.show_address !== false && storeAddress && (
              <p className="mt-1 max-w-[300px] text-[12px] leading-relaxed text-neutral-500">
                {storeAddress}
              </p>
            )}
            {rs.show_phone !== false && storePhone && (
              <p className="mt-0.5 text-[12px] font-medium text-neutral-500">
                {t("Telp", "Tel")}: {storePhone}
              </p>
            )}
            {rs.show_header_message && rs.header_message && (
              <p className="mt-2 rounded-xl bg-neutral-50 px-3 py-1.5 text-[12px] italic text-neutral-600">
                {rs.header_message}
              </p>
            )}

            {/* Status Pill */}
            <div
              className={
                isCancelled
                  ? "mt-3.5 inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-[11.5px] font-bold text-red-600"
                  : isSuccess
                    ? "mt-3.5 inline-flex items-center gap-1.5 rounded-full bg-[#EEF9CE] px-3 py-1 text-[11.5px] font-bold text-[#3F6212]"
                    : "mt-3.5 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-[11.5px] font-bold text-amber-700"
              }
            >
              {isCancelled ? (
                <XCircleIcon className="size-3.5 stroke-[2.2]" />
              ) : isSuccess ? (
                <CheckCircle2Icon className="size-3.5 stroke-[2.2]" />
              ) : (
                <ClockIcon className="size-3.5 stroke-[2.2]" />
              )}
              <span>
                {t(
                  `Transaksi ${statusLabel}`,
                  `Transaction ${statusLabel}`
                )}
              </span>
            </div>
          </div>

          {/* Dashed Divider */}
          <div className="my-5 border-t border-dashed border-neutral-200" />

          {/* Meta Info */}
          <div className="space-y-2 text-[12.5px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-neutral-500">
                {t("No. Struk", "Receipt No.")}
              </span>
              <span className="font-mono font-bold text-neutral-950">
                {displayNo}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-neutral-500">{t("Tanggal", "Date")}</span>
              <span className="font-semibold text-neutral-900">
                {dateStr}, {timeStr}
              </span>
            </div>
            {rs.show_cashier !== false && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-neutral-500">
                  {t("Kasir", "Cashier")}
                </span>
                <span className="font-semibold text-neutral-900">
                  {cashierName}
                </span>
              </div>
            )}
            {rs.show_payment_method !== false && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-neutral-500">
                  {t("Metode Bayar", "Payment Method")}
                </span>
                <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11.5px] font-bold text-neutral-800">
                  {paymentMethodLabel}
                </span>
              </div>
            )}
          </div>

          {/* Dashed Divider */}
          <div className="my-5 border-t border-dashed border-neutral-200" />

          {/* Items */}
          <div className="space-y-3">
            {items.map((item) => {
              const variantName = item.selected_variants?.name
              return (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 text-[13px]"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-bold leading-snug text-neutral-950">
                      {item.product_name}
                      {variantName ? ` (${variantName})` : ""}
                    </p>
                    <p className="mt-0.5 text-[12px] text-neutral-500 tabular-nums">
                      {item.quantity} &times; {formatRupiah(Number(item.unit_price))}
                    </p>
                  </div>
                  <span className="shrink-0 font-bold text-neutral-950 tabular-nums">
                    {formatRupiah(Number(item.subtotal))}
                  </span>
                </div>
              )
            })}
          </div>

          {/* Dashed Divider */}
          <div className="my-5 border-t border-dashed border-neutral-200" />

          {/* Totals */}
          <div className="space-y-2 text-[13px]">
            <div className="flex items-center justify-between text-neutral-500">
              <span>{t("Subtotal", "Subtotal")}</span>
              <span className="font-semibold tabular-nums">
                {formatRupiah(subtotal)}
              </span>
            </div>
            {Number(tx.discount_total) > 0 && (
              <div className="flex items-center justify-between text-emerald-600">
                <span>{t("Diskon", "Discount")}</span>
                <span className="font-semibold tabular-nums">
                  -{formatRupiah(Number(tx.discount_total))}
                </span>
              </div>
            )}
            {Number(tx.tax_amount) > 0 && (
              <div className="flex items-center justify-between text-neutral-500">
                <span>
                  {t("Pajak", "Tax")}{" "}
                  {tx.tax_mode === "inclusive"
                    ? t("(Inklusif ", "(Inclusive ")
                    : "("}
                  {Number(tx.tax_rate)}%)
                </span>
                <span className="font-semibold tabular-nums">
                  {formatRupiah(Number(tx.tax_amount))}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-neutral-100 pt-2.5 text-[17px] font-extrabold tracking-tight text-neutral-950">
              <span>{t("Total", "Total")}</span>
              <span className="tabular-nums">
                {formatRupiah(Number(tx.total_amount))}
              </span>
            </div>

            <div className="flex items-center justify-between pt-1 text-[12.5px] text-neutral-500">
              <span>{t("Dibayar", "Paid")}</span>
              <span className="font-semibold text-neutral-900 tabular-nums">
                {formatRupiah(Number(tx.cash_paid))}
              </span>
            </div>
            {Number(tx.change_amount) > 0 && (
              <div className="flex items-center justify-between text-[12.5px] text-neutral-500">
                <span>{t("Kembalian", "Change")}</span>
                <span className="font-bold text-neutral-900 tabular-nums">
                  {formatRupiah(Number(tx.change_amount))}
                </span>
              </div>
            )}
          </div>

          {/* QR Code */}
          {rs.show_qr_code !== false && (
            <div className="mt-6 flex flex-col items-center gap-2 border-t border-dashed border-neutral-200 pt-5">
              <div className="rounded-2xl border border-neutral-100 bg-white p-2.5 shadow-2xs">
                <QRCodeSVG value={receiptUrl} size={116} level="M" />
              </div>
              <p className="text-[11px] font-medium text-neutral-400">
                {t(
                  "Scan untuk membuka struk digital ini",
                  "Scan to open this digital receipt"
                )}
              </p>
            </div>
          )}

          {/* Footer Message */}
          {rs.show_footer_message !== false && rs.footer_message && (
            <p className="mt-4 text-center text-[12.5px] font-medium text-neutral-600">
              {rs.footer_message}
            </p>
          )}
          {rs.website && (
            <p className="mt-1 text-center text-[11.5px] text-neutral-400">
              {rs.website}
            </p>
          )}
          {rs.free_section && (
            <p className="mt-2 whitespace-pre-line text-center text-[11.5px] text-neutral-500">
              {rs.free_section}
            </p>
          )}
          {rs.show_watermark !== false && (
            <p className="mt-5 text-center text-[10.5px] font-bold tracking-[0.12em] text-neutral-300 uppercase">
              Powered by ZelloPOS
            </p>
          )}
        </div>
      </div>

      {/* Action Buttons (disembunyikan saat cetak) */}
      <div className="grid grid-cols-2 gap-2.5 print:hidden">
        <button
          type="button"
          onClick={onCopyLink}
          className="flex h-12 items-center justify-center gap-2 rounded-[14px] border border-neutral-200 bg-white text-[13.5px] font-bold text-neutral-900 shadow-xs transition-colors hover:bg-neutral-50 active:scale-[0.98]"
        >
          <CopyIcon className="size-4 stroke-[2]" />
          <span>{t("Salin Link", "Copy Link")}</span>
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="flex h-12 items-center justify-center gap-2 rounded-[14px] bg-[#A3E60D] text-[13.5px] font-extrabold text-neutral-950 shadow-[0_6px_18px_rgba(163,230,13,0.3)] transition-colors hover:bg-[#95D60A] active:scale-[0.98]"
        >
          <PrinterIcon className="size-4 stroke-[2.2]" />
          <span>{t("Cetak / PDF", "Print / PDF")}</span>
        </button>
      </div>
    </div>
  )
}
