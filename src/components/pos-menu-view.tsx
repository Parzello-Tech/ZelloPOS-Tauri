"use client"

import * as React from "react"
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
import { CachedImage } from "@/components/cached-image"
import { ProBadge } from "@/components/pos-pro-gate"
import { LanguageSwitcher } from "@/components/language-switcher"
import { type PosOutletItem } from "@/components/pos-select-store-view"
import { useI18n } from "@/hooks/use-app-lang"
import { listMyStores } from "@/lib/supabase-auth"
import { getSupabaseClient } from "@/lib/supabase-client"
import { type PosMenuId } from "@/lib/pos-menu"
import { cn } from "@/lib/utils"
import {
  ArrowLeftRightIcon,
  BellRingIcon,
  BarChart3Icon,
  CalculatorIcon,
  CheckIcon,
  ChevronRightIcon,
  CircleUserRoundIcon,
  CrownIcon,
  DownloadCloudIcon,
  LanguagesIcon,
  MegaphoneIcon,
  PrinterIcon,
  ReceiptTextIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  StoreIcon,
  UsersIcon,
} from "lucide-react"

interface MenuListItem {
  id: string
  target: PosMenuId
  label: string
  icon: React.ComponentType<{ className?: string }>
  onClick: () => void
}

interface MenuGroupSection {
  title: string
  items: MenuListItem[]
}

