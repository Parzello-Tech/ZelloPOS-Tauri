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
import {
  getStoreSubscriptionSummary,
  type SubscriptionStatusSummary,
} from "@/lib/pos-subscription"
import { useI18n } from "@/hooks/use-app-lang"
import { type PosMenuId } from "@/lib/pos-menu"
import { getSupabaseClient } from "@/lib/supabase-client"
import { CachedImage } from "@/components/cached-image"
import { ProBadge } from "@/components/pos-pro-gate"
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
  DownloadCloudIcon,
  HistoryIcon,
  HomeIcon,
  LanguagesIcon,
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
  labelId: string
  labelEn: string
  icon: React.ComponentType<{ className?: string }>
  matchActive?: boolean
}

interface DrawerNavGroup {
  titleId: string
  titleEn: string
  items: DrawerNavItem[]
}

const DRAWER_GROUPS: DrawerNavGroup[] = [
  {
    titleId: "Utama",
    titleEn: "Main",
    items: [
      {
        id: "halaman-utama",
        target: "dashboard",
        labelId: "Halaman Utama",
        labelEn: "Home",
        icon: HomeIcon,
        matchActive: true,
      },
      {
        id: "riwayat-transaksi",
        target: "transaksi",
        labelId: "Riwayat Transaksi",
        labelEn: "Transaction History",
        icon: HistoryIcon,
        matchActive: true,
      },
    ],
  },
  {
    titleId: "Katalog & Stok",
    titleEn: "Catalog & Stock",
    items: [
      {
        id: "daftar-produk",
        target: "katalog",
        labelId: "Daftar Produk",
        labelEn: "Product List",
        icon: BoxIcon,
        matchActive: true,
      },
      {
        id: "kategori",
        target: "katalog",
        labelId: "Kategori",
        labelEn: "Categories",
        icon: LayoutGridIcon,
      },
      {
        id: "kelola-stok",
        target: "stok",
        labelId: "Kelola Stok",
        labelEn: "Manage Stock",
        icon: BoxesIcon,
        matchActive: true,
      },
      {
        id: "riwayat-stok",
        target: "mutasi",
        labelId: "Riwayat Stok",
        labelEn: "Stock History",
        icon: HistoryIcon,
        matchActive: true,
      },
    ],
  },
  {
    titleId: "Analitik & Keuangan",
    titleEn: "Analytics & Finance",
    items: [
      {
        id: "laba-hpp",
        target: "laporan",
        labelId: "Laba & HPP Toko",
        labelEn: "Profit & COGS",
        icon: CalculatorIcon,
        matchActive: true,
      },
    ],
  },
  {
    titleId: "Operasional & Perangkat",
    titleEn: "Operations & Devices",
    items: [
      {
        id: "cetak-struk",
        target: "perangkat",
        labelId: "Cetak & Struk",
        labelEn: "Printer & Receipt",
        icon: PrinterIcon,
        matchActive: true,
      },
      {
        id: "kustomisasi-struk",
        target: "struk",
        labelId: "Kustomisasi Struk",
        labelEn: "Customize Receipt",
        icon: ReceiptTextIcon,
        matchActive: true,
      },
      {
        id: "manajemen-karyawan",
        target: "pengguna",
        labelId: "Manajemen Karyawan",
        labelEn: "Staff Management",
        icon: UsersIcon,
        matchActive: true,
      },
      {
        id: "antrean-sync",
        target: "sync",
        labelId: "Antrean Sync",
        labelEn: "Sync Queue",
        icon: RefreshCwIcon,
        matchActive: true,
      },
      {
        id: "pengaturan-toko",
        target: "pengaturan",
        labelId: "Pengaturan Toko",
        labelEn: "Store Settings",
        icon: Settings2Icon,
        matchActive: true,
      },
      {
        id: "menu-lainnya",
        target: "menu",
        labelId: "Menu",
        labelEn: "Menu",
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

function OutletSubscriptionBadge({
  summary,
  t,
}: {
  summary: SubscriptionStatusSummary
  t: (idText: string, enText: string) => string
}) {
  if (summary.isTrial && !summary.isExpired) {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide text-amber-800 uppercase dark:bg-amber-500/20 dark:text-amber-300">
        Trial
      </span>
    )
  }
  if (summary.inGracePeriod) {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide text-amber-800 uppercase dark:bg-amber-500/20 dark:text-amber-300">
        {t("Tenggang", "Grace")}
      </span>
    )
  }
  if (summary.isPro && !summary.isExpired) {
    return (
      <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#131C26] px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide text-[#A3E60D] uppercase ring-1 ring-[#A3E60D]/40">
        <CrownIcon className="size-2.5 shrink-0 stroke-[2.2]" />
        <span>Pro</span>
      </span>
    )
  }
  if (summary.isExpired) {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full bg-red-100 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide text-red-700 uppercase dark:bg-red-500/20 dark:text-red-300">
        {t("Berakhir", "Expired")}
      </span>
    )
  }
  return (
    <span className="inline-flex shrink-0 items-center rounded-full bg-neutral-100 px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-neutral-500 uppercase dark:bg-muted dark:text-muted-foreground">
      Free
    </span>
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
  canAccess,
  isProLocked,
  onOpenProducts,
  onOpenCategories,
  onOpenSelectStore,
  onSwitchStore,
  onLogout,
  appVersion = "2.0.0",
  isDesktopUpdaterAvailable = false,
  isCheckingUpdate = false,
  onCheckForUpdate,
  ...props
}: Omit<React.ComponentProps<typeof Sidebar>, "onSelect"> & {
  activeId: PosMenuId
  onSelect: (id: PosMenuId) => void
  storeId?: string | null
  storeName?: string
  catalogSubPage?: "list" | "product-form" | "categories"
  canAccess?: (id: PosMenuId) => boolean
  isProLocked?: (id: PosMenuId) => boolean
  onOpenProducts?: () => void
  onOpenCategories?: () => void
  onOpenSelectStore?: () => void
  onSwitchStore?: (outlet: PosOutletItem) => void
  onLogout?: () => void
  appVersion?: string
  isDesktopUpdaterAvailable?: boolean
  isCheckingUpdate?: boolean
  onCheckForUpdate?: () => void
}) {
  const allowMenu = React.useCallback(
    (id: PosMenuId) => (canAccess ? canAccess(id) : true),
    [canAccess]
  )
  const { isMobile, setOpenMobile } = useSidebar()
  const { lang, setLang, t } = useI18n()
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
  const subPlanName = activeSub?.plan?.name ?? t("Kelola Langganan", "Manage Subscription")
  const subStatusLabel =
    (activeSub?.status ?? "").toLowerCase() === "active"
      ? t("Aktif", "Active")
      : (activeSub?.status ?? "").toLowerCase() === "trial"
        ? "Trial"
        : (activeSub?.status ?? "").toLowerCase() === "expired"
          ? t("Berakhir", "Expired")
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
        subtitle:
          o.role === "OWNER"
            ? t("Owner • Outlet", "Owner • Outlet")
            : t("Karyawan • Outlet", "Staff • Outlet"),
        logoUrl: o.logoUrl ?? null,
        role: o.role,
        subSummary: getStoreSubscriptionSummary(o.id),
        isMain: o.name === selectedOutlet,
      }))
    }
    return [
      {
        id: "main",
        name: primaryOutlet,
        subtitle: t("Owner • Aktif", "Owner • Active"),
        logoUrl: null,
        role: "OWNER" as const,
        subSummary: getStoreSubscriptionSummary(storeId),
        isMain: true,
      },
    ]
  }, [storedOutlets, primaryOutlet, selectedOutlet, storeId, t])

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
      toast.success(t(`Beralih ke outlet ${name}`, `Switched to outlet ${name}`))
      if (isMobile) {
        setOpenMobile(false)
      }
    },
    [isMobile, onSwitchStore, setOpenMobile, storedOutlets, t]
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
                {t("Tap untuk ganti outlet", "Tap to switch outlet")}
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
                <span>{t("Pilih Outlet", "Select Outlet")}</span>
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
                          "bg-[#F2F9E4] text-neutral-950 focus:bg-[#ECF7D7] dark:bg-primary/15 dark:text-foreground dark:focus:bg-primary/25"
                      )}
                    >
                      <OutletDropdownAvatar
                        name={outlet.name}
                        logoUrl={outlet.logoUrl}
                        isSelected={isSelected}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-[13.5px] font-bold leading-tight">
                            {outlet.name}
                          </span>
                          <OutletSubscriptionBadge
                            summary={outlet.subSummary}
                            t={t}
                          />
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
              className="rounded-xl px-2.5 py-2.5 text-[13px] font-bold text-[#6FA800] hover:bg-[#F2F9E4] focus:bg-[#F2F9E4] focus:text-[#558200] dark:text-lime-400 dark:hover:bg-lime-500/15 dark:focus:bg-lime-500/15 dark:focus:text-lime-300"
            >
              <StoreIcon className="size-4 shrink-0" />
              <span>{t("Kelola & Pilih Toko", "Manage & Switch Store")}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarHeader>

      {/* Content */}
      <SidebarContent className="bg-white px-4 py-4 dark:bg-sidebar">
        {/* Special CTA: Buka Kasir (POS) */}
        {allowMenu("kasir") && (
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
              {t("Kasir (POS)", "Cashier (POS)")}
            </span>
            <p className="truncate text-[11px] font-medium text-neutral-500 dark:text-muted-foreground">
              {activeId === "kasir"
                ? t("Aktif sekarang", "Active now")
                : t("Mulai transaksi baru", "Start new transaction")}
            </p>
          </div>
          <ArrowRightIcon className="size-4 shrink-0 text-[#6FA800] stroke-[2.1] transition-transform group-hover:translate-x-0.5 dark:text-lime-400" />
        </button>
        )}

        {/* Grouped Navigation */}
        <div className="flex flex-col gap-6 pb-4">
          {DRAWER_GROUPS.map((group) => {
            const visibleItems = group.items.filter((item) =>
              allowMenu(item.target)
            )
            if (visibleItems.length === 0) return null
            return (
            <div key={group.titleId} className="space-y-1.5">
              <h3 className="px-2 pb-1 text-[11px] font-bold tracking-[0.14em] text-neutral-400 uppercase dark:text-muted-foreground">
                {t(group.titleId, group.titleEn)}
              </h3>
              <ul className="flex flex-col gap-0.5">
                {visibleItems.map((item) => {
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
                        <span className="flex-1 truncate text-[15px] font-bold tracking-tight">
                          {t(item.labelId, item.labelEn)}
                        </span>
                        {isProLocked?.(item.target) && <ProBadge />}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
            )
          })}

          {/* Theme Mode Toggle (Terang / Gelap) & Language Toggle */}
          <div className="space-y-4 border-t border-neutral-100 pt-4 dark:border-border">
            <div>
              <div className="mb-2 flex items-center justify-between px-2">
                <span className="text-[11px] font-bold tracking-[0.14em] text-neutral-400 uppercase dark:text-muted-foreground">
                  {t("Tampilan", "Appearance")}
                </span>
                <span className="text-[11px] font-semibold text-neutral-500 dark:text-muted-foreground">
                  {isDark
                    ? t("Mode Gelap", "Dark Mode")
                    : t("Mode Terang", "Light Mode")}
                </span>
              </div>
              <div
                role="group"
                aria-label={t("Pilih tema tampilan", "Choose appearance theme")}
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
                  <span>{t("Terang", "Light")}</span>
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
                  <span>{t("Gelap", "Dark")}</span>
                </button>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between px-2">
                <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-[0.14em] text-neutral-400 uppercase dark:text-muted-foreground">
                  <LanguagesIcon className="size-3.5" />
                  {t("Bahasa", "Language")}
                </span>
                <span className="text-[11px] font-semibold text-neutral-500 dark:text-muted-foreground">
                  {lang === "ID" ? "Indonesia" : "English"}
                </span>
              </div>
              <div
                role="group"
                aria-label={t("Pilih bahasa aplikasi", "Choose app language")}
                className="grid grid-cols-2 gap-1 rounded-[14px] bg-[#EEF1F4] p-1 dark:bg-muted"
              >
                <button
                  type="button"
                  aria-pressed={lang === "ID"}
                  onClick={() => setLang("ID")}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-[10px] px-3 py-2 text-[13px] font-bold transition-all active:scale-[0.98]",
                    lang === "ID"
                      ? "bg-white text-neutral-950 shadow-xs dark:bg-[#131C26] dark:text-[#9DE100] dark:ring-1 dark:ring-[#9DE100]/35"
                      : "text-neutral-500 hover:text-neutral-900 dark:text-muted-foreground dark:hover:text-foreground"
                  )}
                >
                  <span>Indonesia</span>
                </button>
                <button
                  type="button"
                  aria-pressed={lang === "EN"}
                  onClick={() => setLang("EN")}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-[10px] px-3 py-2 text-[13px] font-bold transition-all active:scale-[0.98]",
                    lang === "EN"
                      ? "bg-white text-neutral-950 shadow-xs dark:bg-[#131C26] dark:text-[#9DE100] dark:ring-1 dark:ring-[#9DE100]/35"
                      : "text-neutral-500 hover:text-neutral-900 dark:text-muted-foreground dark:hover:text-foreground"
                  )}
                >
                  <span>English</span>
                </button>
              </div>
            </div>

            {isDesktopUpdaterAvailable && onCheckForUpdate && (
              <div className="mt-3 border-t border-neutral-200/70 pt-3 dark:border-border">
                <button
                  type="button"
                  disabled={isCheckingUpdate}
                  onClick={() => {
                    onCheckForUpdate()
                    if (isMobile) setOpenMobile(false)
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[12px] bg-white px-3 py-2 text-left text-[13px] font-bold text-neutral-800 shadow-xs ring-1 ring-black/[0.04] transition-all hover:bg-neutral-50 active:scale-[0.98] disabled:opacity-60 dark:bg-card dark:text-foreground dark:ring-white/10 dark:hover:bg-accent"
                >
                  {isCheckingUpdate ? (
                    <RefreshCwIcon className="size-4 shrink-0 animate-spin text-[#7BC100]" />
                  ) : (
                    <DownloadCloudIcon className="size-4 shrink-0 text-[#7BC100]" />
                  )}
                  <span className="min-w-0 flex-1 truncate">
                    {isCheckingUpdate
                      ? t("Memeriksa...", "Checking...")
                      : t("Cek Pembaruan", "Check for Updates")}
                  </span>
                  <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold text-neutral-500 dark:bg-muted dark:text-muted-foreground">
                    v{appVersion}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Subscription Promo Banner */}
          {allowMenu("langganan") && (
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
                {t(
                  "Kelola paket & fitur langganan",
                  "Manage plan & subscription features"
                )}
              </p>
            </div>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/80 transition-transform group-hover:translate-x-0.5">
              <ChevronRightIcon className="size-4 stroke-[2.2]" />
            </span>
          </button>
          )}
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
                  {activeOutletObj?.role === "KARYAWAN"
                    ? t("Karyawan", "Staff")
                    : "Owner"}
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
                toast.info(
                  t(
                    "Keluar akun belum dihubungkan ke autentikasi.",
                    "Sign out is not connected to authentication yet."
                  )
                )
              }
            }}
            aria-label={t("Keluar akun", "Sign out")}
            className="flex size-9 shrink-0 items-center justify-center rounded-xl text-[#EF4444] transition-colors hover:bg-red-50 active:scale-95 dark:hover:bg-red-500/10"
          >
            <LogOutIcon className="size-5 stroke-[1.9]" />
          </button>
        </div>
      </SidebarFooter>
    </Sidebar>
  )
}
