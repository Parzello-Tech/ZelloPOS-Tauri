import { useSidebar } from "@/components/ui/sidebar"
import { useI18n } from "@/hooks/use-app-lang"
import { getPosMenuMeta, type PosMenuId } from "@/lib/pos-menu"
import { cn } from "@/lib/utils"
import { BellIcon, ChevronLeftIcon, MenuIcon, RefreshCwIcon } from "lucide-react"

const MAIN_BOTTOM_BAR_IDS: PosMenuId[] = [
  "dashboard",
  "kasir",
  "transaksi",
  "menu",
]

export function SiteHeader({
  activeId,
  lowStockCount = 0,
  pendingSyncCount = 0,
  isRefreshing = false,
  onRefresh,
  onNavigate,
  onBack,
}: {
  activeId: PosMenuId
  lowStockCount?: number
  pendingSyncCount?: number
  isRefreshing?: boolean
  onRefresh?: () => void
  onNavigate?: (id: PosMenuId) => void
  onBack?: () => void
}) {
  const { lang, t } = useI18n()
  const meta = getPosMenuMeta(activeId, lang)
  const { toggleSidebar } = useSidebar()
  const hasNotifications = lowStockCount > 0 || pendingSyncCount > 0
  const isMainTab = MAIN_BOTTOM_BAR_IDS.includes(activeId)

  return (
    <header className="sticky top-0 z-30 shrink-0 bg-background pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 transition-[width,height] ease-linear md:bg-background/85 md:backdrop-blur-md">
      <div className="flex w-full items-center justify-between gap-3 px-4 lg:px-6">
        {isMainTab ? (
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={t("Buka menu navigasi", "Open navigation menu")}
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-neutral-900 shadow-[0_6px_20px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.04] transition-all hover:bg-neutral-50 active:scale-95 dark:bg-card dark:text-foreground dark:ring-white/10 dark:hover:bg-accent"
          >
            <MenuIcon className="size-5 stroke-[2]" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => (onBack ? onBack() : onNavigate?.("dashboard"))}
            aria-label={t("Kembali", "Back")}
            title={t("Kembali", "Back")}
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-neutral-900 shadow-[0_6px_20px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.04] transition-all hover:bg-neutral-50 active:scale-95 dark:bg-card dark:text-foreground dark:ring-white/10 dark:hover:bg-accent"
          >
            <ChevronLeftIcon className="size-5 stroke-[2.2]" />
          </button>
        )}

        <div className="flex h-11 min-w-0 max-w-[65%] items-center justify-center rounded-full bg-white px-7 shadow-[0_6px_20px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.04] dark:bg-card dark:ring-white/10">
          <h1 className="truncate text-[17px] font-bold tracking-tight text-neutral-950 dark:text-foreground">
            {meta.title}
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              aria-label={t(
                "Muat ulang & sinkronkan data",
                "Reload & sync data"
              )}
              title={t("Muat ulang data", "Reload data")}
              className="hidden size-11 shrink-0 items-center justify-center rounded-full bg-white text-neutral-900 shadow-[0_6px_20px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.04] outline-none transition-all hover:bg-neutral-50 active:scale-95 disabled:opacity-60 md:flex dark:bg-card dark:text-foreground dark:ring-white/10 dark:hover:bg-accent"
            >
              <RefreshCwIcon
                className={cn(
                  "size-[19px] stroke-[1.9]",
                  isRefreshing && "animate-spin text-[#7AC700]"
                )}
              />
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate?.("notifikasi")}
            aria-label={t("Buka Pusat Notifikasi", "Open Notification Center")}
            title={t("Pusat Notifikasi", "Notification Center")}
            className="relative flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-neutral-900 shadow-[0_6px_20px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.04] outline-none transition-all hover:bg-neutral-50 active:scale-95 dark:bg-card dark:text-foreground dark:ring-white/10 dark:hover:bg-accent"
          >
            <BellIcon className="size-5 stroke-[1.9]" />
            {hasNotifications && (
              <span className="absolute top-2.5 right-2.5 size-2 rounded-full bg-[#F97316] ring-2 ring-white dark:ring-card" />
            )}
          </button>
        </div>
      </div>
    </header>
  )
}
