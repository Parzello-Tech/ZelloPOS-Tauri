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
  label: string
  icon: React.ComponentType<{ className?: string }>
  onClick: () => void
}

interface MenuGroupSection {
  title: string
  items: MenuListItem[]
}

function StoreLogoMark() {
  return (
    <div className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-[#090B0E] shadow-xs">
      <svg
        viewBox="0 0 36 36"
        fill="none"
        className="size-6"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="menuStoreBrandGrad" x1="4" y1="4" x2="32" y2="32">
            <stop offset="0%" stopColor="#E879F9" />
            <stop offset="50%" stopColor="#A855F7" />
            <stop offset="100%" stopColor="#6366F1" />
          </linearGradient>
        </defs>
        <path
          d="M9 17.5C9 12.25 13.25 8 18.5 8H24.5C26.43 8 28 9.57 28 11.5C28 13.43 26.43 15 24.5 15H17.5C15.57 15 14 16.57 14 18.5"
          stroke="url(#menuStoreBrandGrad)"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <path
          d="M27 18.5C27 23.75 22.75 28 17.5 28H11.5C9.57 28 8 26.43 8 24.5C8 22.57 9.57 21 11.5 21H18.5C20.43 21 22 19.43 22 17.5"
          stroke="url(#menuStoreBrandGrad)"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  )
}

export function PosMenuView({
  storeName,
  onNavigate,
  onLogout,
}: {
  storeName: string
  onNavigate: (id: PosMenuId) => void
  onLogout?: () => void
}) {
  const primaryOutlet = storeName?.trim() || "Tauri POS"
  const [selectedOutlet, setSelectedOutlet] = React.useState(() => {
    try {
      const saved = localStorage.getItem("tauri-pos-active-outlet")
      if (saved) return saved
    } catch {
      // Abaikan error localStorage
    }
    return primaryOutlet
  })

  const outlets = React.useMemo(
    () => [
      { id: "main", name: primaryOutlet, subtitle: "Outlet Utama • Aktif" },
      { id: "branch-1", name: "Cabang Selatan", subtitle: "Cabang • Offline-First" },
    ],
    [primaryOutlet]
  )

  const handleSelectOutlet = (name: string) => {
    setSelectedOutlet(name)
    try {
      localStorage.setItem("tauri-pos-active-outlet", name)
    } catch {
      // Abaikan error localStorage
    }
    toast.success(`Beralih ke outlet ${name}`)
  }

  const sections: MenuGroupSection[] = [
    {
      title: "Pengaturan Sistem & Akun",
      items: [
        {
          id: "profil-saya",
          label: "Profil Saya",
          icon: CircleUserRoundIcon,
          onClick: () => onNavigate("profil"),
        },
        {
          id: "pengaturan-akun",
          label: "Pengaturan Akun",
          icon: ShieldCheckIcon,
          onClick: () => onNavigate("akun"),
        },
        {
          id: "pengaturan-aplikasi",
          label: "Pengaturan Aplikasi",
          icon: SlidersHorizontalIcon,
          onClick: () => onNavigate("pengaturan"),
        },
        {
          id: "sinkronisasi-data",
          label: "Sinkronisasi Data",
          icon: RefreshCwIcon,
          onClick: () => onNavigate("sync"),
        },
      ],
    },
    {
      title: "Pengelolaan Toko",
      items: [
        {
          id: "informasi-toko",
          label: "Informasi Toko",
          icon: StoreIcon,
          onClick: () => onNavigate("pengaturan"),
        },
        {
          id: "manajemen-karyawan",
          label: "Manajemen Karyawan",
          icon: UsersIcon,
          onClick: () => onNavigate("pengguna"),
        },
        {
          id: "kinerja-staf",
          label: "Kinerja & Aktivitas Staf",
          icon: BarChart3Icon,
          onClick: () => onNavigate("kinerja-staf"),
        },
        {
          id: "laba-hpp",
          label: "Laba & HPP Toko",
          icon: CalculatorIcon,
          onClick: () => onNavigate("laporan"),
        },
        {
          id: "kelola-langganan",
          label: "Kelola Langganan",
          icon: CrownIcon,
          onClick: () => onNavigate("langganan"),
        },
      ],
    },
    {
      title: "Operasional & Perangkat",
      items: [
        {
          id: "koneksi-printer",
          label: "Koneksi Printer",
          icon: PrinterIcon,
          onClick: () => onNavigate("perangkat"),
        },
        {
          id: "kustomisasi-struk",
          label: "Kustomisasi Struk",
          icon: ReceiptTextIcon,
          onClick: () => onNavigate("struk"),
        },
        {
          id: "notifikasi-pengingat",
          label: "Notifikasi & Pengingat",
          icon: BellRingIcon,
          onClick: () => onNavigate("pengingat"),
        },
        {
          id: "broadcast-notifikasi",
          label: "Broadcast Notifikasi",
          icon: MegaphoneIcon,
          onClick: () => onNavigate("broadcast"),
        },
      ],
    },
  ]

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
            <div className="flex size-16 items-center justify-center rounded-full bg-neutral-900 text-lg font-extrabold text-white ring-4 ring-[#F0FAD6] dark:bg-neutral-200 dark:text-neutral-950 dark:ring-lime-500/20">
              KU
            </div>
            <span className="absolute right-0.5 bottom-0.5 size-4 rounded-full bg-[#10B981] ring-[3px] ring-white dark:ring-card" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-[18px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                Kasir Utama
              </p>
              <span className="rounded-full border border-[#D4F08F] bg-[#EEF9CE] px-2.5 py-0.5 text-[10.5px] font-extrabold tracking-wide text-[#4D7C0F] uppercase dark:border-lime-500/30 dark:bg-lime-500/20 dark:text-lime-300">
                Owner
              </span>
            </div>
            <p className="mt-0.5 truncate text-[13px] font-medium text-neutral-500 dark:text-muted-foreground">
              owner@tauripos.local
            </p>
          </div>

          <ChevronRightIcon className="size-5 shrink-0 text-neutral-400" />
        </button>

        {/* Strip Toko Aktif */}
        <div className="flex items-center justify-between gap-3 border-t border-neutral-100 bg-[#F7FBEA] px-4 py-3 dark:border-border dark:bg-lime-500/10">
          <div className="flex min-w-0 items-center gap-3">
            <StoreLogoMark />
            <div className="min-w-0">
              <p className="flex items-center gap-1 text-[11.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                <span>Toko Aktif</span>
                <ChevronRightIcon className="size-3" />
              </p>
              <p className="truncate text-[14.5px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                {selectedOutlet}
              </p>
            </div>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger className="flex h-9 shrink-0 items-center gap-1.5 rounded-[12px] border border-neutral-200/80 bg-white px-3.5 text-[13px] font-bold text-[#7BC100] shadow-xs outline-none transition-colors hover:bg-neutral-50 active:scale-95 dark:border-border dark:bg-card dark:text-lime-400">
              <ArrowLeftRightIcon className="size-3.5 stroke-[2.2]" />
              <span>Ganti</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              sideOffset={8}
              className="w-[240px] rounded-2xl border border-neutral-100 p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.12)] dark:border-border"
            >
              <DropdownMenuGroup>
                <DropdownMenuLabel className="px-2.5 py-1.5 text-[11px] font-bold tracking-[0.1em] text-neutral-400 uppercase dark:text-muted-foreground">
                  Pilih Outlet
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {outlets.map((outlet) => {
                  const isSelected = selectedOutlet === outlet.name
                  return (
                    <DropdownMenuItem
                      key={outlet.id}
                      onClick={() => handleSelectOutlet(outlet.name)}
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
                          {outlet.subtitle}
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
                  <ChevronRightIcon className="size-4.5 shrink-0 text-neutral-300 dark:text-muted-foreground" />
                </button>
              )
            })}
          </div>
        </section>
      ))}

      {/* Tombol Keluar Aplikasi */}
      <div className="space-y-4 pt-1 pb-2">
        <button
          type="button"
          onClick={() => {
            if (onLogout) {
              onLogout()
            } else {
              toast.info("Keluar aplikasi belum dihubungkan ke autentikasi.")
            }
          }}
          className="h-12 w-full rounded-[14px] bg-[#EF4E4E] text-[15px] font-bold text-white shadow-[0_4px_14px_rgba(239,78,78,0.28)] transition-colors hover:bg-[#E03F3F] active:scale-[0.985]"
        >
          Keluar Aplikasi
        </button>

        <p className="text-center text-[12px] font-bold tracking-tight text-neutral-900 dark:text-muted-foreground">
          Tauri POS &bull; Versi 0.1.0
        </p>
      </div>
    </div>
  )
}
