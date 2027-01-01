import { useI18n } from "@/hooks/use-app-lang"
import { type PosMenuId } from "@/lib/pos-menu"
import { cn } from "@/lib/utils"
import {
  ChartPieIcon,
  HistoryIcon,
  LayoutGridIcon,
  ShoppingCartIcon,
} from "lucide-react"

const MAIN_NAV_ITEMS: {
  id: PosMenuId
  labelId: string
  labelEn: string
  icon: React.ComponentType<{ className?: string }>
}[] = [
  { id: "dashboard", labelId: "Home", labelEn: "Home", icon: ChartPieIcon },
  { id: "kasir", labelId: "Kasir", labelEn: "Cashier", icon: ShoppingCartIcon },
  { id: "transaksi", labelId: "Riwayat", labelEn: "History", icon: HistoryIcon },
]

export function MobileBottomNav({
  activeId,
  onSelect,
  canAccess,
}: {
  activeId: PosMenuId
  onSelect: (id: PosMenuId) => void
  canAccess?: (id: PosMenuId) => boolean
}) {
  const { t } = useI18n()
  const isMenuActive = activeId === "menu"
  const visibleItems = MAIN_NAV_ITEMS.filter((item) =>
    canAccess ? canAccess(item.id) : true
  )

  return (
    <nav
      aria-label={t("Navigasi bawah mobile", "Mobile bottom navigation")}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-5 pb-[calc(1.125rem+env(safe-area-inset-bottom))] md:hidden"
    >
      <div className="pointer-events-auto flex h-[68px] w-full max-w-[400px] items-center justify-between rounded-full bg-[#0E1011] px-3 shadow-[0_14px_34px_rgba(0,0,0,0.28)] ring-1 ring-white/[0.06]">
        {visibleItems.map((item) => {
          const Icon = item.icon
          const isActive = activeId === item.id
          const label = t(item.labelId, item.labelEn)

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={isActive ? "page" : undefined}
              aria-label={label}
              className={cn(
                "flex h-[46px] items-center justify-center gap-2 rounded-full transition-all duration-200 active:scale-95",
                isActive
                  ? "bg-[#B8F226] px-5 text-[#0E1011] shadow-sm"
                  : "w-12 text-neutral-400 hover:text-white"
              )}
            >
              <Icon
                className={cn(
                  "size-[21px] shrink-0",
                  isActive ? "stroke-[2]" : "stroke-[1.75]"
                )}
              />
              {isActive && (
                <span className="text-[14px] font-semibold leading-none tracking-tight whitespace-nowrap">
                  {label}
                </span>
              )}
            </button>
          )
        })}

        <button
          type="button"
          onClick={() => onSelect("menu")}
          aria-current={isMenuActive ? "page" : undefined}
          aria-label={t("Menu", "Menu")}
          className={cn(
            "flex h-[46px] items-center justify-center gap-2 rounded-full transition-all duration-200 active:scale-95",
            isMenuActive
              ? "bg-[#B8F226] px-5 text-[#0E1011] shadow-sm"
              : "w-12 text-neutral-400 hover:text-white"
          )}
        >
          <LayoutGridIcon
            className={cn(
              "size-[21px] shrink-0",
              isMenuActive ? "stroke-[2]" : "stroke-[1.75]"
            )}
          />
          {isMenuActive && (
            <span className="text-[14px] font-semibold leading-none tracking-tight whitespace-nowrap">
              {t("Menu", "Menu")}
            </span>
          )}
        </button>
      </div>
    </nav>
  )
}
