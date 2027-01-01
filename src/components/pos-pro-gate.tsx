"use client"

import { Button } from "@/components/ui/button"
import { useI18n } from "@/hooks/use-app-lang"
import { getPosMenuMeta, type PosMenuId } from "@/lib/pos-menu"
import {
  getEntitlementMeta,
  getRequiredEntitlementForMenu,
} from "@/lib/pos-subscription"
import { cn } from "@/lib/utils"
import { ArrowLeftIcon, CrownIcon, SparklesIcon } from "lucide-react"

export function ProBadge({
  className,
  label = "PRO",
}: {
  className?: string
  label?: string
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#131C26] px-1.5 py-0.5 text-[9.5px] font-extrabold tracking-wide text-[#A3E60D] uppercase ring-1 ring-[#A3E60D]/40",
        className
      )}
    >
      <CrownIcon className="size-2.5 shrink-0 stroke-[2.2]" />
      <span>{label}</span>
    </span>
  )
}

export function ProUsageBar({
  label,
  current,
  max,
  onUpgrade,
  className,
}: {
  label: string
  current: number
  max: number
  onUpgrade?: () => void
  className?: string
}) {
  const { t } = useI18n()
  const safeMax = Math.max(1, max)
  const pct = Math.min(100, Math.round((current / safeMax) * 100))
  const isAtLimit = current >= safeMax
  const isNearLimit = !isAtLimit && pct >= 80

  const barColor = isAtLimit
    ? "bg-[#EF4444]"
    : isNearLimit
      ? "bg-[#F59E0B]"
      : "bg-[#8BD100]"

  const countColor = isAtLimit
    ? "text-[#DC2626] dark:text-red-400"
    : isNearLimit
      ? "text-[#D97706] dark:text-amber-400"
      : "text-neutral-700 dark:text-neutral-200"

  return (
    <div
      className={cn(
        "space-y-2 rounded-[16px] border px-3.5 py-2.5",
        isAtLimit
          ? "border-red-200/90 bg-red-50/70 dark:border-red-500/30 dark:bg-red-500/10"
          : isNearLimit
            ? "border-amber-200/90 bg-amber-50/70 dark:border-amber-500/30 dark:bg-amber-500/10"
            : "border-neutral-200/80 bg-white dark:border-border dark:bg-card",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[12px] font-bold text-neutral-900 dark:text-foreground">
            {label}
          </span>
          <span
            className={cn(
              "shrink-0 text-[12px] font-extrabold tabular-nums",
              countColor
            )}
          >
            {current} / {max}
          </span>
        </div>
        {onUpgrade && (
          <button
            type="button"
            onClick={onUpgrade}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#131C26] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#A3E60D] transition-colors hover:bg-[#1E2B3A] active:scale-95"
          >
            <CrownIcon className="size-2.5 stroke-[2.2]" />
            <span>{t("Upgrade", "Upgrade")}</span>
          </button>
        )}
      </div>

      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={current}
        aria-label={label}
        className="h-2 w-full overflow-hidden rounded-full bg-neutral-200/80 dark:bg-neutral-800"
      >
        <div
          className={cn("h-full rounded-full transition-all duration-300", barColor)}
          style={{ width: `${pct}%` }}
        />
      </div>

      {isAtLimit && (
        <p className="text-[11px] font-medium text-[#DC2626] dark:text-red-400">
          {t(
            "Batas paket Gratis tercapai. Upgrade ke Pro untuk melanjutkan tanpa batas.",
            "Free plan limit reached. Upgrade to Pro to continue without limits."
          )}
        </p>
      )}
    </div>
  )
}

export function PosProGate({
  menuId,
  planName,
  isExpired = false,
  onUpgrade,
  onGoHome,
}: {
  menuId: PosMenuId
  planName?: string
  isExpired?: boolean
  onUpgrade: () => void
  onGoHome: () => void
}) {
  const { lang, t } = useI18n()
  const menuMeta = getPosMenuMeta(menuId, lang)
  const requiredKey = getRequiredEntitlementForMenu(menuId)
  const entMeta = requiredKey ? getEntitlementMeta(requiredKey) : undefined
  const featureTitle = entMeta
    ? lang === "EN"
      ? entMeta.labelEn
      : entMeta.label
    : menuMeta.title
  const featureDesc = entMeta
    ? lang === "EN"
      ? entMeta.descriptionEn
      : entMeta.description
    : menuMeta.subtitle

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col items-center px-4 py-12 text-center lg:px-6">
      <div className="w-full overflow-hidden rounded-[26px] border border-neutral-100 bg-white shadow-[0_8px_28px_rgba(0,0,0,0.06)] dark:border-border dark:bg-card">
        <div className="bg-[#131C26] px-6 py-7 text-white">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-[#A3E60D]/35 bg-[#1B2734] text-[#A3E60D]">
            <CrownIcon className="size-7 stroke-[2]" />
          </div>
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#A3E60D]/15 px-3 py-1 text-[11px] font-bold tracking-wide text-[#A3E60D] uppercase ring-1 ring-[#A3E60D]/30">
            <SparklesIcon className="size-3.5" />
            <span>{t("Fitur Paket Pro", "Pro Plan Feature")}</span>
          </div>
          <h2 className="mt-3 text-[20px] font-extrabold tracking-tight">
            {featureTitle}
          </h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-neutral-300">
            {featureDesc}
          </p>
        </div>

        <div className="space-y-4 px-6 py-6">
          <p className="text-[13px] leading-relaxed text-neutral-600 dark:text-muted-foreground">
            {isExpired
              ? t(
                  `Langganan paket ${planName || "Pro"} Anda telah berakhir. Perpanjang paket untuk membuka kembali halaman "${menuMeta.title}". Seluruh data lama Anda tetap aman.`,
                  `Your ${planName || "Pro"} subscription has expired. Renew your plan to unlock "${menuMeta.title}". All your existing data remains safe.`
                )
              : t(
                  `Halaman "${menuMeta.title}" tersedia di paket Pro. Upgrade langganan untuk membuka analitik penuh, laporan laba, dan fitur tim tanpa batas.`,
                  `"${menuMeta.title}" is available on the Pro plan. Upgrade your subscription to unlock full analytics, profit reports, and unlimited team features.`
                )}
          </p>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              onClick={onGoHome}
              className="h-11 flex-1 gap-1.5 rounded-[14px] text-[13.5px] font-bold"
            >
              <ArrowLeftIcon className="size-4 stroke-[2.2]" />
              <span>{t("Kembali", "Back")}</span>
            </Button>
            <Button
              type="button"
              onClick={onUpgrade}
              className="h-11 flex-[1.3] gap-1.5 rounded-[14px] bg-[#A3E60D] text-[13.5px] font-extrabold text-neutral-950 hover:bg-[#95D60A]"
            >
              <CrownIcon className="size-4 stroke-[2.2]" />
              <span>
                {isExpired
                  ? t("Perpanjang Paket", "Renew Plan")
                  : t("Upgrade ke Pro", "Upgrade to Pro")}
              </span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
