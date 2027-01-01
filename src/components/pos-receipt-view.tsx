"use client"

import * as React from "react"
import { invoke, isTauri } from "@tauri-apps/api/core"
import { QRCodeSVG } from "qrcode.react"
import { toast } from "sonner"
import { PageAppBar } from "@/components/page-app-bar"
import { ProBadge } from "@/components/pos-pro-gate"
import {
  getStoreSubscriptionSummary,
  hasEntitlement,
} from "@/lib/pos-subscription"
import { CachedImage } from "@/components/cached-image"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useI18n } from "@/hooks/use-app-lang"
import {
  type PaperWidth,
  type PosHardwareSettings,
} from "@/lib/pos-hardware"
import {
  DEFAULT_RECEIPT_SETTINGS,
  type PosReceiptSettings,
} from "@/lib/pos-receipt"
import { cn } from "@/lib/utils"
import {
  BoldIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ClockIcon,
  EyeIcon,
  GlobeIcon,
  HashIcon,
  Loader2Icon,
  LockIcon,
  MessageSquareTextIcon,
  MinusIcon,
  PercentIcon,
  PhoneIcon,
  PrinterIcon,
  QrCodeIcon,
  RotateCcwIcon,
  Settings2Icon,
  SlidersHorizontalIcon,
  SparklesIcon,
  StoreIcon,
  WifiIcon,
} from "lucide-react"

type SectionKey =
  | "kop"
  | "kontak"
  | "pesan"
  | "free"
  | "lainnya"
  | "printer"

function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
  badge,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  description: string
  badge?: React.ReactNode
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-1">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[14px] font-bold leading-snug text-neutral-950 dark:text-foreground">
            {label}
          </p>
          {badge}
        </div>
        <p className="mt-0.5 text-[11.5px] leading-relaxed text-neutral-500 dark:text-muted-foreground">
          {description}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 h-7 w-12 shrink-0 rounded-full p-0.5 transition-colors duration-200 active:scale-95",
          checked ? "bg-[#9DE100]" : "bg-neutral-200 dark:bg-muted"
        )}
      >
        <span
          className={cn(
            "block size-6 rounded-full bg-white shadow-xs transition-transform duration-200",
            checked ? "translate-x-5" : "translate-x-0"
          )}
        />
      </button>
    </div>
  )
}

function AccordionCard({
  title,
  icon: Icon,
  iconClassName,
  open,
  onToggle,
  children,
}: {
  title: string
  icon: React.ComponentType<{ className?: string }>
  iconClassName: string
  open: boolean
  onToggle: () => void
  children: React.ReactNode
}) {
  return (
    <div className="overflow-hidden rounded-[20px] border border-neutral-100 bg-white shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-neutral-50/70 dark:hover:bg-accent/40"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-xl",
              iconClassName
            )}
          >
            <Icon className="size-4 stroke-[2]" />
          </div>
          <span className="truncate text-[13.5px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
            {title}
          </span>
        </div>
        <ChevronDownIcon
          className={cn(
            "size-4 shrink-0 text-neutral-400 transition-transform duration-200",
            open && "rotate-180"
          )}
        />
      </button>
      {open && (
        <div className="space-y-3.5 border-t border-neutral-100 px-4 pt-3.5 pb-4 dark:border-border">
          {children}
        </div>
      )}
    </div>
  )
}

