import { Button } from "@/components/ui/button"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { type PosMenuId } from "@/lib/pos-menu"
import { RefreshCwIcon, ShoppingCartIcon } from "lucide-react"

export function NavMain({
  items,
  activeId,
  onSelect,
}: {
  items: {
    id: PosMenuId
    title: string
    icon?: React.ReactNode
  }[]
  activeId: PosMenuId
  onSelect: (id: PosMenuId) => void
}) {
  return (
    <SidebarGroup>
      <SidebarGroupContent className="flex flex-col gap-2">
        <SidebarMenu>
          <SidebarMenuItem className="flex items-center gap-2">
            <SidebarMenuButton
              tooltip="Buka Kasir (POS)"
              onClick={() => onSelect("kasir")}
              className="min-w-8 bg-primary text-primary-foreground duration-200 ease-linear hover:bg-primary/90 hover:text-primary-foreground active:bg-primary/90 active:text-primary-foreground"
            >
              <ShoppingCartIcon />
              <span>Buka Kasir (POS)</span>
            </SidebarMenuButton>
            <Button
              size="icon"
              className="size-8 shrink-0 group-data-[collapsible=icon]:opacity-0"
              variant={activeId === "sync" ? "secondary" : "outline"}
              onClick={() => onSelect("sync")}
              title="Antrean Sinkronisasi"
            >
              <RefreshCwIcon />
              <span className="sr-only">Antrean Sinkronisasi</span>
            </Button>
          </SidebarMenuItem>
        </SidebarMenu>
        <SidebarGroupLabel className="px-0 pt-1">Menu Utama</SidebarGroupLabel>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.id}>
              <SidebarMenuButton
                tooltip={item.title}
                isActive={activeId === item.id}
                onClick={() => onSelect(item.id)}
              >
                {item.icon}
                <span>{item.title}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
