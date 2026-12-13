import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { POS_MENU_META, type PosMenuId } from "@/lib/pos-menu"
import { WifiOffIcon } from "lucide-react"

export function SiteHeader({ activeId }: { activeId: PosMenuId }) {
  const meta = POS_MENU_META[activeId]

  return (
    <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
      <div className="flex w-full items-center justify-between gap-2 px-4 lg:px-6">
        <div className="flex items-center gap-1 lg:gap-2">
          <SidebarTrigger className="-ml-1" />
          <Separator
            orientation="vertical"
            className="mx-2 h-4 data-vertical:self-auto"
          />
          <h1 className="text-base font-medium">{meta.title}</h1>
        </div>
        <Badge variant="outline" className="gap-1.5 text-xs font-normal">
          <WifiOffIcon className="size-3.5" />
          <span>Mode Offline</span>
        </Badge>
      </div>
    </header>
  )
}
