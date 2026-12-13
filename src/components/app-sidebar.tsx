import * as React from "react"

import { NavDocuments } from "@/components/nav-documents"
import { NavMain } from "@/components/nav-main"
import { NavSecondary } from "@/components/nav-secondary"
import { NavUser } from "@/components/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { type PosMenuId } from "@/lib/pos-menu"
import {
  ArrowLeftRightIcon,
  BoxesIcon,
  ClockIcon,
  FileChartColumnIcon,
  LayoutDashboardIcon,
  PackageIcon,
  PrinterIcon,
  ReceiptTextIcon,
  RefreshCwIcon,
  Settings2Icon,
  ShieldCheckIcon,
  ShoppingCartIcon,
  StoreIcon,
} from "lucide-react"

const posMenuData = {
  user: {
    name: "Kasir Utama",
    role: "Admin • Shift Belum Dibuka",
    avatar: "",
  },
  navMain: [
    {
      id: "dashboard" as PosMenuId,
      title: "Dashboard",
      icon: <LayoutDashboardIcon />,
    },
    {
      id: "kasir" as PosMenuId,
      title: "Kasir (POS)",
      icon: <ShoppingCartIcon />,
    },
    {
      id: "transaksi" as PosMenuId,
      title: "Hold Bill & Retur",
      icon: <ReceiptTextIcon />,
    },
    {
      id: "katalog" as PosMenuId,
      title: "Katalog Produk",
      icon: <PackageIcon />,
    },
    {
      id: "stok" as PosMenuId,
      title: "Stok Lokal",
      icon: <BoxesIcon />,
    },
    {
      id: "mutasi" as PosMenuId,
      title: "Mutasi Stok",
      icon: <ArrowLeftRightIcon />,
    },
  ],
  operasional: [
    {
      id: "shift" as PosMenuId,
      name: "Shift Kasir",
      icon: <ClockIcon />,
    },
    {
      id: "laporan" as PosMenuId,
      name: "Laporan & Ekspor",
      icon: <FileChartColumnIcon />,
    },
    {
      id: "sync" as PosMenuId,
      name: "Antrean Sync",
      icon: <RefreshCwIcon />,
    },
  ],
  navSecondary: [
    {
      id: "perangkat" as PosMenuId,
      title: "Perangkat Keras",
      icon: <PrinterIcon />,
    },
    {
      id: "pengguna" as PosMenuId,
      title: "Hak Akses & Pengguna",
      icon: <ShieldCheckIcon />,
    },
    {
      id: "pengaturan" as PosMenuId,
      title: "Pengaturan Toko",
      icon: <Settings2Icon />,
    },
  ],
}

export function AppSidebar({
  activeId,
  onSelect,
  ...props
}: Omit<React.ComponentProps<typeof Sidebar>, "onSelect"> & {
  activeId: PosMenuId
  onSelect: (id: PosMenuId) => void
}) {
  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              className="data-[slot=sidebar-menu-button]:p-1.5!"
              onClick={() => onSelect("dashboard")}
            >
              <StoreIcon className="size-5!" />
              <div className="flex flex-col text-left leading-tight">
                <span className="text-base font-semibold">Tauri POS</span>
                <span className="text-[11px] text-muted-foreground">
                  Offline-First Point of Sale
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain
          items={posMenuData.navMain}
          activeId={activeId}
          onSelect={onSelect}
        />
        <NavDocuments
          label="Operasional & Laporan"
          items={posMenuData.operasional}
          activeId={activeId}
          onSelect={onSelect}
        />
        <NavSecondary
          label="Sistem & Perangkat"
          items={posMenuData.navSecondary}
          activeId={activeId}
          onSelect={onSelect}
          className="mt-auto"
        />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={posMenuData.user} onSelect={onSelect} />
      </SidebarFooter>
    </Sidebar>
  )
}
