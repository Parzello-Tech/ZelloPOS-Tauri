import * as React from "react"
import { useTheme } from "next-themes"
import { toast } from "sonner"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  useSidebar,
} from "@/components/ui/sidebar"
import { localDb } from "@/lib/local-db-store"
import { type PosMenuId } from "@/lib/pos-menu"
import { getSupabaseClient } from "@/lib/supabase-client"
import { CachedImage } from "@/components/cached-image"
import { listMyStores } from "@/lib/supabase-auth"
import { type PosOutletItem } from "@/components/pos-select-store-view"
import { cn } from "@/lib/utils"
import {
  ArrowRightIcon,
  BoxesIcon,
  BoxIcon,
  CalculatorIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CrownIcon,
  HistoryIcon,
  HomeIcon,
  LayoutGridIcon,
  LogOutIcon,
  MenuIcon,
  MoonIcon,
  PrinterIcon,
  ReceiptTextIcon,
  RefreshCwIcon,
  Settings2Icon,
  ShoppingCartIcon,
  StoreIcon,
  SunIcon,
  UsersIcon,
} from "lucide-react"

interface DrawerNavItem {
  id: string
  target: PosMenuId
  label: string
  icon: React.ComponentType<{ className?: string }>
  matchActive?: boolean
}

interface DrawerNavGroup {
  title: string
  items: DrawerNavItem[]
}

const DRAWER_GROUPS: DrawerNavGroup[] = [
  {
    title: "Utama",
    items: [
      {
        id: "halaman-utama",
        target: "dashboard",
        label: "Halaman Utama",
        icon: HomeIcon,
        matchActive: true,
      },
      {
        id: "riwayat-transaksi",
        target: "transaksi",
        label: "Riwayat Transaksi",
        icon: HistoryIcon,
        matchActive: true,
      },
    ],
  },
  {
    title: "Katalog & Stok",
    items: [
      {
        id: "daftar-produk",
        target: "katalog",
        label: "Daftar Produk",
        icon: BoxIcon,
        matchActive: true,
      },
      {
        id: "kategori",
        target: "katalog",
        label: "Kategori",
        icon: LayoutGridIcon,
      },
      {
        id: "kelola-stok",
        target: "stok",
        label: "Kelola Stok",
        icon: BoxesIcon,
        matchActive: true,
      },
      {
        id: "riwayat-stok",
        target: "mutasi",
        label: "Riwayat Stok",
        icon: HistoryIcon,
        matchActive: true,
      },
    ],
  },
  {
    title: "Analitik & Keuangan",
    items: [
      {
        id: "laba-hpp",
        target: "laporan",
        label: "Laba & HPP Toko",
        icon: CalculatorIcon,
        matchActive: true,
      },
    ],
  },
  {
    title: "Operasional & Perangkat",
    items: [
      {
        id: "cetak-struk",
        target: "perangkat",
        label: "Cetak & Struk",
        icon: PrinterIcon,
        matchActive: true,
      },
      {
        id: "kustomisasi-struk",
        target: "struk",
        label: "Kustomisasi Struk",
        icon: ReceiptTextIcon,
        matchActive: true,
      },
      {
        id: "manajemen-karyawan",
        target: "pengguna",
        label: "Manajemen Karyawan",
        icon: UsersIcon,
        matchActive: true,
      },
      {
        id: "antrean-sync",
        target: "sync",
        label: "Antrean Sync",
        icon: RefreshCwIcon,
        matchActive: true,
      },
      {
        id: "pengaturan-toko",
        target: "pengaturan",
        label: "Pengaturan Toko",
        icon: Settings2Icon,
        matchActive: true,
      },
      {
        id: "menu-lainnya",
        target: "menu",
        label: "Menu",
        icon: MenuIcon,
        matchActive: true,
      },
    ],
  },
]

function OutletLogoMark() {
  return (
    <div className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-[#9DE100] text-[#0E141B] shadow-xs">
      <StoreIcon className="size-5.5 stroke-[2.2]" />
    </div>
  )
}

function OutletDropdownAvatar({
  name,
  logoUrl,
  isSelected,
}: {
  name: string
  logoUrl?: string | null
  isSelected: boolean
}) {
  const [imgError, setImgError] = React.useState(false)

  if (logoUrl && !imgError) {
    return (
      <CachedImage
        src={logoUrl}
        alt={name}
        loading="eager"
        onError={() => setImgError(true)}
        className="size-8 shrink-0 rounded-xl border border-neutral-100 object-cover dark:border-border"
      />
    )
  }

  return (
    <div
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-xl",
        isSelected
          ? "bg-[#9DE100] text-[#0E141B]"
          : "bg-neutral-100 text-neutral-500 dark:bg-muted dark:text-muted-foreground"
      )}
    >
      <StoreIcon className="size-4 stroke-[2]" />
    </div>
  )
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "US"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

