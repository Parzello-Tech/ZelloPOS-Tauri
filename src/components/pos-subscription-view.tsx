import * as React from "react"
import { toast } from "sonner"
import { PageAppBar } from "@/components/page-app-bar"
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

const PLAN_FEATURES = [
  "Transaksi Tanpa Batas (Unlimited)",
  "Dukungan hingga 5 cabang/outlet",
  "Semua fitur UMKM Hebat",
  "Manajemen multi-cabang & hak akses staff",
  "Audit log aktivitas kasir & riwayat stok",
  "Sinkronisasi real-time multi-perangkat",
  "Prioritas dukungan teknis WhatsApp 24/7",
  "Bebas Iklan (Tanpa Iklan Banner)",
]

const SUBSCRIPTION_HISTORY = [
  {
    id: "GPA.179185324215",
    date: "13 Oktober 2026, 12:56",
    plan: "UMKM Hebat",
    amount: "Rp 19.000",
    status: "Berhasil",
  },
  {
    id: "GPA.179184802455",
    date: "13 Oktober 2026, 06:33",
    plan: "UMKM Hebat",
    amount: "Rp 49.000",
    status: "Berhasil",
  },
  {
    id: "GPA.179184005978",
    date: "13 Oktober 2026, 04:21",
    plan: "Lite (UMKM Pemula)",
    amount: "Rp 0",
    status: "Berhasil",
  },
  {
    id: "GPA.179183801977",
    date: "13 Oktober 2026, 03:47",
    plan: "UMKM Hebat",
    amount: "Rp 49.000",
    status: "Berhasil",
  },
]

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

export function PosSubscriptionView({ onBack }: { onBack?: () => void }) {
  const isAndroid = React.useMemo(() => detectAndroidMobile(), [])
  const [showHistory, setShowHistory] = React.useState(false)

  if (showHistory) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-3 px-4 pb-8 lg:px-6">
        <PageAppBar
          title="Riwayat Transaksi Langganan"
          centerTitle
          backIcon="arrow"
          onBack={() => setShowHistory(false)}
          backAriaLabel="Kembali ke kelola langganan"
        />

        <div className="flex flex-col gap-3">
          {SUBSCRIPTION_HISTORY.map((item) => (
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
                    {item.plan}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                    {item.id}
                  </p>
                  <p className="mt-0.5 truncate text-[11.5px] text-neutral-400 dark:text-muted-foreground">
                    {item.date}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-1.5">
                <p className="text-[15px] font-extrabold text-neutral-950 tabular-nums dark:text-foreground">
                  {item.amount}
                </p>
                <span className="rounded-full bg-[#E7F8EE] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300">
                  {item.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  const handleUpgrade = () => {
    if (!isAndroid) {
      toast.info(
        "Pembelian & perubahan langganan hanya tersedia di perangkat Mobile / Android melalui Google Play Store."
      )
      return
    }
    toast.info("Membuka Google Play Billing untuk memilih paket...")
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pb-8 lg:px-6">
      <PageAppBar
        title="Kelola Langganan"
        centerTitle
        backIcon="arrow"
        onBack={onBack}
        backAriaLabel="Kembali"
      />

      {/* Hero Status Langganan Card */}
      <div className="rounded-[24px] bg-[#101828] p-5 text-white shadow-sm dark:border dark:border-border">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#A3E60D] text-neutral-950">
              <CrownIcon className="size-4.5 stroke-[2.2]" />
            </div>
            <span className="text-[13px] font-semibold text-neutral-300">
              Status Langganan
            </span>
          </div>
          <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-0.5 text-[10.5px] font-bold tracking-[0.06em] text-emerald-400 uppercase">
            Aktif
          </span>
        </div>

        <h2 className="mt-4 text-[24px] font-extrabold leading-tight tracking-tight">
          Bisnis Skalabel
        </h2>
        <p className="mt-1 text-[13px] text-neutral-400">
          Untuk rantai bisnis yang siap ekspansi.
        </p>

        <div className="my-4 border-t border-white/10" />

        <div className="space-y-2.5 text-[13px]">
          <div className="flex items-center justify-between gap-3">
            <span className="text-neutral-400">Masa Berlaku</span>
            <span className="font-bold text-white">Selamanya (Free)</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-neutral-400">Metode Pembayaran</span>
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
              Hanya Tersedia di Mobile / Android
            </p>
            <p className="mt-0.5 leading-relaxed text-amber-700/90 dark:text-amber-200/80">
              Upgrade atau perubahan paket langganan tidak dapat dilakukan di
              Desktop. Silakan buka aplikasi di perangkat Android melalui Google
              Play Store.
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
          <span>Ganti / Upgrade Paket</span>
        </button>

        <button
          type="button"
          onClick={() => setShowHistory(true)}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-[14px] border border-neutral-200/80 bg-white text-[13.5px] font-bold text-neutral-900 transition-colors hover:bg-neutral-50 active:scale-[0.99] dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-accent"
        >
          <HistoryIcon className="size-4 stroke-[2]" />
          <span>Riwayat Transaksi Langganan</span>
        </button>
      </div>

      {/* Fitur Paket Anda Saat Ini */}
      <div className="space-y-2.5 pt-1">
        <h3 className="px-0.5 text-[14.5px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
          Fitur Paket Anda Saat Ini
        </h3>
        <div className="space-y-3 rounded-[22px] border border-neutral-100 bg-white p-5 dark:border-border dark:bg-card">
          {PLAN_FEATURES.map((feature) => (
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
      </div>

      {/* Tentang Langganan Google Play */}
      <div className="flex items-start gap-3 rounded-[18px] border border-blue-100 bg-blue-50/70 p-4 dark:border-blue-500/20 dark:bg-blue-500/10">
        <InfoIcon className="mt-0.5 size-4.5 shrink-0 text-[#2563EB] dark:text-blue-400" />
        <div className="min-w-0">
          <p className="text-[13px] font-bold text-[#1D4ED8] dark:text-blue-300">
            Tentang Langganan Google Play
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-neutral-600 dark:text-muted-foreground">
            Langganan dikelola langsung oleh akun Google Play Store Anda. Anda
            dapat menghentikan atau mengubah perpanjangan otomatis kapan saja
            melalui menu Langganan di aplikasi Google Play Store pada perangkat
            Android.
          </p>
        </div>
      </div>
    </div>
  )
}