function StoreLogoMark({ logoUrl, storeName }: { logoUrl?: string | null; storeName?: string }) {
  const [imgError, setImgError] = React.useState(false)
  if (logoUrl && !imgError) {
    return (
      <CachedImage
        src={logoUrl}
        alt={storeName || "Logo Toko"}
        onError={() => setImgError(true)}
        className="size-10 shrink-0 rounded-[12px] border border-neutral-100 object-cover shadow-xs dark:border-border"
      />
    )
  }
  return (
    <div className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-[#9DE100] text-[#0E141B] shadow-xs">
      <StoreIcon className="size-5 stroke-[2.2]" />
    </div>
  )
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "US"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

export function PosMenuView({
  storeName,
  storeLogoUrl,
  canAccess,
  isProLocked,
  onNavigate,
  onSwitchStore,
  onLogout,
  appVersion = "2.0.0",
  isDesktopUpdaterAvailable = false,
  isCheckingUpdate = false,
  onCheckForUpdate,
}: {
  storeName: string
  storeLogoUrl?: string | null
  canAccess?: (id: PosMenuId) => boolean
  isProLocked?: (id: PosMenuId) => boolean
  onNavigate: (id: PosMenuId) => void
  onSwitchStore?: (outlet: PosOutletItem) => void
  onLogout?: () => void
  appVersion?: string
  isDesktopUpdaterAvailable?: boolean
  isCheckingUpdate?: boolean
  onCheckForUpdate?: () => void
}) {
  const { lang, setLang, t } = useI18n()
  const allowMenu = React.useCallback(
    (id: PosMenuId) => (canAccess ? canAccess(id) : true),
    [canAccess]
  )
  const primaryOutlet = storeName?.trim() || "ZelloPOS"
  const [storedOutlets, setStoredOutlets] = React.useState<PosOutletItem[]>(() => {
    try {
      const saved = localStorage.getItem("tauri-pos-outlets")
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) return parsed
      }
    } catch {
      // Abaikan
    }
    return []
  })
  const [currentUser, setCurrentUser] = React.useState<{
    name: string
    email: string
    avatarUrl: string | null
  }>(() => {
    let fallbackEmail = ""
    try {
      fallbackEmail = localStorage.getItem("tauri-pos-auth-email") ?? ""
    } catch {
      // Abaikan
    }
    return {
      name: fallbackEmail ? fallbackEmail.split("@")[0] : t("Pengguna", "User"),
      email: fallbackEmail || "-",
      avatarUrl: null,
    }
  })

  React.useEffect(() => {
    let cancelled = false
    void listMyStores()
      .then((rows) => {
        if (!cancelled && rows.length > 0) setStoredOutlets(rows)
      })
      .catch(() => undefined)
    const supabase = getSupabaseClient()
    if (supabase) {
      void supabase.auth.getUser().then(({ data }) => {
        if (cancelled || !data.user) return
        const u = data.user
        const email = u.email ?? "-"
        const meta = u.user_metadata ?? {}
        const name =
          (typeof meta.full_name === "string" && meta.full_name.trim()) ||
          (typeof meta.name === "string" && meta.name.trim()) ||
          (email !== "-" ? email.split("@")[0] : "Pengguna")
        const avatarUrl =
          typeof meta.avatar_url === "string"
            ? meta.avatar_url
            : typeof meta.picture === "string"
              ? meta.picture
              : null
        setCurrentUser({ name, email, avatarUrl })
      })
    }
    return () => {
      cancelled = true
    }
  }, [])

  const outlets = React.useMemo(
    () =>
      storedOutlets.length > 0
        ? storedOutlets
        : [
            {
              id: "main",
              name: primaryOutlet,
              role: "OWNER" as const,
              typeLabel: "Outlet",
              logoUrl: storeLogoUrl ?? null,
            },
          ],
    [storedOutlets, primaryOutlet, storeLogoUrl]
  )

  const activeOutletRole =
    outlets.find((o) => o.name === primaryOutlet)?.role ?? "OWNER"

  const handleSelectOutlet = (outlet: PosOutletItem) => {
    if (onSwitchStore && outlet.id !== "main") {
      onSwitchStore(outlet)
    } else {
      try {
        localStorage.setItem("tauri-pos-active-outlet", outlet.name)
      } catch {
        // Abaikan
      }
    }
    toast.success(
      t(`Beralih ke outlet ${outlet.name}`, `Switched to outlet ${outlet.name}`)
    )
  }

  const allSections: MenuGroupSection[] = [
    {
      title: t("Pengaturan Sistem & Akun", "System & Account Settings"),
      items: [
        {
          id: "profil-saya",
          target: "profil",
          label: t("Profil Saya", "My Profile"),
          icon: CircleUserRoundIcon,
          onClick: () => onNavigate("profil"),
        },
        {
          id: "pengaturan-akun",
          target: "akun",
          label: t("Pengaturan Akun", "Account Settings"),
          icon: ShieldCheckIcon,
          onClick: () => onNavigate("akun"),
        },
        {
          id: "pengaturan-aplikasi",
          target: "pengaturan",
          label: t("Pengaturan Aplikasi", "App Settings"),
          icon: SlidersHorizontalIcon,
          onClick: () => onNavigate("pengaturan"),
        },
        {
          id: "sinkronisasi-data",
          target: "sync",
          label: t("Sinkronisasi Data", "Data Sync"),
          icon: RefreshCwIcon,
          onClick: () => onNavigate("sync"),
        },
      ],
    },
    {
      title: t("Pengelolaan Toko", "Store Management"),
      items: [
        {
          id: "informasi-toko",
          target: "pengaturan",
          label: t("Informasi Toko", "Store Information"),
          icon: StoreIcon,
          onClick: () => onNavigate("pengaturan"),
        },
        {
          id: "manajemen-karyawan",
          target: "pengguna",
          label: t("Manajemen Karyawan", "Staff Management"),
          icon: UsersIcon,
          onClick: () => onNavigate("pengguna"),
        },
        {
          id: "kinerja-staf",
          target: "kinerja-staf",
          label: t("Kinerja & Aktivitas Staf", "Staff Performance & Activity"),
          icon: BarChart3Icon,
          onClick: () => onNavigate("kinerja-staf"),
        },
        {
          id: "laba-hpp",
          target: "laporan",
          label: t("Laba & HPP Toko", "Profit & COGS"),
          icon: CalculatorIcon,
          onClick: () => onNavigate("laporan"),
        },
        {
          id: "kelola-langganan",
          target: "langganan",
          label: t("Kelola Langganan", "Manage Subscription"),
          icon: CrownIcon,
          onClick: () => onNavigate("langganan"),
        },
      ],
    },
    {
      title: t("Operasional & Perangkat", "Operations & Devices"),
      items: [
        {
          id: "koneksi-printer",
          target: "perangkat",
          label: t("Koneksi Printer", "Printer Connection"),
          icon: PrinterIcon,
          onClick: () => onNavigate("perangkat"),
        },
        {
          id: "kustomisasi-struk",
          target: "struk",
          label: t("Kustomisasi Struk", "Receipt Customization"),
          icon: ReceiptTextIcon,
          onClick: () => onNavigate("struk"),
        },
        {
          id: "notifikasi-pengingat",
          target: "pengingat",
          label: t("Notifikasi & Pengingat", "Notifications & Reminders"),
          icon: BellRingIcon,
          onClick: () => onNavigate("pengingat"),
        },
        {
          id: "broadcast-notifikasi",
          target: "broadcast",
          label: t("Broadcast Notifikasi", "Broadcast Notification"),
          icon: MegaphoneIcon,
          onClick: () => onNavigate("broadcast"),
        },
      ],
    },
  ]
  const sections: MenuGroupSection[] = allSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => allowMenu(item.target)),
    }))
    .filter((section) => section.items.length > 0)

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 lg:px-6">
      {/* Kartu Profil & Toko Aktif */}
      <div className="overflow-hidden rounded-[24px] border border-neutral-100 bg-white shadow-[0_3px_16px_rgba(0,0,0,0.03)] dark:border-border dark:bg-card">
        {/* Baris Profil */}
        <button
          type="button"
          onClick={() => onNavigate("profil")}
          className="flex w-full items-center gap-4 px-4 py-4 text-left transition-colors hover:bg-neutral-50/70 active:bg-neutral-100/70 dark:hover:bg-accent/50"
        >
          <div className="relative shrink-0">
            {currentUser.avatarUrl ? (
              <CachedImage
                src={currentUser.avatarUrl}
                alt={currentUser.name}
                className="size-16 rounded-full object-cover ring-4 ring-[#F0FAD6] dark:ring-lime-500/20"
              />
            ) : (
              <div className="flex size-16 items-center justify-center rounded-full bg-neutral-900 text-lg font-extrabold text-white ring-4 ring-[#F0FAD6] dark:bg-neutral-200 dark:text-neutral-950 dark:ring-lime-500/20">
                {getInitials(currentUser.name)}
              </div>
            )}
            <span className="absolute right-0.5 bottom-0.5 size-4 rounded-full bg-[#10B981] ring-[3px] ring-white dark:ring-card" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-[18px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                {currentUser.name}
              </p>
              <span className="rounded-full border border-[#D4F08F] bg-[#EEF9CE] px-2.5 py-0.5 text-[10.5px] font-extrabold tracking-wide text-[#4D7C0F] uppercase dark:border-lime-500/30 dark:bg-lime-500/20 dark:text-lime-300">
                {activeOutletRole === "KARYAWAN"
                  ? t("Karyawan", "Staff")
                  : "Owner"}
              </span>
            </div>
            <p className="mt-0.5 truncate text-[13px] font-medium text-neutral-500 dark:text-muted-foreground">
              {currentUser.email}
            </p>
          </div>

          <ChevronRightIcon className="size-5 shrink-0 text-neutral-400" />
        </button>

        {/* Strip Toko Aktif */}
        <div className="flex items-center justify-between gap-3 border-t border-neutral-100 bg-[#F7FBEA] px-4 py-3 dark:border-border dark:bg-lime-500/10">
          <div className="flex min-w-0 items-center gap-3">
            <StoreLogoMark logoUrl={storeLogoUrl} storeName={primaryOutlet} />
            <div className="min-w-0">
              <p className="flex items-center gap-1 text-[11.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                <span>{t("Toko Aktif", "Active Store")}</span>
                <ChevronRightIcon className="size-3" />
              </p>
              <p className="truncate text-[14.5px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                {primaryOutlet}
              </p>
            </div>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger className="flex h-9 shrink-0 items-center gap-1.5 rounded-[12px] border border-neutral-200/80 bg-white px-3.5 text-[13px] font-bold text-[#7BC100] shadow-xs outline-none transition-colors hover:bg-neutral-50 active:scale-95 dark:border-border dark:bg-card dark:text-lime-400">
              <ArrowLeftRightIcon className="size-3.5 stroke-[2.2]" />
              <span>{t("Ganti", "Switch")}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              sideOffset={8}
              className="w-[240px] rounded-2xl border border-neutral-100 p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.12)] dark:border-border"
            >
              <DropdownMenuGroup>
                <DropdownMenuLabel className="px-2.5 py-1.5 text-[11px] font-bold tracking-[0.1em] text-neutral-400 uppercase dark:text-muted-foreground">
                  {t("Pilih Outlet", "Select Outlet")}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {outlets.map((outlet) => {
                  const isSelected = primaryOutlet === outlet.name
                  return (
                    <DropdownMenuItem
                      key={outlet.id}
                      onClick={() => handleSelectOutlet(outlet)}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl px-2.5 py-2",
                        isSelected &&
                          "bg-[#F2F9E4] text-neutral-950 dark:bg-primary/15 dark:text-foreground"
                      )}
                    >
                      <StoreIcon
                        className={cn(
                          "size-4 shrink-0",
                          isSelected ? "text-[#7BC100]" : "text-neutral-400"
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold">
                          {outlet.name}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {outlet.role === "OWNER"
                            ? "Owner"
                            : t("Karyawan", "Staff")}{" "}
                          • {outlet.typeLabel}
                        </p>
                      </div>
                      {isSelected && (
                        <CheckIcon className="size-4 shrink-0 text-[#6FA800]" />
                      )}
                    </DropdownMenuItem>
                  )
                })}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Kelompok Menu */}
      {sections.map((section) => (
        <section key={section.title} className="space-y-2.5">
          <h2 className="px-1 text-[11.5px] font-bold tracking-[0.14em] text-neutral-500 uppercase dark:text-muted-foreground">
            {section.title}
          </h2>
          <div className="divide-y divide-neutral-100/80 overflow-hidden rounded-[22px] border border-neutral-100 bg-white shadow-[0_2px_12px_rgba(0,0,0,0.02)] dark:divide-border dark:border-border dark:bg-card">
            {section.items.map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-neutral-50/70 active:bg-neutral-100/70 dark:hover:bg-accent/50"
                >
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-[13px] bg-[#F6F7F6] text-neutral-900 dark:bg-muted dark:text-foreground">
                    <Icon className="size-[19px] stroke-[1.9]" />
                  </div>
                  <span className="min-w-0 flex-1 truncate text-[15px] font-bold tracking-tight text-neutral-950 dark:text-foreground">
                    {item.label}
                  </span>
                  {isProLocked?.(item.target) && <ProBadge />}
                  <ChevronRightIcon className="size-4.5 shrink-0 text-neutral-300 dark:text-muted-foreground" />
                </button>
              )
            })}
          </div>
        </section>
      ))}

      {/* Pilihan Bahasa */}
      <section className="space-y-2.5">
        <h2 className="px-1 text-[11.5px] font-bold tracking-[0.14em] text-neutral-500 uppercase dark:text-muted-foreground">
          {t("Bahasa Aplikasi", "App Language")}
        </h2>
        <div className="flex items-center justify-between gap-3 rounded-[22px] border border-neutral-100 bg-white px-4 py-3.5 shadow-[0_2px_12px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-[13px] bg-[#F6F7F6] text-neutral-900 dark:bg-muted dark:text-foreground">
              <LanguagesIcon className="size-[19px] stroke-[1.9]" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[15px] font-bold tracking-tight text-neutral-950 dark:text-foreground">
                {t("Bahasa", "Language")}
              </p>
              <p className="truncate text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                {lang === "ID" ? "Bahasa Indonesia" : "English"}
              </p>
            </div>
          </div>
          <LanguageSwitcher lang={lang} onChange={setLang} />
        </div>
      </section>

      {/* Pembaruan Aplikasi (Khusus Desktop) */}
      {isDesktopUpdaterAvailable && onCheckForUpdate && (
        <section className="space-y-2.5">
          <h2 className="px-1 text-[11.5px] font-bold tracking-[0.14em] text-neutral-500 uppercase dark:text-muted-foreground">
            {t("Pembaruan Desktop", "Desktop Updates")}
          </h2>
          <button
            type="button"
            disabled={isCheckingUpdate}
            onClick={onCheckForUpdate}
            className="flex w-full items-center justify-between gap-3 rounded-[22px] border border-neutral-100 bg-white px-4 py-3.5 text-left shadow-[0_2px_12px_rgba(0,0,0,0.02)] transition-colors hover:bg-neutral-50/70 active:bg-neutral-100/70 disabled:opacity-60 dark:border-border dark:bg-card dark:hover:bg-accent/50"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-[13px] bg-[#EEF9CE] text-[#4D7C0F] dark:bg-lime-500/20 dark:text-lime-300">
                {isCheckingUpdate ? (
                  <RefreshCwIcon className="size-[19px] animate-spin stroke-[2]" />
                ) : (
                  <DownloadCloudIcon className="size-[19px] stroke-[2]" />
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-[15px] font-bold tracking-tight text-neutral-950 dark:text-foreground">
                  {isCheckingUpdate
                    ? t("Memeriksa Pembaruan...", "Checking for Updates...")
                    : t("Cek Pembaruan", "Check for Updates")}
                </p>
                <p className="truncate text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                  {t(
                    `Versi terpasang: v${appVersion}`,
                    `Installed version: v${appVersion}`
                  )}
                </p>
              </div>
            </div>
            <ChevronRightIcon className="size-4.5 shrink-0 text-neutral-300 dark:text-muted-foreground" />
          </button>
        </section>
      )}

      {/* Tombol Keluar Aplikasi */}
      <div className="space-y-4 pt-1 pb-2">
        <button
          type="button"
          onClick={() => {
            if (onLogout) {
              onLogout()
            } else {
              toast.info(
                t(
                  "Keluar aplikasi belum dihubungkan ke autentikasi.",
                  "Sign out is not connected to authentication yet."
                )
              )
            }
          }}
          className="h-12 w-full rounded-[14px] bg-[#EF4E4E] text-[15px] font-bold text-white shadow-[0_4px_14px_rgba(239,78,78,0.28)] transition-colors hover:bg-[#E03F3F] active:scale-[0.985]"
        >
          {t("Keluar Aplikasi", "Sign Out")}
        </button>

        <p className="text-center text-[12px] font-bold tracking-tight text-neutral-900 dark:text-muted-foreground">
          ZelloPOS &bull; {t("Versi", "Version")} {appVersion}
        </p>
      </div>
    </div>
  )
}
