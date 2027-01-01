import * as React from "react"
import { toast } from "sonner"
import { PageAppBar } from "@/components/page-app-bar"
import { useI18n } from "@/hooks/use-app-lang"
import { localDb } from "@/lib/local-db-store"
import { formatRupiah } from "@/lib/pos-catalog"
import { cn } from "@/lib/utils"
import {
  CheckIcon,
  CrownIcon,
  HistoryIcon,
  InfoIcon,
  LockIcon,
  SmartphoneIcon,
  SparklesIcon,
} from "lucide-react"

interface SubscriptionPlanData {
  name?: string
  description?: string | null
  price?: number
  plan_features?: { id?: string; title?: string; sort_order?: number | null }[]
}

interface StoredSubscription {
  status?: string
  start_date?: string | null
  end_date?: string | null
  plan?: SubscriptionPlanData | null
}

interface StoredSubscriptionHistoryItem {
  id: string
  amount: number
  status: string
  created_at?: string | null
  payload?: { orderId?: string; purchaseId?: string; productId?: string } | null
  plan?: { name?: string } | null
}

function PlayOutlineIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="size-5 text-[#16A34A] dark:text-emerald-400"
      aria-hidden="true"
    >
      <path
        d="M5 4.2v15.6c0 .8.9 1.3 1.6.9l13-7.8c.7-.4.7-1.4 0-1.8l-13-7.8c-.7-.4-1.6.1-1.6.9Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M5.4 4.1 14 12l-8.6 7.9"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

function GooglePlayMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-3.5 shrink-0" aria-hidden="true">
      <path
        fill="#34A853"
        d="M3.6 2.4c-.3.3-.5.8-.5 1.4v16.4c0 .6.2 1.1.5 1.4l.1.1 9.2-9.2v-.2L3.7 2.3l-.1.1Z"
      />
      <path
        fill="#4285F4"
        d="M16 15.6l-3.1-3.1v-.2L16 9.2l.1.1 3.7 2.1c1.1.6 1.1 1.6 0 2.2l-3.7 2.1-.1-.1Z"
      />
      <path
        fill="#FBBC05"
        d="M16.1 15.5l-3.2-3.2-9.3 9.3c.3.4.9.4 1.6.1l10.9-6.2Z"
      />
      <path
        fill="#EA4335"
        d="M16.1 9.3L5.2 3.1c-.7-.4-1.3-.3-1.6.1l9.3 9.3 3.2-3.2Z"
      />
    </svg>
  )
}

function detectAndroidMobile(): boolean {
  if (typeof navigator === "undefined") return false
  return /android/i.test(navigator.userAgent)
}

