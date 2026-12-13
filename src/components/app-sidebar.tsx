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
  useSidebar,
} from "@/components/ui/sidebar"
import { type PosMenuId } from "@/lib/pos-menu"
import {
  ArrowLeftRightIcon,
  BoxesIcon,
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
    role: "Admin • Kasir",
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
  const { isMobile, setOpenMobile } = useSidebar()

  const handleSelect = React.useCallback(
    (id: PosMenuId) => {
      onSelect(id)
      if (isMobile) {
        setOpenMobile(false)
      }
    },
    [isMobile, onSelect, setOpenMobile]
  )

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              className="data-[slot=sidebar-menu-button]:p-1.5!"
              onClick={() => handleSelect("dashboard")}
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
          onSelect={handleSelect}
        />
        <NavDocuments
          label="Operasional & Laporan"
          items={posMenuData.operasional}
          activeId={activeId}
          onSelect={handleSelect}
        />
        <NavSecondary
          label="Sistem & Perangkat"
          items={posMenuData.navSecondary}
          activeId={activeId}
          onSelect={handleSelect}
          className="mt-auto"
        />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={posMenuData.user} onSelect={handleSelect} />
      </SidebarFooter>
    </Sidebar>
  )
}