function BrandLogoMark({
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

const FREE_SNIPPETS: {
  id: string
  labelId: string
  labelEn: string
  icon: React.ComponentType<{ className?: string }>
  snippetId: string
  snippetEn: string
}[] = [
  {
    id: "divider",
    labelId: "Pembatas",
    labelEn: "Divider",
    icon: MinusIcon,
    snippetId: "------------------------",
    snippetEn: "------------------------",
  },
  {
    id: "bold",
    labelId: "Tebal",
    labelEn: "Bold",
    icon: BoldIcon,
    snippetId: "**Promo Spesial**",
    snippetEn: "**Special Promo**",
  },
  {
    id: "promo",
    labelId: "Promo",
    labelEn: "Promo",
    icon: PercentIcon,
    snippetId: "Diskon 10% untuk kunjungan berikutnya!",
    snippetEn: "10% off your next visit!",
  },
  {
    id: "wifi",
    labelId: "Wi-Fi",
    labelEn: "Wi-Fi",
    icon: WifiIcon,
    snippetId: "Wi-Fi: TokoGuest | Pass: 12345678",
    snippetEn: "Wi-Fi: StoreGuest | Pass: 12345678",
  },
  {
    id: "hours",
    labelId: "Jam Buka",
    labelEn: "Hours",
    icon: ClockIcon,
    snippetId: "Buka setiap hari 08:00 - 22:00",
    snippetEn: "Open daily 08:00 - 22:00",
  },
]

export function PosReceiptView({
  settings,
  onSaveSettings,
  hardware,
  onSaveHardware,
  storeId = "default",
  storeLogoUrl,
  onOpenPrinter,
  onOpenSubscription,
  onBack,
}: {
  settings: PosReceiptSettings
  onSaveSettings: (next: PosReceiptSettings) => void
  hardware: PosHardwareSettings
  onSaveHardware: (next: PosHardwareSettings) => void
  storeId?: string
  storeLogoUrl?: string | null
  onOpenPrinter?: () => void
  onOpenSubscription?: () => void
  onBack?: () => void
}) {
  const { t, isEn } = useI18n()
  const isPaidPlan = React.useMemo(() => {
    const summary = getStoreSubscriptionSummary(storeId)
    return hasEntitlement(summary, "custom_receipt")
  }, [storeId])
  const notifyProLocked = (featureLabel: string) => {
    toast.info(
      t(
        `Fitur "${featureLabel}" tersedia di paket Pro.`,
        `"${featureLabel}" is available on the Pro plan.`
      )
    )
    onOpenSubscription?.()
  }

  const previewQrValue = React.useMemo(() => {
    const base =
      (import.meta.env.VITE_RECEIPT_BASE_URL as string | undefined)?.trim() ||
      "https://zellopos.vercel.app"
    return `${base.replace(/\/$/, "")}/receipt/preview`
  }, [])
  const [draft, setDraft] = React.useState<PosReceiptSettings>(settings)
  const [mobileTab, setMobileTab] = React.useState<"editor" | "preview">(
    "editor"
  )
  const [openSections, setOpenSections] = React.useState<
    Record<SectionKey, boolean>
  >({
    kop: true,
    kontak: false,
    pesan: true,
    free: false,
    lainnya: false,
    printer: true,
  })
  const [confirmDiscardOpen, setConfirmDiscardOpen] = React.useState(false)
  const [printing, setPrinting] = React.useState(false)

  React.useEffect(() => {
    setDraft(settings)
  }, [settings])

  const isDirty = React.useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(settings),
    [draft, settings]
  )

  const toggleSection = (key: SectionKey) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const handleAttemptBack = () => {
    if (isDirty) {
      setConfirmDiscardOpen(true)
      return
    }
    onBack?.()
  }

  const handleSave = () => {
    if (!isDirty) return
    onSaveSettings(draft)
    toast.success(t("Kustomisasi struk disimpan", "Receipt settings saved"))
  }

  const handleResetDefault = () => {
    setDraft({
      ...DEFAULT_RECEIPT_SETTINGS,
      storeName: settings.storeName,
      paperWidth: hardware.paperWidth,
    })
    toast.info(
      t(
        "Dikembalikan ke default — tekan Simpan untuk menerapkan",
        "Reset to default — press Save to apply"
      )
    )
  }

  const applyPreset = (preset: "minimal" | "lengkap" | "promo") => {
    if (preset === "minimal") {
      setDraft((p) => ({
        ...p,
        showLogo: false,
        showAddress: false,
        showPhone: true,
        showHeaderMessage: false,
        showFooterMessage: true,
        showQrCode: false,
        showCashier: false,
        showPaymentMethod: true,
        freeSection: "",
      }))
      toast.info(t("Preset Minimalis diterapkan", "Minimal preset applied"))
    } else if (preset === "lengkap") {
      setDraft((p) => ({
        ...p,
        showLogo: true,
        showAddress: true,
        showPhone: true,
        showHeaderMessage: true,
        showFooterMessage: true,
        showQrCode: true,
        showCashier: true,
        showPaymentMethod: true,
      }))
      toast.info(t("Preset Lengkap diterapkan", "Full preset applied"))
    } else {
      setDraft((p) => ({
        ...p,
        showLogo: true,
        showHeaderMessage: true,
        showFooterMessage: true,
        showQrCode: true,
        freeSection:
          p.freeSection.trim() ||
          t(
            "Diskon 10% untuk kunjungan berikutnya!\nWi-Fi: TokoGuest | Pass: 12345678",
            "10% off your next visit!\nWi-Fi: StoreGuest | Pass: 12345678"
          ),
      }))
      setOpenSections((prev) => ({ ...prev, free: true }))
      toast.info(t("Preset Promosi diterapkan", "Promo preset applied"))
    }
  }

  const handleChangePaperWidth = (size: PaperWidth) => {
    setDraft((p) => ({ ...p, paperWidth: size }))
    onSaveHardware({ ...hardware, paperWidth: size })
    toast.success(
      t(
        `Lebar kertas printer disinkronkan ke ${size}`,
        `Printer paper width synced to ${size}`
      )
    )
  }

  const insertSnippet = (snippet: string) => {
    setDraft((prev) => ({
      ...prev,
      freeSection: prev.freeSection.trim()
        ? `${prev.freeSection.trimEnd()}\n${snippet}`
        : snippet,
    }))
  }

  const activePrinterSummary =
    hardware.printerConnection === "LAN"
      ? `LAN • ${hardware.printerIp}:${hardware.printerPort}`
      : hardware.printerConnection === "Bluetooth"
        ? `Bluetooth • ${hardware.printerBluetoothAddr}`
        : `USB • ${hardware.printerNameOrPort || t("Belum dipilih", "Not selected")}`

  const receiptNumber = draft.receiptPrefix.trim()
    ? `${draft.receiptPrefix.trim().toUpperCase()}-#98B2`
    : "#98B2"

  const handleTestPrint = async () => {
    const lines = [
      draft.storeName || t("TOKO", "STORE"),
      draft.showAddress ? draft.storeAddress : "",
      draft.showPhone ? `${t("Telp", "Tel")}: ${draft.storePhone}` : "",
      draft.showHeaderMessage ? draft.headerMessage : "",
      "------------------------",
      `${t("No. Struk", "Receipt No.")}: ${receiptNumber}`,
      draft.showCashier ? t("Kasir: Kasir Utama", "Cashier: Main Cashier") : "",
      draft.showPaymentMethod ? t("Bayar: Tunai", "Payment: Cash") : "",
      "------------------------",
      "Kopi Susu Gula Aren",
      "2 x Rp 18.000   Rp 36.000",
      "Roti Bakar Cokelat",
      "1 x Rp 15.000   Rp 15.000",
      "------------------------",
      `${t("Total Tagihan", "Total Due    ")}   Rp 51.000`,
      `${t("Bayar        ", "Paid         ")}  Rp 100.000`,
      `${t("Kembalian    ", "Change       ")}   Rp 49.000`,
      draft.freeSection.trim() ? "------------------------" : "",
      draft.freeSection.trim(),
      draft.website.trim(),
      draft.showFooterMessage ? draft.footerMessage : "",
      draft.showWatermark ? "Powered by ZelloPOS" : "",
    ]
      .filter(Boolean)
      .join("\n")

    if (!isTauri()) {
      toast.info(
        t(
          "Test print langsung tersedia saat dijalankan di aplikasi Tauri.",
          "Direct test print is available when running in the Tauri app."
        )
      )
      return
    }

    setPrinting(true)
    try {
      if (hardware.printerConnection === "LAN") {
        await invoke("print_escpos_lan", {
          ip: hardware.printerIp,
          port: hardware.printerPort,
          autoCut: hardware.autoCut,
          text: lines,
        })
        toast.success(
          t(
            `Test print terkirim ke ${hardware.printerIp}:${hardware.printerPort}`,
            `Test print sent to ${hardware.printerIp}:${hardware.printerPort}`
          )
        )
      } else if (hardware.printerConnection === "USB") {
        await invoke("print_raw_system", {
          printerName: hardware.printerNameOrPort,
          text: lines,
        })
        toast.success(
          t(
            `Test print terkirim ke ${hardware.printerNameOrPort}`,
            `Test print sent to ${hardware.printerNameOrPort}`
          )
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
            : t("Test print gagal", "Test print failed")
      )
    } finally {
      setPrinting(false)
    }
  }

  return (
    <div className="flex flex-col gap-4 px-4 pb-8 lg:px-6">
      {/* Sticky Header */}
      <PageAppBar
        title={t("Kustomisasi Struk", "Customize Receipt")}
        centerTitle
        backIcon="arrow"
        onBack={onBack ? handleAttemptBack : undefined}
        backAriaLabel={t("Kembali", "Back")}
        right={
          <button
            type="button"
            disabled={!isDirty}
            onClick={handleSave}
            className={cn(
              "shrink-0 rounded-full px-3.5 py-1.5 text-[14px] font-bold transition-colors",
              isDirty
                ? "bg-[#A3E60D] text-neutral-950 hover:bg-[#95D60A] active:scale-95"
                : "cursor-not-allowed text-neutral-400 dark:text-muted-foreground"
            )}
          >
            {t("Simpan", "Save")}
          </button>
        }
      />

      {!isPaidPlan && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[16px] border border-[#A3E60D]/40 bg-[#131C26] px-4 py-3 text-white">
          <div className="flex min-w-0 items-center gap-2.5">
            <ProBadge />
            <p className="text-[12.5px] leading-snug text-neutral-200">
              {t(
                "Logo toko, area bebas/promo, dan hapus watermark dikunci di paket Gratis.",
                "Store logo, custom promo area, and watermark removal are locked on the Free plan."
              )}
            </p>
          </div>
          {onOpenSubscription && (
            <button
              type="button"
              onClick={onOpenSubscription}
              className="shrink-0 rounded-lg bg-[#A3E60D] px-3 py-1.5 text-[11.5px] font-extrabold text-neutral-950 transition-colors hover:bg-[#95D60A]"
            >
              {t("Upgrade", "Upgrade")}
            </button>
          )}
        </div>
      )}

      {/* Segmented Tab (Mobile Only) */}
      <div
        role="tablist"
        aria-label={t(
          "Mode tampilan kustomisasi struk",
          "Receipt customization view mode"
        )}
        className="grid grid-cols-2 gap-1 rounded-[14px] bg-[#EEF1F4] p-1 lg:hidden dark:bg-muted"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "editor"}
          onClick={() => setMobileTab("editor")}
          className={cn(
            "flex h-10 items-center justify-center gap-2 rounded-[11px] text-[13.5px] transition-all",
            mobileTab === "editor"
              ? "bg-white font-bold text-neutral-950 shadow-xs dark:bg-card dark:text-foreground"
              : "font-medium text-neutral-500 dark:text-muted-foreground"
          )}
        >
          <SlidersHorizontalIcon className="size-4" />
          <span>{t("Atur Struk", "Edit Receipt")}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "preview"}
          onClick={() => setMobileTab("preview")}
          className={cn(
            "flex h-10 items-center justify-center gap-2 rounded-[11px] text-[13.5px] transition-all",
            mobileTab === "preview"
              ? "bg-white font-bold text-neutral-950 shadow-xs dark:bg-card dark:text-foreground"
              : "font-medium text-neutral-500 dark:text-muted-foreground"
          )}
        >
          <EyeIcon className="size-4" />
          <span>{t("Pratinjau", "Preview")}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* EDITOR */}
        <div
          className={cn(
            "space-y-3 lg:col-span-7",
            mobileTab === "preview" && "hidden lg:block"
          )}
        >
          {/* Preset Cepat + Reset */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[18px] border border-neutral-100 bg-white px-3.5 py-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-bold tracking-wider text-neutral-400 uppercase">
                <SparklesIcon className="size-3.5 text-[#86C900]" />
                {t("Preset:", "Preset:")}
              </span>
              {[
                { id: "minimal" as const, label: t("Minimalis", "Minimal") },
                { id: "lengkap" as const, label: t("Lengkap", "Full") },
                { id: "promo" as const, label: t("Promosi", "Promo") },
              ].map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  className="rounded-full border border-neutral-200/80 bg-neutral-50 px-3 py-1 text-[12px] font-semibold text-neutral-800 transition-colors hover:border-[#B5E354] hover:bg-[#F2FBE0] active:scale-95 dark:border-border dark:bg-muted dark:text-foreground"
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleResetDefault}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:text-muted-foreground"
            >
              <RotateCcwIcon className="size-3.5" />
              <span>{t("Reset", "Reset")}</span>
            </button>
          </div>

          {/* 1. Kop Struk & Logo */}
          <AccordionCard
            title={t("Kop Struk & Logo", "Header & Logo")}
            icon={StoreIcon}
            iconClassName="bg-[#F2FBE0] text-[#6FA800] dark:bg-lime-500/20 dark:text-lime-400"
            open={openSections.kop}
            onToggle={() => toggleSection("kop")}
          >
            <ToggleSwitch
              checked={isPaidPlan ? draft.showLogo : false}
              onChange={(showLogo) => {
                if (!isPaidPlan && showLogo) {
                  notifyProLocked(t("Tampilkan Logo Toko", "Show Store Logo"))
                  return
                }
                setDraft((p) => ({ ...p, showLogo }))
              }}
              label={t("Tampilkan Logo Toko", "Show Store Logo")}
              description={t(
                "Avatar logo toko di bagian atas struk.",
                "Store logo avatar at the top of the receipt."
              )}
              badge={
                !isPaidPlan ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-700">
                    <LockIcon className="size-2.5" />
                    PRO
                  </span>
                ) : undefined
              }
            />
            <div className="space-y-1.5">
              <Label htmlFor="rcpt-store-name" className="text-[13px] font-bold">
                {t("Nama Toko di Struk", "Store Name on Receipt")}
              </Label>
              <Input
                id="rcpt-store-name"
                value={draft.storeName}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, storeName: e.target.value }))
                }
                className="h-11 rounded-[12px]"
              />
            </div>
          </AccordionCard>

          {/* 2. Informasi Kontak */}
          <AccordionCard
            title={t("Informasi Kontak", "Contact Information")}
            icon={PhoneIcon}
            iconClassName="bg-[#ECF3FF] text-[#3B82F6] dark:bg-blue-500/15 dark:text-blue-400"
            open={openSections.kontak}
            onToggle={() => toggleSection("kontak")}
          >
            <ToggleSwitch
              checked={draft.showAddress}
              onChange={(showAddress) =>
                setDraft((p) => ({ ...p, showAddress }))
              }
              label={t("Tampilkan Alamat Toko", "Show Store Address")}
              description={t(
                "Menyertakan alamat di bagian atas struk.",
                "Includes the address at the top of the receipt."
              )}
            />
            {draft.showAddress && (
              <Input
                value={draft.storeAddress}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, storeAddress: e.target.value }))
                }
                placeholder={t("Alamat toko...", "Store address...")}
                className="h-11 rounded-[12px]"
              />
            )}
            <ToggleSwitch
              checked={draft.showPhone}
              onChange={(showPhone) => setDraft((p) => ({ ...p, showPhone }))}
              label={t("Tampilkan No. Telepon", "Show Phone Number")}
              description={t(
                "Menyertakan nomor kontak toko.",
                "Includes the store contact number."
              )}
            />
            {draft.showPhone && (
              <Input
                value={draft.storePhone}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, storePhone: e.target.value }))
                }
                placeholder={t("08...", "08...")}
                className="h-11 rounded-[12px]"
              />
            )}
          </AccordionCard>

          {/* 3. Pesan Tambahan */}
          <AccordionCard
            title={t(
              "Pesan Tambahan (Greetings)",
              "Additional Messages (Greetings)"
            )}
            icon={MessageSquareTextIcon}
            iconClassName="bg-[#FFF4E0] text-[#D48A00] dark:bg-amber-500/15 dark:text-amber-400"
            open={openSections.pesan}
            onToggle={() => toggleSection("pesan")}
          >
            <ToggleSwitch
              checked={draft.showHeaderMessage}
              onChange={(showHeaderMessage) =>
                setDraft((p) => ({ ...p, showHeaderMessage }))
              }
              label={t("Salam Pembuka", "Header Greeting")}
              description={t(
                "Ucapan selamat datang di atas struk.",
                "Welcome message at the top of the receipt."
              )}
            />
            {draft.showHeaderMessage && (
              <Input
                value={draft.headerMessage}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, headerMessage: e.target.value }))
                }
                className="h-11 rounded-[12px]"
              />
            )}
            <ToggleSwitch
              checked={draft.showFooterMessage}
              onChange={(showFooterMessage) =>
                setDraft((p) => ({ ...p, showFooterMessage }))
              }
              label={t("Catatan Kaki", "Footer Note")}
              description={t(
                "Pesan penutup di paling bawah struk.",
                "Closing message at the bottom of the receipt."
              )}
            />
            {draft.showFooterMessage && (
              <Input
                value={draft.footerMessage}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, footerMessage: e.target.value }))
                }
                className="h-11 rounded-[12px]"
              />
            )}
            <div className="space-y-1.5">
              <Label htmlFor="rcpt-website" className="text-[13px] font-bold">
                {t("Website / Sosial Media", "Website / Social Media")}
              </Label>
              <Input
                id="rcpt-website"
                value={draft.website}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, website: e.target.value }))
                }
                placeholder={t("www.tokosaya.id", "www.mystore.com")}
                className="h-11 rounded-[12px]"
              />
            </div>
          </AccordionCard>

          {/* 4. Area Bebas & QR Code */}
          <AccordionCard
            title={t("Area Bebas & QR Code", "Custom Section & QR Code")}
            icon={QrCodeIcon}
            iconClassName="bg-[#F3EEFD] text-[#8B5CF6] dark:bg-purple-500/15 dark:text-purple-400"
            open={openSections.free}
            onToggle={() => toggleSection("free")}
          >
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto rounded-[12px] border border-neutral-200/70 bg-neutral-50/80 p-1.5 dark:border-border dark:bg-muted/40">
              {FREE_SNIPPETS.map((item) => {
                const Icon = item.icon
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (!isPaidPlan) {
                        notifyProLocked(
                          t("Area Bebas & Promo", "Custom Note & Promo Area")
                        )
                        return
                      }
                      insertSnippet(isEn ? item.snippetEn : item.snippetId)
                    }}
                    className={cn(
                      "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[8px] border border-neutral-200 bg-white px-2.5 text-[12px] font-semibold text-neutral-800 whitespace-nowrap transition-colors hover:bg-neutral-50 active:scale-95 dark:border-border dark:bg-card dark:text-foreground",
                      !isPaidPlan && "opacity-60"
                    )}
                  >
                    <Icon className="size-3.5 text-neutral-500" />
                    <span>{isEn ? item.labelEn : item.labelId}</span>
                    {!isPaidPlan && <LockIcon className="size-3 text-amber-600" />}
                  </button>
                )
              })}
            </div>
            <div className="relative">
              <textarea
                rows={3}
                disabled={!isPaidPlan}
                value={isPaidPlan ? draft.freeSection : ""}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, freeSection: e.target.value }))
                }
                placeholder={
                  isPaidPlan
                    ? t(
                        "Promosi, Wi-Fi, jam buka, dll...",
                        "Promotions, Wi-Fi, opening hours, etc..."
                      )
                    : t(
                        "Terkunci di paket Gratis. Upgrade ke Pro untuk menambahkan promo, Wi-Fi, atau jam buka.",
                        "Locked on Free plan. Upgrade to Pro to add promos, Wi-Fi, or opening hours."
                      )
                }
                className={cn(
                  "w-full resize-none rounded-[12px] border border-neutral-200 bg-white px-3.5 py-2.5 text-[13.5px] outline-none placeholder:text-neutral-400 focus:border-[#A3E60D] focus:ring-2 focus:ring-[#A3E60D]/20 dark:border-border dark:bg-card",
                  !isPaidPlan && "cursor-not-allowed bg-neutral-50 opacity-75 dark:bg-muted/40"
                )}
              />
              {!isPaidPlan && (
                <button
                  type="button"
                  onClick={() =>
                    notifyProLocked(
                      t("Area Bebas & Promo", "Custom Note & Promo Area")
                    )
                  }
                  className="absolute inset-0 flex items-center justify-center rounded-[12px] bg-transparent"
                  aria-label={t(
                    "Area bebas terkunci (Pro)",
                    "Custom area locked (Pro)"
                  )}
                />
              )}
            </div>
            <ToggleSwitch
              checked={draft.showQrCode}
              onChange={(showQrCode) => setDraft((p) => ({ ...p, showQrCode }))}
              label={t("QR Code Struk Online", "Online Receipt QR Code")}
              description={t(
                "Pindai untuk melihat struk digital.",
                "Scan to view the digital receipt."
              )}
            />
          </AccordionCard>

          {/* 5. Lainnya */}
          <AccordionCard
            title={t("Detail Tambahan", "Additional Details")}
            icon={HashIcon}
            iconClassName="bg-[#F1F2F4] text-[#6B7280] dark:bg-neutral-500/20 dark:text-neutral-300"
            open={openSections.lainnya}
            onToggle={() => toggleSection("lainnya")}
          >
            <ToggleSwitch
              checked={draft.showCashier}
              onChange={(showCashier) =>
                setDraft((p) => ({ ...p, showCashier }))
              }
              label={t("Tampilkan Nama Kasir", "Show Cashier Name")}
              description={t(
                "Menyertakan staf yang melayani transaksi.",
                "Includes the staff member handling the transaction."
              )}
            />
            <ToggleSwitch
              checked={draft.showPaymentMethod}
              onChange={(showPaymentMethod) =>
                setDraft((p) => ({ ...p, showPaymentMethod }))
              }
              label={t("Tampilkan Metode Pembayaran", "Show Payment Method")}
              description={t(
                "Tunai, QRIS, Kartu, atau Split.",
                "Cash, QRIS, Card, or Split."
              )}
            />
            <ToggleSwitch
              checked={isPaidPlan ? draft.showWatermark : true}
              onChange={(showWatermark) => {
                if (!isPaidPlan && !showWatermark) {
                  toast.info(
                    t(
                      "Menyembunyikan watermark tersedia pada paket berbayar (Pro).",
                      "Hiding the watermark is available on paid plans (Pro)."
                    )
                  )
                  return
                }
                setDraft((p) => ({ ...p, showWatermark }))
              }}
              label={t(
                "Tampilkan Watermark ZelloPOS",
                "Show ZelloPOS Watermark"
              )}
              description={t(
                'Tulisan "Powered by ZelloPOS" di bawah struk.',
                '"Powered by ZelloPOS" text at the bottom of the receipt.'
              )}
              badge={
                isPaidPlan ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-700">
                    {t("AKTIF", "ACTIVE")}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-700">
                    <LockIcon className="size-2.5" />
                    PRO
                  </span>
                )
              }
            />
          </AccordionCard>

          {/* 6. Penomoran & Printer (Terhubung ke halaman Printer!) */}
          <AccordionCard
            title={t("Penomoran & Printer", "Numbering & Printer")}
            icon={PrinterIcon}
            iconClassName="bg-[#E6F8FC] text-[#0891B2] dark:bg-cyan-500/15 dark:text-cyan-400"
            open={openSections.printer}
            onToggle={() => toggleSection("printer")}
          >
            {/* Status Printer Terhubung */}
            <button
              type="button"
              onClick={onOpenPrinter}
              className="flex w-full items-center justify-between gap-3 rounded-[14px] border border-neutral-100 bg-[#F8FAF6] px-3.5 py-2.5 text-left transition-colors hover:border-[#B5E354] dark:border-border dark:bg-muted/40"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      "size-2 shrink-0 rounded-full",
                      hardware.printerEnabled
                        ? "bg-[#7BC100]"
                        : "bg-neutral-400"
                    )}
                  />
                  <span className="text-[12px] font-bold text-neutral-900 dark:text-foreground">
                    {hardware.printerEnabled
                      ? t("Printer Aktif", "Printer Active")
                      : t("Printer Nonaktif", "Printer Inactive")}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[11.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                  {activePrinterSummary}
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-bold text-[#6FA800] dark:text-lime-400">
                <Settings2Icon className="size-3.5" />
                <span>{t("Atur", "Configure")}</span>
                <ChevronRightIcon className="size-3.5" />
              </span>
            </button>

            <div className="space-y-1.5">
              <Label htmlFor="rcpt-prefix" className="text-[13px] font-bold">
                {t("Prefix No. Struk", "Receipt No. Prefix")}
              </Label>
              <Input
                id="rcpt-prefix"
                value={draft.receiptPrefix}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, receiptPrefix: e.target.value }))
                }
                placeholder={t(
                  "Opsional (misal: INV)",
                  "Optional (e.g. INV)"
                )}
                className="h-11 rounded-[12px] font-mono"
              />
            </div>

            <div className="space-y-2">
              <p className="text-[13px] font-bold text-neutral-950 dark:text-foreground">
                {t(
                  "Lebar Kertas (Sinkron dengan Printer)",
                  "Paper Width (Synced with Printer)"
                )}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {(["58mm", "80mm"] as PaperWidth[]).map((size) => {
                  const isActive = hardware.paperWidth === size
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => handleChangePaperWidth(size)}
                      className={cn(
                        "h-11 rounded-[12px] border text-[14px] transition-all active:scale-[0.98]",
                        isActive
                          ? "border-[#9DE100] bg-[#F4FDE2] font-extrabold text-[#6FA800] dark:border-lime-500/50 dark:bg-lime-500/20 dark:text-lime-300"
                          : "border-neutral-200 bg-neutral-50 font-bold text-neutral-600 hover:bg-neutral-100 dark:border-border dark:bg-muted/40 dark:text-muted-foreground"
                      )}
                    >
                      {size}
                    </button>
                  )
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={printing || !hardware.printerEnabled}
              onClick={handleTestPrint}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-[12px] border border-neutral-200 bg-white text-[13.5px] font-bold text-[#7BC100] transition-colors hover:bg-[#F8FDE9] active:scale-[0.99] disabled:opacity-50 dark:border-border dark:bg-card dark:text-lime-400"
            >
              {printing ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <PrinterIcon className="size-4 stroke-[2]" />
              )}
              <span>{t("Test Print Struk", "Test Print Receipt")}</span>
            </button>
          </AccordionCard>

          <button
            type="button"
            disabled={!isDirty}
            onClick={handleSave}
            className={cn(
              "flex h-12 w-full items-center justify-center gap-2 rounded-[14px] text-[14.5px] font-bold transition-all",
              isDirty
                ? "bg-[#A3E60D] text-neutral-950 shadow-[0_6px_18px_rgba(163,230,13,0.3)] hover:bg-[#95D60A] active:scale-[0.99]"
                : "bg-neutral-100 text-neutral-400 dark:bg-muted dark:text-muted-foreground"
            )}
          >
            <CheckIcon className="size-4.5 stroke-[2.4]" />
            <span>{t("Simpan Perubahan", "Save Changes")}</span>
          </button>
        </div>

        {/* PRATINJAU REAL-TIME */}
        <div
          className={cn(
            "lg:sticky lg:top-20 lg:col-span-5",
            mobileTab === "editor" && "hidden lg:block"
          )}
        >
          <p className="mb-3 text-center text-[11px] font-bold tracking-[0.16em] text-neutral-600 uppercase dark:text-muted-foreground">
            {t(
              `Pratinjau Real-Time (${hardware.paperWidth})`,
              `Live Preview (${hardware.paperWidth})`
            )}
          </p>

          <div
            className={cn(
              "mx-auto overflow-hidden rounded-[6px] border border-neutral-100 bg-white shadow-[0_10px_30px_rgba(0,0,0,0.08)] dark:border-border dark:bg-card",
              hardware.paperWidth === "58mm" ? "max-w-[300px]" : "max-w-[360px]"
            )}
          >
            <div className="h-1 w-full bg-[#E3F7B5]" />

            <div className="space-y-3 px-5 py-6 text-neutral-900 dark:text-foreground">
              <div className="flex flex-col items-center text-center">
                {isPaidPlan && draft.showLogo && (
                  <div className="mb-3">
                    <BrandLogoMark
                      size="lg"
                      logoUrl={storeLogoUrl}
                      storeName={draft.storeName}
                    />
                  </div>
                )}
                <p className="text-[16px] font-extrabold tracking-tight">
                  {draft.storeName.trim() || t("Nama Toko", "Store Name")}
                </p>
                {draft.showAddress && draft.storeAddress.trim() && (
                  <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-muted-foreground">
                    {draft.storeAddress}
                  </p>
                )}
                {draft.showPhone && draft.storePhone.trim() && (
                  <p className="mt-0.5 text-[11.5px] text-neutral-500 dark:text-muted-foreground">
                    {t("Telp", "Tel")}: {draft.storePhone}
                  </p>
                )}
                {draft.showHeaderMessage && draft.headerMessage.trim() && (
                  <span className="mt-2.5 inline-block rounded-md bg-neutral-100 px-2.5 py-1 text-[11px] italic text-neutral-600 dark:bg-muted dark:text-muted-foreground">
                    {draft.headerMessage}
                  </span>
                )}
              </div>

              <div className="border-t border-dashed border-neutral-300 dark:border-border" />

              <div className="space-y-1 text-[11px]">
                <div className="flex items-center justify-between gap-2 font-mono">
                  <span>
                    {t("No. Struk", "Receipt No.")}: {receiptNumber}
                  </span>
                  <span className="text-neutral-500">18/05/26 16:50</span>
                </div>
                {draft.showCashier && (
                  <div className="flex items-center justify-between text-neutral-500">
                    <span>{t("Kasir", "Cashier")}</span>
                    <span>{t("Kasir Utama", "Main Cashier")}</span>
                  </div>
                )}
                {draft.showPaymentMethod && (
                  <div className="flex items-center justify-between text-neutral-500">
                    <span>{t("Pembayaran", "Payment")}</span>
                    <span>{t("Tunai", "Cash")}</span>
                  </div>
                )}
              </div>

              <div className="border-t border-dashed border-neutral-300 dark:border-border" />

              <div className="space-y-2.5 text-[12px]">
                <div>
                  <p className="font-bold">Kopi Susu Gula Aren</p>
                  <div className="flex items-center justify-between text-neutral-500 dark:text-muted-foreground">
                    <span>2 x Rp 18.000</span>
                    <span className="font-bold text-neutral-900 tabular-nums dark:text-foreground">
                      Rp 36.000
                    </span>
                  </div>
                </div>
                <div>
                  <p className="font-bold">Roti Bakar Cokelat</p>
                  <div className="flex items-center justify-between text-neutral-500 dark:text-muted-foreground">
                    <span>1 x Rp 15.000</span>
                    <span className="font-bold text-neutral-900 tabular-nums dark:text-foreground">
                      Rp 15.000
                    </span>
                  </div>
                </div>
              </div>

              <div className="border-t border-dashed border-neutral-300 dark:border-border" />

              <div className="space-y-1 text-[12px]">
                <div className="flex justify-between text-neutral-500">
                  <span>{t("Subtotal", "Subtotal")}</span>
                  <span className="tabular-nums">Rp 51.000</span>
                </div>
                <div className="flex justify-between text-[13.5px] font-extrabold">
                  <span>{t("Total Tagihan", "Total Due")}</span>
                  <span className="tabular-nums">Rp 51.000</span>
                </div>
                <div className="flex justify-between text-neutral-500">
                  <span>{t("Bayar", "Paid")}</span>
                  <span className="tabular-nums">Rp 100.000</span>
                </div>
                <div className="flex justify-between font-bold">
                  <span className="text-neutral-500">
                    {t("Kembalian", "Change")}
                  </span>
                  <span className="text-[#8AD000] tabular-nums">Rp 49.000</span>
                </div>
              </div>

              {isPaidPlan && draft.freeSection.trim() && (
                <>
                  <div className="border-t border-dashed border-neutral-300 dark:border-border" />
                  <p className="whitespace-pre-line text-center text-[11px] leading-relaxed text-neutral-600 dark:text-muted-foreground">
                    {draft.freeSection.trim()}
                  </p>
                </>
              )}

              <div className="border-t border-dashed border-neutral-300 dark:border-border" />

              <div className="flex flex-col items-center text-center">
                {draft.showQrCode && (
                  <>
                    <div className="flex items-center justify-center rounded-xl border border-neutral-200 bg-white p-2 shadow-xs">
                      <QRCodeSVG
                        value={previewQrValue}
                        size={64}
                        level="M"
                        bgColor="#FFFFFF"
                        fgColor="#0A0A0A"
                      />
                    </div>
                    <p className="mt-2 text-[9.5px] text-neutral-400">
                      {t(
                        "Pindai QR untuk struk online",
                        "Scan QR for online receipt"
                      )}
                    </p>
                  </>
                )}
                <div className="mt-2.5 flex items-center gap-1.5">
                  <BrandLogoMark
                    size="sm"
                    logoUrl={storeLogoUrl}
                    storeName={draft.storeName}
                  />
                  <span className="text-[11.5px] font-extrabold">
                    {draft.storeName.trim() || t("Nama Toko", "Store Name")}
                  </span>
                </div>
                {draft.website.trim() && (
                  <p className="mt-1 inline-flex items-center gap-1 text-[10.5px] text-neutral-500">
                    <GlobeIcon className="size-3" />
                    <span>{draft.website}</span>
                  </p>
                )}
              </div>

              <div className="border-t border-dashed border-neutral-300 dark:border-border" />

              <div className="space-y-0.5 text-center">
                {draft.showFooterMessage && draft.footerMessage.trim() && (
                  <p className="text-[11.5px] font-bold">
                    {draft.footerMessage}
                  </p>
                )}
                {(!isPaidPlan || draft.showWatermark) && (
                  <p className="text-[10px] text-neutral-400">
                    Powered by ZelloPOS
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Konfirmasi Buang Perubahan */}
      <Drawer open={confirmDiscardOpen} onOpenChange={setConfirmDiscardOpen}>
        <DrawerContent className="sm:mx-auto sm:max-w-md sm:border-x">
          <DrawerHeader className="px-4 pt-4 pb-2 text-left">
            <DrawerTitle className="text-[17px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
              {t("Buang Perubahan?", "Discard Changes?")}
            </DrawerTitle>
            <DrawerDescription className="text-[13px] text-neutral-500 dark:text-muted-foreground">
              {t(
                "Ada kustomisasi struk yang belum disimpan. Jika keluar sekarang, perubahan tersebut akan hilang.",
                "You have unsaved receipt customizations. If you leave now, those changes will be lost."
              )}
            </DrawerDescription>
          </DrawerHeader>
          <DrawerFooter className="flex-row gap-2.5 px-4 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <DrawerClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 flex-1 rounded-[14px] font-bold"
                />
              }
            >
              {t("Lanjut Edit", "Keep Editing")}
            </DrawerClose>
            <Button
              type="button"
              onClick={() => {
                setConfirmDiscardOpen(false)
                onBack?.()
              }}
              className="h-11 flex-1 rounded-[14px] bg-[#EF4444] font-bold text-white hover:bg-[#DC2626]"
            >
              {t("Buang Perubahan", "Discard Changes")}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  )
}
