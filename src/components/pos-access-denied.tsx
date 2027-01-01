"use client"

import { Button } from "@/components/ui/button"
import { useI18n } from "@/hooks/use-app-lang"
import { getPosMenuMeta, type PosMenuId } from "@/lib/pos-menu"
import {
  getPermissionMeta,
  getRequiredPermissionForMenu,
  type UserRole,
} from "@/lib/pos-users"
import { ArrowLeftIcon, LockIcon } from "lucide-react"

export function PosAccessDenied({
  menuId,
  role,
  onGoHome,
}: {
  menuId: PosMenuId
  role: UserRole
  onGoHome: () => void
}) {
  const { lang, t } = useI18n()
  const menuMeta = getPosMenuMeta(menuId, lang)
  const requiredKey = getRequiredPermissionForMenu(menuId)
  const permMeta = requiredKey ? getPermissionMeta(requiredKey) : undefined
  const requiredLabel = permMeta
    ? lang === "EN"
      ? permMeta.labelEn
      : permMeta.label
    : null

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col items-center px-4 py-12 text-center lg:px-6">
      <div className="rounded-[24px] border border-neutral-100 bg-white p-7 shadow-[0_4px_20px_rgba(0,0,0,0.04)] dark:border-border dark:bg-card">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200/70 dark:bg-amber-500/15 dark:text-amber-400 dark:ring-amber-500/30">
          <LockIcon className="size-7 stroke-[2]" />
        </div>
        <h2 className="mt-4 text-[19px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
          {t("Akses Dibatasi", "Access Restricted")}
        </h2>
        <p className="mt-2 text-[13.5px] leading-relaxed text-neutral-600 dark:text-muted-foreground">
          {t(
            `Akun Anda dengan level ${role} tidak memiliki izin untuk membuka halaman "${menuMeta.title}".`,
            `Your account with the ${role} role does not have permission to open "${menuMeta.title}".`
          )}
        </p>
        {requiredLabel && (
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-neutral-200/80 bg-neutral-50 px-3 py-1 text-[12px] font-semibold text-neutral-700 dark:border-border dark:bg-muted dark:text-muted-foreground">
            <span>{t("Izin diperlukan:", "Required permission:")}</span>
            <span className="font-bold text-neutral-950 dark:text-foreground">
              {requiredLabel}
            </span>
          </div>
        )}
        <p className="mt-3 text-[12px] text-neutral-400 dark:text-muted-foreground">
          {t(
            "Hubungi Owner toko jika Anda memerlukan akses ke fitur ini.",
            "Contact the store Owner if you need access to this feature."
          )}
        </p>
        <div className="mt-6 flex justify-center">
          <Button
            type="button"
            onClick={onGoHome}
            className="h-10 gap-2 rounded-[12px] bg-[#A3E60D] px-5 text-[13.5px] font-bold text-neutral-950 hover:bg-[#95D60A]"
          >
            <ArrowLeftIcon className="size-4 stroke-[2.2]" />
            <span>{t("Kembali ke Dashboard", "Back to Dashboard")}</span>
          </Button>
        </div>
      </div>
    </div>
  )
}
