import { useTheme } from "next-themes"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useSidebar } from "@/components/ui/sidebar"
import { POS_MENU_META, type PosMenuId } from "@/lib/pos-menu"
import {
  AlertTriangleIcon,
  BellIcon,
  ChevronLeftIcon,
  MenuIcon,
  MonitorIcon,
  MoonIcon,
  RefreshCwIcon,
  SunIcon,
} from "lucide-react"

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
  onNavigate,
  onBack,
}: {
  activeId: PosMenuId
  lowStockCount?: number
  pendingSyncCount?: number
  onNavigate?: (id: PosMenuId) => void
  onBack?: () => void
}) {
  const meta = POS_MENU_META[activeId]
  const { setTheme } = useTheme()
  const { toggleSidebar } = useSidebar()
  const hasNotifications = lowStockCount > 0 || pendingSyncCount > 0
  const isMainTab = MAIN_BOTTOM_BAR_IDS.includes(activeId)

  return (
    <header className="sticky top-0 z-30 shrink-0 bg-background/90 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 backdrop-blur-md transition-[width,height] ease-linear supports-[backdrop-filter]:bg-background/80">
      <div className="flex w-full items-center justify-between gap-3 px-4 lg:px-6">
        {isMainTab ? (
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Buka menu navigasi"
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-neutral-900 shadow-[0_6px_20px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.04] transition-all hover:bg-neutral-50 active:scale-95 dark:bg-card dark:text-foreground dark:ring-white/10 dark:hover:bg-accent"
          >
            <MenuIcon className="size-5 stroke-[2]" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => (onBack ? onBack() : onNavigate?.("dashboard"))}
            aria-label="Kembali"
            title="Kembali"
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

        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Notifikasi dan tampilan"
            className="relative flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-neutral-900 shadow-[0_6px_20px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.04] outline-none transition-all hover:bg-neutral-50 active:scale-95 dark:bg-card dark:text-foreground dark:ring-white/10 dark:hover:bg-accent"
          >
            <BellIcon className="size-5 stroke-[1.9]" />
            {hasNotifications && (
              <span className="absolute top-2.5 right-2.5 size-2 rounded-full bg-[#F97316] ring-2 ring-white dark:ring-card" />
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64 rounded-2xl p-1.5">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Notifikasi
              </DropdownMenuLabel>
              <DropdownMenuItem
                onClick={() => onNavigate?.("stok")}
                className="rounded-xl py-2"
              >
                <AlertTriangleIcon className="size-4 text-orange-500" />
                <div className="flex flex-col">
                  <span className="text-sm font-medium">Stok Rendah</span>
                  <span className="text-xs text-muted-foreground">
                    {lowStockCount > 0
                      ? `${lowStockCount} produk di bawah batas minimum`
                      : "Semua stok aman"}
                  </span>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onNavigate?.("sync")}
                className="rounded-xl py-2"
              >
                <RefreshCwIcon className="size-4 text-lime-600" />
                <div className="flex flex-col">
                  <span className="text-sm font-medium">Antrean Sync</span>
                  <span className="text-xs text-muted-foreground">
                    {pendingSyncCount > 0
                      ? `${pendingSyncCount} data menunggu sinkronisasi`
                      : "Semua data tersinkronisasi"}
                  </span>
                </div>
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Tema Tampilan
              </DropdownMenuLabel>
              <DropdownMenuItem
                onClick={() => setTheme("light")}
                className="rounded-xl"
              >
                <SunIcon className="size-4" />
                <span>Mode Terang</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setTheme("dark")}
                className="rounded-xl"
              >
                <MoonIcon className="size-4" />
                <span>Mode Gelap</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setTheme("system")}
                className="rounded-xl"
              >
                <MonitorIcon className="size-4" />
                <span>Ikuti Sistem</span>
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
