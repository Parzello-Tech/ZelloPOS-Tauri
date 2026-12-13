import { useTheme } from "next-themes"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { POS_MENU_META, type PosMenuId } from "@/lib/pos-menu"
import { MonitorIcon, MoonIcon, SunIcon, WifiOffIcon } from "lucide-react"

export function SiteHeader({ activeId }: { activeId: PosMenuId }) {
  const meta = POS_MENU_META[activeId]
  const { setTheme } = useTheme()

  return (
    <header className="sticky top-0 z-30 flex min-h-(--header-height) shrink-0 items-center gap-2 border-b bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-background/80 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:min-h-(--header-height)">
      <div className="flex w-full items-center justify-between gap-2 px-3 sm:px-4 lg:px-6">
        <div className="flex min-w-0 items-center gap-1.5 lg:gap-2">
          <SidebarTrigger className="-ml-1 size-9 md:size-7" />
          <Separator
            orientation="vertical"
            className="mx-1 h-4 data-vertical:self-auto sm:mx-2"
          />
          <h1 className="truncate text-sm font-semibold sm:text-base sm:font-medium">
            {meta.title}
          </h1>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Badge variant="outline" className="gap-1.5 px-2 py-0.5 text-xs font-normal">
            <WifiOffIcon className="size-3.5" />
            <span className="hidden sm:inline">Mode Offline</span>
            <span className="sm:hidden">Offline</span>
          </Badge>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="outline"
                  size="icon"
                  className="size-8"
                  title="Ganti tema tampilan"
                />
              }
            >
              <SunIcon className="size-4 scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90" />
              <MoonIcon className="absolute size-4 scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0" />
              <span className="sr-only">Ganti tema</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setTheme("light")}>
                <SunIcon className="size-4" />
                <span>Mode Terang</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setTheme("dark")}>
                <MoonIcon className="size-4" />
                <span>Mode Gelap</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setTheme("system")}>
                <MonitorIcon className="size-4" />
                <span>Ikuti Sistem</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  )
}
