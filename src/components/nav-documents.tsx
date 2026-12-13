"use client"

import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { type PosMenuId } from "@/lib/pos-menu"

export function NavDocuments({
  label = "Operasional & Laporan",
  items,
  activeId,
  onSelect,
}: {
  label?: string
  items: {
    id: PosMenuId
    name: string
    icon: React.ReactNode
  }[]
  activeId: PosMenuId
  onSelect: (id: PosMenuId) => void
}) {
  return (
    <SidebarGroup className="group-data-[collapsible=icon]:hidden">
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarMenu>
        {items.map((item) => (
          <SidebarMenuItem key={item.id}>
            <SidebarMenuButton
              tooltip={item.name}
              isActive={activeId === item.id}
              onClick={() => onSelect(item.id)}
            >
              {item.icon}
              <span>{item.name}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  )
}
