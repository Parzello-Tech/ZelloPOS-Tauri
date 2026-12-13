"use client"

import * as React from "react"

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { type PosMenuId } from "@/lib/pos-menu"

export function NavSecondary({
  label = "Sistem & Perangkat",
  items,
  activeId,
  onSelect,
  ...props
}: {
  label?: string
  items: {
    id: PosMenuId
    title: string
    icon: React.ReactNode
  }[]
  activeId: PosMenuId
  onSelect: (id: PosMenuId) => void
} & Omit<React.ComponentPropsWithoutRef<typeof SidebarGroup>, "onSelect">) {
  return (
    <SidebarGroup {...props}>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarGroupContent>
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