export function AppSidebar({
  activeId,
  onSelect,
  storeId,
  storeName,
  catalogSubPage = "list",
  onOpenProducts,
  onOpenCategories,
  onOpenSelectStore,
  onSwitchStore,
  onLogout,
  ...props
}: Omit<React.ComponentProps<typeof Sidebar>, "onSelect"> & {
  activeId: PosMenuId
  onSelect: (id: PosMenuId) => void
  storeId?: string | null
  storeName?: string
  catalogSubPage?: "list" | "product-form" | "categories"
  onOpenProducts?: () => void
  onOpenCategories?: () => void
  onOpenSelectStore?: () => void
  onSwitchStore?: (outlet: PosOutletItem) => void
  onLogout?: () => void
}) {
  const { isMobile, setOpenMobile } = useSidebar()
  const { resolvedTheme, setTheme } = useTheme()
  const [themeMounted, setThemeMounted] = React.useState(false)
  React.useEffect(() => {
    setThemeMounted(true)
  }, [])
  const isDark = themeMounted ? resolvedTheme === "dark" : false
  const primaryOutlet = storeName?.trim() || "ZelloPOS"
  const activeSub = React.useMemo(() => {
    if (!storeId) return null
    return localDb.readStoreScopedJson<{
      status?: string
      plan?: { name?: string } | null
    }>("db_subscription", storeId)
  }, [storeId])
  const subPlanName = activeSub?.plan?.name ?? "Kelola Langganan"
  const subStatusLabel =
    (activeSub?.status ?? "").toLowerCase() === "active"
      ? "Aktif"
      : (activeSub?.status ?? "").toLowerCase() === "trial"
        ? "Trial"
        : (activeSub?.status ?? "").toLowerCase() === "expired"
          ? "Berakhir"
          : null
  const [selectedOutlet, setSelectedOutlet] = React.useState(() => {
    try {
      const saved = localStorage.getItem("tauri-pos-active-outlet")
      if (saved) return saved
    } catch {
      // Abaikan error pembacaan localStorage
    }
    return primaryOutlet
  })
  const [storedOutlets, setStoredOutlets] = React.useState<PosOutletItem[]>(() => {
    try {
      const saved = localStorage.getItem("tauri-pos-outlets")
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) return parsed
      }
    } catch {
      // Abaikan error localStorage
    }
    return []
  })
  const [userImgError, setUserImgError] = React.useState(false)
  const [currentUser, setCurrentUser] = React.useState<{
    name: string
    email: string
    avatarUrl: string | null
  }>(() => {
    let fallbackEmail = ""
    try {
      fallbackEmail = localStorage.getItem("tauri-pos-auth-email") ?? ""
    } catch {
      // Abaikan error localStorage
    }
    return {
      name: fallbackEmail ? fallbackEmail.split("@")[0] : "Pengguna",
      email: fallbackEmail || "-",
      avatarUrl: null,
    }
  })

  // Muat outlet asli & user aktif dari Supabase
  React.useEffect(() => {
    let cancelled = false
    void listMyStores()
      .then((rows) => {
        if (!cancelled && rows.length > 0) {
          setStoredOutlets(rows)
          try {
            localStorage.setItem("tauri-pos-outlets", JSON.stringify(rows))
          } catch {
            // Abaikan error localStorage
          }
        }
      })
      .catch(() => undefined)

    const supabase = getSupabaseClient()
    if (supabase) {
      void supabase.auth.getUser().then(({ data }) => {
        if (cancelled || !data.user) return
        const u = data.user
        const email = u.email ?? ""
        const meta = u.user_metadata ?? {}
        const name =
          (typeof meta.full_name === "string" && meta.full_name.trim()) ||
          (typeof meta.name === "string" && meta.name.trim()) ||
          (email ? email.split("@")[0] : "Pengguna")
        const avatarUrl =
          typeof meta.avatar_url === "string"
            ? meta.avatar_url
            : typeof meta.picture === "string"
              ? meta.picture
              : null
        setUserImgError(false)
        setCurrentUser({ name, email, avatarUrl })
      })
    }

    return () => {
      cancelled = true
    }
  }, [])

  const outlets = React.useMemo(() => {
    if (storedOutlets.length > 0) {
      return storedOutlets.map((o) => ({
        id: o.id,
        name: o.name,
        subtitle: o.role === "OWNER" ? "Owner • Outlet" : "Karyawan • Outlet",
        logoUrl: o.logoUrl ?? null,
        role: o.role,
        isMain: o.name === selectedOutlet,
      }))
    }
    return [
      {
        id: "main",
        name: primaryOutlet,
        subtitle: "Owner • Aktif",
        logoUrl: null,
        role: "OWNER" as const,
        isMain: true,
      },
    ]
  }, [storedOutlets, primaryOutlet, selectedOutlet])

  const activeOutletObj = React.useMemo(
    () => outlets.find((o) => o.name === selectedOutlet) ?? outlets[0],
    [outlets, selectedOutlet]
  )

  React.useEffect(() => {
    if (!outlets.some((outlet) => outlet.name === selectedOutlet)) {
      setSelectedOutlet(primaryOutlet)
    }
  }, [outlets, primaryOutlet, selectedOutlet])

  const handleSelectOutlet = React.useCallback(
    (name: string) => {
      setSelectedOutlet(name)
      const target = storedOutlets.find((o) => o.name === name)
      try {
        localStorage.setItem("tauri-pos-active-outlet", name)
        if (target) {
          localStorage.setItem("tauri-pos-selected-store-id", target.id)
        }
      } catch {
        // Abaikan error penyimpanan localStorage
      }
      if (target && onSwitchStore) {
        onSwitchStore(target)
      }
      toast.success(`Beralih ke outlet ${name}`)
      if (isMobile) {
        setOpenMobile(false)
      }
    },
    [isMobile, onSwitchStore, setOpenMobile, storedOutlets]
  )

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
    <Sidebar
      collapsible="offcanvas"
      className="[&_[data-slot=sidebar-inner]]:bg-white dark:[&_[data-slot=sidebar-inner]]:bg-sidebar"
      {...props}
    >
      {/* Header Outlet Switcher */}
      <SidebarHeader className="border-b border-neutral-100 bg-white px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-3.5 dark:border-border dark:bg-sidebar">
        <DropdownMenu>
          <DropdownMenuTrigger className="flex w-full items-center gap-3 rounded-2xl p-1 text-left outline-none transition-colors hover:bg-neutral-50 active:scale-[0.99] dark:hover:bg-accent">
            {activeOutletObj?.logoUrl ? (
              <CachedImage
                src={activeOutletObj.logoUrl}
                alt={activeOutletObj.name}
                loading="eager"
                className="size-11 shrink-0 rounded-[14px] border border-neutral-100 object-cover shadow-xs dark:border-border"
              />
            ) : (
              <OutletLogoMark />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[16px] font-extrabold leading-tight tracking-tight text-neutral-950 dark:text-foreground">
                {selectedOutlet}
              </p>
              <p className="mt-0.5 truncate text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                Tap untuk ganti outlet
              </p>
            </div>
            <ChevronDownIcon className="size-4 shrink-0 text-neutral-400" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            sideOffset={8}
            className="w-[256px] rounded-2xl border border-neutral-100 p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.12)] dark:border-border"
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="flex items-center justify-between px-2.5 py-1.5 text-[11px] font-bold tracking-[0.1em] text-neutral-400 uppercase dark:text-muted-foreground">
                <span>Pilih Outlet</span>
                <span className="rounded-full bg-[#EEF9CE] px-1.5 py-0.5 text-[10px] font-bold text-[#3F6212] dark:bg-lime-500/20 dark:text-lime-300">
                  {outlets.length}
                </span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <div className="space-y-0.5 py-0.5">
                {outlets.map((outlet) => {
                  const isSelected = selectedOutlet === outlet.name
                  return (
                    <DropdownMenuItem
                      key={outlet.id}
                      onClick={() => handleSelectOutlet(outlet.name)}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl px-2.5 py-2.5 transition-colors",
                        isSelected &&
                          "bg-[#F2F9E4] text-neutral-950 focus:bg-[#ECF7D7] dark:bg-primary/15 dark:text-foreground"
                      )}
                    >
                      <OutletDropdownAvatar
                        name={outlet.name}
                        logoUrl={outlet.logoUrl}
                        isSelected={isSelected}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13.5px] font-bold leading-tight">
                          {outlet.name}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-neutral-500 dark:text-muted-foreground">
                          <span
                            className={cn(
                              "size-1.5 shrink-0 rounded-full",
                              isSelected ? "bg-[#7BC100]" : "bg-neutral-300"
                            )}
                          />
                          <span className="truncate">{outlet.subtitle}</span>
                        </div>
                      </div>
                      {isSelected && (
                        <CheckIcon className="size-4 shrink-0 text-[#6FA800] stroke-[2.5]" />
                      )}
                    </DropdownMenuItem>
                  )
                })}
              </div>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => {
                if (onOpenSelectStore) {
                  onOpenSelectStore()
                  if (isMobile) setOpenMobile(false)
                } else {
                  handleSelect("pengaturan")
                }
              }}
              className="rounded-xl px-2.5 py-2.5 text-[13px] font-bold text-[#6FA800] focus:bg-[#F2F9E4] dark:text-lime-400"
            >
              <StoreIcon className="size-4 shrink-0" />
              <span>Kelola &amp; Pilih Toko</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarHeader>

      {/* Content */}
      <SidebarContent className="bg-white px-4 py-4 dark:bg-sidebar">
        {/* Special CTA: Buka Kasir (POS) */}
        <button
          type="button"
          onClick={() => handleSelect("kasir")}
          aria-current={activeId === "kasir" ? "page" : undefined}
          className={cn(
            "group mb-5 flex w-full items-center gap-3 rounded-[16px] border px-3 py-2.5 text-left transition-colors active:scale-[0.985]",
            activeId === "kasir"
              ? "border-[#A3E60D] bg-[#EAF8C7] text-neutral-950 dark:border-lime-500/50 dark:bg-lime-500/20 dark:text-foreground"
              : "border-[#D7F09A] bg-[#F6FDEA] text-neutral-950 hover:bg-[#EFFAD9] dark:border-lime-500/30 dark:bg-lime-500/10 dark:text-foreground"
          )}
        >
          <div className="flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-[#A3E60D] text-neutral-950">
            <ShoppingCartIcon className="size-4.5 stroke-[2.1]" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="block truncate text-[14.5px] font-bold tracking-tight">
              Kasir (POS)
            </span>
            <p className="truncate text-[11px] font-medium text-neutral-500 dark:text-muted-foreground">
              {activeId === "kasir" ? "Aktif sekarang" : "Mulai transaksi baru"}
            </p>
          </div>
          <ArrowRightIcon className="size-4 shrink-0 text-[#6FA800] stroke-[2.1] transition-transform group-hover:translate-x-0.5 dark:text-lime-400" />
        </button>

        {/* Grouped Navigation */}
        <div className="flex flex-col gap-6 pb-4">
          {DRAWER_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1.5">
              <h3 className="px-2 pb-1 text-[11px] font-bold tracking-[0.14em] text-neutral-400 uppercase dark:text-muted-foreground">
                {group.title}
              </h3>
              <ul className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon
                  const isActive =
                    item.id === "kategori"
                      ? activeId === "katalog" &&
                        catalogSubPage === "categories"
                      : item.id === "daftar-produk"
                        ? activeId === "katalog" &&
                          catalogSubPage !== "categories"
                        : Boolean(item.matchActive) && activeId === item.target
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          if (item.id === "kategori" && onOpenCategories) {
                            onOpenCategories()
                            if (isMobile) setOpenMobile(false)
                          } else if (
                            item.id === "daftar-produk" &&
                            onOpenProducts
                          ) {
                            onOpenProducts()
                            if (isMobile) setOpenMobile(false)
                          } else {
                            handleSelect(item.target)
                          }
                        }}
                        aria-current={isActive ? "page" : undefined}
                        className={cn(
                          "flex w-full items-center gap-3.5 rounded-2xl px-2 py-2.5 text-left transition-colors active:scale-[0.985]",
                          isActive
                            ? "bg-[#F2F9E4] text-neutral-950 dark:bg-primary/15 dark:text-foreground"
                            : "text-neutral-900 hover:bg-neutral-50 dark:text-foreground dark:hover:bg-accent"
                        )}
                      >
                        <Icon
                          className={cn(
                            "size-[20px] shrink-0 stroke-[1.8]",
                            isActive
                              ? "text-[#78B700]"
                              : "text-neutral-400 dark:text-muted-foreground"
                          )}
                        />
                        <span className="truncate text-[15px] font-bold tracking-tight">
                          {item.label}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}

          {/* Theme Mode Toggle (Terang / Gelap) */}
          <div className="border-t border-neutral-100 pt-4 dark:border-border">
            <div className="mb-2 flex items-center justify-between px-2">
              <span className="text-[11px] font-bold tracking-[0.14em] text-neutral-400 uppercase dark:text-muted-foreground">
                Tampilan
              </span>
              <span className="text-[11px] font-semibold text-neutral-500 dark:text-muted-foreground">
                {isDark ? "Mode Gelap" : "Mode Terang"}
              </span>
            </div>
            <div
              role="group"
              aria-label="Pilih tema tampilan"
              className="grid grid-cols-2 gap-1 rounded-[14px] bg-[#EEF1F4] p-1 dark:bg-muted"
            >
              <button
                type="button"
                aria-pressed={!isDark}
                onClick={() => setTheme("light")}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-[10px] px-3 py-2 text-[13px] font-bold transition-all active:scale-[0.98]",
                  !isDark
                    ? "bg-white text-neutral-950 shadow-xs"
                    : "text-neutral-500 hover:text-neutral-900 dark:text-muted-foreground dark:hover:text-foreground"
                )}
              >
                <SunIcon
                  className={cn(
                    "size-4 shrink-0 stroke-[2]",
                    !isDark ? "text-[#78B700]" : "text-current"
                  )}
                />
                <span>Terang</span>
              </button>
              <button
                type="button"
                aria-pressed={isDark}
                onClick={() => setTheme("dark")}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-[10px] px-3 py-2 text-[13px] font-bold transition-all active:scale-[0.98]",
                  isDark
                    ? "bg-[#131C26] text-[#9DE100] shadow-xs ring-1 ring-[#9DE100]/35"
                    : "text-neutral-500 hover:text-neutral-900 dark:text-muted-foreground dark:hover:text-foreground"
                )}
              >
                <MoonIcon
                  className={cn(
                    "size-4 shrink-0 stroke-[2]",
                    isDark ? "text-[#9DE100]" : "text-current"
                  )}
                />
                <span>Gelap</span>
              </button>
            </div>
          </div>

          {/* Subscription Promo Banner */}
          <button
            type="button"
            onClick={() => handleSelect("langganan")}
            className="group flex w-full items-center gap-3 rounded-[20px] bg-[#131C26] p-3.5 text-left shadow-[0_8px_22px_rgba(19,28,38,0.16)] ring-1 ring-[#9DE100]/45 transition-all hover:bg-[#182330] active:scale-[0.985]"
          >
            <div className="flex size-11 shrink-0 items-center justify-center rounded-[14px] border border-[#9DE100]/35 bg-[#1B2734]">
              <CrownIcon className="size-5 text-[#9DE100] stroke-[2]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[14px] font-bold leading-tight text-white">
                  {subPlanName}
                </span>
                {subStatusLabel && (
                  <span className="rounded-full bg-[#9DE100] px-2 py-0.5 text-[9.5px] font-extrabold tracking-wide text-[#0D141C] uppercase">
                    {subStatusLabel}
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-[11.5px] text-neutral-300/80">
                Kelola paket &amp; fitur langganan
              </p>
            </div>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/80 transition-transform group-hover:translate-x-0.5">
              <ChevronRightIcon className="size-4 stroke-[2.2]" />
            </span>
          </button>
        </div>
      </SidebarContent>

      {/* Footer User Profile */}
      <SidebarFooter className="border-t border-neutral-100 bg-white px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] dark:border-border dark:bg-sidebar">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => handleSelect("profil")}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl py-0.5 text-left outline-none transition-colors hover:bg-neutral-50 dark:hover:bg-accent"
          >
            {currentUser.avatarUrl && !userImgError ? (
              <CachedImage
                src={currentUser.avatarUrl}
                alt={currentUser.name}
                loading="eager"
                onError={() => setUserImgError(true)}
                className="size-10 shrink-0 rounded-full object-cover ring-2 ring-neutral-100 dark:ring-white/10"
              />
            ) : (
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-xs font-bold text-white ring-2 ring-neutral-100 dark:bg-neutral-200 dark:text-neutral-950 dark:ring-white/10">
                {getInitials(currentUser.name)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate text-[14px] font-bold text-neutral-950 dark:text-foreground">
                  {currentUser.name}
                </span>
                <span className="shrink-0 rounded-full bg-[#EEF9CE] px-2 py-0.5 text-[10.5px] font-bold text-[#3F6212] dark:bg-lime-500/20 dark:text-lime-300">
                  {activeOutletObj?.role === "KARYAWAN" ? "Karyawan" : "Owner"}
                </span>
              </div>
              <p className="truncate text-[11.5px] text-neutral-500 dark:text-muted-foreground">
                {currentUser.email}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              if (onLogout) {
                onLogout()
                if (isMobile) setOpenMobile(false)
              } else {
                toast.info("Keluar akun belum dihubungkan ke autentikasi.")
              }
            }}
            aria-label="Keluar akun"
            className="flex size-9 shrink-0 items-center justify-center rounded-xl text-[#EF4444] transition-colors hover:bg-red-50 active:scale-95 dark:hover:bg-red-500/10"
          >
            <LogOutIcon className="size-5 stroke-[1.9]" />
          </button>
        </div>
      </SidebarFooter>
    </Sidebar>
  )
}
