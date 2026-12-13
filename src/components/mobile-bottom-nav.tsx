import { useSidebar } from "@/components/ui/sidebar"
import { type PosMenuId } from "@/lib/pos-menu"
import { cn } from "@/lib/utils"
import {
  BoxesIcon,
  LayoutDashboardIcon,
  MenuIcon,
  PackageIcon,
  ShoppingCartIcon,
} from "lucide-react"

const BOTTOM_NAV_ITEMS: {
  id: PosMenuId
  label: string
  icon: React.ComponentType<{ className?: string }>
}[] = [
  { id: "dashboard", label: "Beranda", icon: LayoutDashboardIcon },
  { id: "kasir", label: "Kasir", icon: ShoppingCartIcon },
  { id: "katalog", label: "Produk", icon: PackageIcon },
  { id: "stok", label: "Stok", icon: BoxesIcon },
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
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-[backdrop-filter]:bg-background/80 md:hidden"
    >
      <div className="grid h-15 grid-cols-5 items-stretch">
        {BOTTOM_NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const isActive = activeId === item.id

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "relative flex flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors active:scale-95",
                isActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {isActive && (
                <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-primary" />
              )}
              <Icon
                className={cn(
                  "size-5 transition-transform",
                  isActive && "scale-105"
                )}
              />
              <span className="truncate">{item.label}</span>
            </button>
          )
        })}

        <button
          type="button"
          onClick={toggleSidebar}
          aria-expanded={openMobile}
          className={cn(
            "relative flex flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors active:scale-95",
            isSecondaryActive || openMobile
              ? "text-primary"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {isSecondaryActive && (
            <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-primary" />
          )}
          <MenuIcon className="size-5" />
          <span className="truncate">Menu</span>
        </button>
      </div>
    </nav>
  )
}
