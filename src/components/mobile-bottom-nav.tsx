import { useSidebar } from "@/components/ui/sidebar"
import { type PosMenuId } from "@/lib/pos-menu"
import { cn } from "@/lib/utils"
import {
  ChartPieIcon,
  HistoryIcon,
  LayoutGridIcon,
  ShoppingCartIcon,
} from "lucide-react"

const BOTTOM_NAV_ITEMS: {
  id: PosMenuId
  label: string
  icon: React.ComponentType<{ className?: string }>
}[] = [
  { id: "dashboard", label: "Home", icon: ChartPieIcon },
  { id: "kasir", label: "Kasir", icon: ShoppingCartIcon },
  { id: "transaksi", label: "Riwayat", icon: HistoryIcon },
]

export function MobileBottomNav({
  activeId,
  onSelect,
}: {
  activeId: PosMenuId
  onSelect: (id: PosMenuId) => void
}) {
  const { toggleSidebar, openMobile } = useSidebar()
  const isSecondaryActive = !BOTTOM_NAV_ITEMS.some(
    (item) => item.id === activeId
  )

  return (
    <nav
      aria-label="Navigasi bawah mobile"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-5 pb-[calc(1.125rem+env(safe-area-inset-bottom))] md:hidden"
    >
      <div className="pointer-events-auto flex h-[68px] w-full max-w-[400px] items-center justify-between rounded-full bg-[#0E1011] px-3 shadow-[0_14px_34px_rgba(0,0,0,0.28)] ring-1 ring-white/[0.06]">
        {BOTTOM_NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const isActive = activeId === item.id

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={isActive ? "page" : undefined}
              aria-label={item.label}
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
                  {item.label}
                </span>
              )}
            </button>
          )
        })}

        <button
          type="button"
          onClick={toggleSidebar}
          aria-expanded={openMobile}
          aria-label="Menu lainnya"
          className={cn(
            "flex h-[46px] items-center justify-center gap-2 rounded-full transition-all duration-200 active:scale-95",
            isSecondaryActive || openMobile
              ? "bg-[#B8F226] px-5 text-[#0E1011] shadow-sm"
              : "w-12 text-neutral-400 hover:text-white"
          )}
        >
          <LayoutGridIcon
            className={cn(
              "size-[21px] shrink-0",
              isSecondaryActive || openMobile ? "stroke-[2]" : "stroke-[1.75]"
            )}
          />
          {(isSecondaryActive || openMobile) && (
            <span className="text-[14px] font-semibold leading-none tracking-tight whitespace-nowrap">
              Menu
            </span>
          )}
        </button>
      </div>
    </nav>
  )
}