export function PosSubscriptionView({
  storeId = "default",
  onBack,
}: {
  storeId?: string
  onBack?: () => void
}) {
  const { t, locale } = useI18n()
  const isAndroid = React.useMemo(() => detectAndroidMobile(), [])
  const [showHistory, setShowHistory] = React.useState(false)

  const subscription = React.useMemo(
    () =>
      localDb.readStoreScopedJson<StoredSubscription>(
        "db_subscription",
        storeId
      ),
    [storeId]
  )
  const historyRows = React.useMemo(
    () =>
      localDb.readStoreScopedJson<StoredSubscriptionHistoryItem[]>(
        "db_subscription_history",
        storeId
      ) ?? [],
    [storeId]
  )

  const planName =
    subscription?.plan?.name ?? t("Belum Ada Paket", "No Plan Yet")
  const planDesc =
    subscription?.plan?.description ??
    t(
      "Data langganan akan muncul otomatis setelah sinkronisasi dengan Supabase.",
      "Subscription data will appear automatically after syncing with Supabase."
    )
  const statusRaw = (subscription?.status ?? "").toLowerCase()
  const statusLabel =
    statusRaw === "active"
      ? t("Aktif", "Active")
      : statusRaw === "trial"
        ? t("Trial", "Trial")
        : statusRaw === "expired"
          ? t("Kedaluwarsa", "Expired")
          : t("Offline", "Offline")
  const endDateLabel = subscription?.end_date
    ? new Date(subscription.end_date).toLocaleDateString(locale, {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : t("Selamanya (Free)", "Lifetime (Free)")
  const features = React.useMemo(() => {
    const raw = subscription?.plan?.plan_features
    if (!Array.isArray(raw)) return []
    return [...raw]
      .sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0))
      .map((f) => f.title ?? "")
      .filter(Boolean)
  }, [subscription])

  if (showHistory) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-3 px-4 pb-8 lg:px-6">
        <PageAppBar
          title={t("Riwayat Transaksi Langganan", "Subscription History")}
          centerTitle
          backIcon="arrow"
          onBack={() => setShowHistory(false)}
          backAriaLabel={t(
            "Kembali ke kelola langganan",
            "Back to manage subscription"
          )}
        />

        {historyRows.length === 0 ? (
          <div className="rounded-[20px] border border-dashed border-neutral-200 bg-white py-12 text-center text-sm text-muted-foreground dark:border-border dark:bg-card">
            {t(
              "Belum ada riwayat transaksi langganan untuk toko ini.",
              "No subscription transaction history for this store yet."
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {historyRows.map((item) => {
              const refId =
                item.payload?.orderId ??
                item.payload?.purchaseId ??
                item.id.slice(0, 12).toUpperCase()
              const dateText = item.created_at
                ? new Date(item.created_at).toLocaleString(locale, {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "-"
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-[20px] border border-neutral-100 bg-white p-4 shadow-[0_2px_10px_rgba(0,0,0,0.02)] transition-all duration-150 hover:border-[#B5E354]/80 dark:border-border dark:bg-card dark:hover:border-lime-500/40"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-[#E7F8EE] dark:bg-emerald-500/15">
                      <PlayOutlineIcon />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-extrabold text-neutral-950 dark:text-foreground">
                        {item.plan?.name ?? t("Langganan", "Subscription")}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                        {refId}
                      </p>
                      <p className="mt-0.5 truncate text-[11.5px] text-neutral-400 dark:text-muted-foreground">
                        {dateText}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <p className="text-[15px] font-extrabold text-neutral-950 tabular-nums dark:text-foreground">
                      {formatRupiah(Number(item.amount ?? 0))}
                    </p>
                    <span className="rounded-full bg-[#E7F8EE] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300">
                      {item.status}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  const handleUpgrade = () => {
    if (!isAndroid) {
      toast.info(
        t(
          "Pembelian & perubahan langganan hanya tersedia di perangkat Mobile / Android melalui Google Play Store.",
          "Purchasing & changing subscriptions is only available on Mobile / Android via Google Play Store."
        )
      )
      return
    }
    toast.info(
      t(
        "Membuka Google Play Billing untuk memilih paket...",
        "Opening Google Play Billing to select a plan..."
      )
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pb-8 lg:px-6">
      <PageAppBar
        title={t("Kelola Langganan", "Manage Subscription")}
        centerTitle
        backIcon="arrow"
        onBack={onBack}
        backAriaLabel={t("Kembali", "Back")}
      />

      {/* Hero Status Langganan Card */}
      <div className="rounded-[24px] bg-[#101828] p-5 text-white shadow-sm dark:border dark:border-border">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#A3E60D] text-neutral-950">
              <CrownIcon className="size-4.5 stroke-[2.2]" />
            </div>
            <span className="text-[13px] font-semibold text-neutral-300">
              {t("Status Langganan", "Subscription Status")}
            </span>
          </div>
          <span
            className={cn(
              "rounded-full border px-3 py-0.5 text-[10.5px] font-bold tracking-[0.06em] uppercase",
              statusRaw === "active" || statusRaw === "trial"
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                : "border-amber-500/40 bg-amber-500/15 text-amber-300"
            )}
          >
            {statusLabel}
          </span>
        </div>

        <h2 className="mt-4 text-[24px] font-extrabold leading-tight tracking-tight">
          {planName}
        </h2>
        <p className="mt-1 text-[13px] text-neutral-400">{planDesc}</p>

        <div className="my-4 border-t border-white/10" />

        <div className="space-y-2.5 text-[13px]">
          <div className="flex items-center justify-between gap-3">
            <span className="text-neutral-400">
              {t("Masa Berlaku", "Valid Until")}
            </span>
            <span className="font-bold text-white">{endDateLabel}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-neutral-400">
              {t("Metode Pembayaran", "Payment Method")}
            </span>
            <span className="inline-flex items-center gap-1.5 font-bold text-white">
              <GooglePlayMark />
              <span>Google Play Billing</span>
            </span>
          </div>
        </div>
      </div>

      {/* Peringatan Desktop-Only Restriction */}
      {!isAndroid && (
        <div className="flex items-start gap-3 rounded-[16px] border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-[12.5px] dark:border-amber-500/30 dark:bg-amber-500/10">
          <SmartphoneIcon className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="min-w-0">
            <p className="font-bold text-amber-800 dark:text-amber-300">
              {t(
                "Hanya Tersedia di Mobile / Android",
                "Only Available on Mobile / Android"
              )}
            </p>
            <p className="mt-0.5 leading-relaxed text-amber-700/90 dark:text-amber-200/80">
              {t(
                "Upgrade atau perubahan paket langganan tidak dapat dilakukan di Desktop. Silakan buka aplikasi di perangkat Android melalui Google Play Store.",
                "Upgrading or changing subscription plans cannot be done on Desktop. Please open the app on an Android device via Google Play Store."
              )}
            </p>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="space-y-2.5">
        <button
          type="button"
          disabled={!isAndroid}
          onClick={handleUpgrade}
          className={cn(
            "flex h-12 w-full items-center justify-center gap-2 rounded-[14px] text-[14px] font-bold transition-all",
            isAndroid
              ? "bg-[#A3E60D] text-neutral-950 hover:bg-[#95D60A] active:scale-[0.99]"
              : "bg-neutral-100 text-neutral-400 dark:bg-muted dark:text-muted-foreground"
          )}
        >
          {isAndroid ? (
            <SparklesIcon className="size-4 stroke-[2.2]" />
          ) : (
            <LockIcon className="size-4 stroke-[2.2]" />
          )}
          <span>{t("Ganti / Upgrade Paket", "Change / Upgrade Plan")}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowHistory(true)}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-[14px] border border-neutral-200/80 bg-white text-[13.5px] font-bold text-neutral-900 transition-colors hover:bg-neutral-50 active:scale-[0.99] dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-accent"
        >
          <HistoryIcon className="size-4 stroke-[2]" />
          <span>{t("Riwayat Transaksi Langganan", "Subscription History")}</span>
        </button>
      </div>

      {/* Fitur Paket Anda Saat Ini */}
      <div className="space-y-2.5 pt-1">
        <h3 className="px-0.5 text-[14.5px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
          {t("Fitur Paket Anda Saat Ini", "Your Current Plan Features")}
        </h3>
        {features.length === 0 ? (
          <div className="rounded-[22px] border border-dashed border-neutral-200 bg-white p-5 text-center text-sm text-muted-foreground dark:border-border dark:bg-card">
            {t(
              "Daftar fitur akan dimuat saat toko tersinkronisasi dengan Supabase.",
              "Feature list will load once the store syncs with Supabase."
            )}
          </div>
        ) : (
          <div className="space-y-3 rounded-[22px] border border-neutral-100 bg-white p-5 dark:border-border dark:bg-card">
            {features.map((feature) => (
              <div key={feature} className="flex items-center gap-3">
                <span className="flex size-5.5 shrink-0 items-center justify-center rounded-full bg-[#E7F8EE] text-[#16A34A] dark:bg-emerald-500/15 dark:text-emerald-400">
                  <CheckIcon className="size-3.5 stroke-[2.5]" />
                </span>
                <span className="text-[13.5px] font-medium text-neutral-800 dark:text-foreground">
                  {feature}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tentang Langganan Google Play */}
      <div className="flex items-start gap-3 rounded-[18px] border border-blue-100 bg-blue-50/70 p-4 dark:border-blue-500/20 dark:bg-blue-500/10">
        <InfoIcon className="mt-0.5 size-4.5 shrink-0 text-[#2563EB] dark:text-blue-400" />
        <div className="min-w-0">
          <p className="text-[13px] font-bold text-[#1D4ED8] dark:text-blue-300">
            {t(
              "Tentang Langganan Google Play",
              "About Google Play Subscriptions"
            )}
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-neutral-600 dark:text-muted-foreground">
            {t(
              "Langganan dikelola langsung oleh akun Google Play Store Anda. Anda dapat menghentikan atau mengubah perpanjangan otomatis kapan saja melalui menu Langganan di aplikasi Google Play Store pada perangkat Android.",
              "Subscriptions are managed directly by your Google Play Store account. You can cancel or change auto-renewal anytime via the Subscriptions menu in the Google Play Store app on your Android device."
            )}
          </p>
        </div>
      </div>
    </div>
  )
}
