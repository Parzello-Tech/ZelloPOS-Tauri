"use client"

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
import { type PosProduct } from "@/lib/pos-catalog"
import { type PosMenuId } from "@/lib/pos-menu"
import { cn } from "@/lib/utils"
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  BanIcon,
  BellIcon,
  BellOffIcon,
  CheckCheckIcon,
  MailIcon,
  MegaphoneIcon,
  MonitorIcon,
  MoonIcon,
  MoreVerticalIcon,
  StoreIcon,
  SunIcon,
  TicketIcon,
  Trash2Icon,
} from "lucide-react"

type NotifTab = "toko" | "mailbox"
type TokoFilter = "all" | "unread" | "low-stock" | "void"
type NotifKind = "broadcast" | "promo" | "info" | "low-stock" | "void"

interface NotificationItem {
  id: string
  tab: NotifTab
  kind: NotifKind
  title: string
  message: string
  dateGroup: string
  timeLabel: string
  read: boolean
  targetMenu?: PosMenuId
}

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "n-1",
    tab: "toko",
    kind: "broadcast",
    title: "Promo Akhir Pekan Aktif",
    message: "Diskon 10% untuk semua kategori Minuman berlaku hingga Minggu.",
    dateGroup: "MINGGU, 20 DESEMBER 2026",
    timeLabel: "20 Des, 10:15",
    read: false,
    targetMenu: "kasir",
  },
  {
    id: "n-2",
    tab: "toko",
    kind: "void",
    title: "Void Transaksi Kasir",
    message: "Transaksi #9B41E02 dibatalkan oleh supervisor (PIN terverifikasi).",
    dateGroup: "MINGGU, 20 DESEMBER 2026",
    timeLabel: "20 Des, 08:42",
    read: false,
    targetMenu: "transaksi",
  },
  {
    id: "n-3",
    tab: "toko",
    kind: "promo",
    title: "Voucher Pelanggan Baru",
    message: "Kode voucher WELCOME10 siap digunakan pada transaksi kasir.",
    dateGroup: "SABTU, 19 DESEMBER 2026",
    timeLabel: "19 Des, 16:40",
    read: true,
    targetMenu: "kasir",
  },
  {
    id: "n-4",
    tab: "toko",
    kind: "info",
    title: "Rekap Harian Tersedia",
    message: "Laporan penjualan 19 Des 2026 telah dirangkum otomatis.",
    dateGroup: "SABTU, 19 DESEMBER 2026",
    timeLabel: "19 Des, 22:00",
    read: true,
    targetMenu: "laporan",
  },
  {
    id: "m-1",
    tab: "mailbox",
    kind: "info",
    title: "Status Paket Bisnis Skalabel",
    message: "Langganan toko aktif. Semua fitur offline-first tersedia penuh.",
    dateGroup: "MINGGU, 20 DESEMBER 2026",
    timeLabel: "20 Des, 07:00",
    read: false,
    targetMenu: "menu",
  },
  {
    id: "m-2",
    tab: "mailbox",
    kind: "promo",
    title: "Pembaruan Aplikasi v0.1.0",
    message: "Fitur barcode Code 128B & riwayat stok kini siap digunakan.",
    dateGroup: "RABU, 16 DESEMBER 2026",
    timeLabel: "16 Des, 12:30",
    read: true,
  },
]

function notifIconMeta(kind: NotifKind) {
  switch (kind) {
    case "broadcast":
      return {
        icon: MegaphoneIcon,
        className:
          "bg-[#ECF3FF] text-[#3B82F6] dark:bg-blue-500/15 dark:text-blue-400",
      }
    case "promo":
      return {
        icon: TicketIcon,
        className:
          "bg-[#F3EEFD] text-[#8B5CF6] dark:bg-purple-500/15 dark:text-purple-400",
      }
    case "low-stock":
      return {
        icon: AlertTriangleIcon,
        className:
          "bg-[#FFF4E0] text-[#EA580C] dark:bg-orange-500/15 dark:text-orange-400",
      }
    case "void":
      return {
        icon: BanIcon,
        className:
          "bg-[#FFEFEF] text-[#EF4444] dark:bg-red-500/15 dark:text-red-400",
      }
    case "info":
    default:
      return {
        icon: BellIcon,
        className:
          "bg-[#E7F8F1] text-[#10B981] dark:bg-emerald-500/15 dark:text-emerald-400",
      }
  }
}

export function PosNotificationsView({
  products,
  pendingSyncCount = 0,
  onBack,
  onNavigate,
}: {
  products: PosProduct[]
  pendingSyncCount?: number
  onBack?: () => void
  onNavigate?: (id: PosMenuId) => void
}) {
  const { setTheme } = useTheme()
  const [activeTab, setActiveTab] = React.useState<NotifTab>("toko")
  const [tokoFilter, setTokoFilter] = React.useState<TokoFilter>("all")
  const [cleared, setCleared] = React.useState(false)
  const [readIds, setReadIds] = React.useState<string[]>(() =>
    INITIAL_NOTIFICATIONS.filter((n) => n.read).map((n) => n.id)
  )

  // Gabungkan notifikasi stok tipis & sync real-time dengan notifikasi awal
  const allNotifications = React.useMemo(() => {
    if (cleared) return []

    const lowStockNotifs: NotificationItem[] = products
      .filter((p) => !p.archived && p.stock <= p.minStock)
      .map((p) => ({
        id: `low-${p.id}`,
        tab: "toko" as NotifTab,
        kind: "low-stock" as NotifKind,
        title: "Stok Menipis!",
        message: `Produk "${p.name}" sisa ${p.stock}. Segera lakukan restock.`,
        dateGroup: "MINGGU, 20 DESEMBER 2026",
        timeLabel: "Baru saja",
        read: readIds.includes(`low-${p.id}`),
        targetMenu: "stok" as PosMenuId,
      }))

    const syncNotif: NotificationItem[] =
      pendingSyncCount > 0
        ? [
            {
              id: "sync-pending",
              tab: "toko",
              kind: "info",
              title: "Antrean Sinkronisasi",
              message: `${pendingSyncCount} data lokal menunggu diunggah ke cloud.`,
              dateGroup: "MINGGU, 20 DESEMBER 2026",
              timeLabel: "Real-time",
              read: readIds.includes("sync-pending"),
              targetMenu: "sync",
            },
          ]
        : []

    const base = INITIAL_NOTIFICATIONS.map((n) => ({
      ...n,
      read: readIds.includes(n.id),
    }))

    return [...lowStockNotifs, ...syncNotif, ...base]
  }, [products, pendingSyncCount, readIds, cleared])

  const filteredNotifications = React.useMemo(() => {
    return allNotifications.filter((n) => {
      if (n.tab !== activeTab) return false
      if (activeTab === "toko") {
        if (tokoFilter === "unread" && n.read) return false
        if (tokoFilter === "low-stock" && n.kind !== "low-stock") return false
        if (tokoFilter === "void" && n.kind !== "void") return false
      }
      return true
    })
  }, [allNotifications, activeTab, tokoFilter])

  const groupedNotifications = React.useMemo(() => {
    const groups: { dateGroup: string; items: NotificationItem[] }[] = []
    for (const item of filteredNotifications) {
      const last = groups[groups.length - 1]
      if (last && last.dateGroup === item.dateGroup) {
        last.items.push(item)
      } else {
        groups.push({ dateGroup: item.dateGroup, items: [item] })
      }
    }
    return groups
  }, [filteredNotifications])

  const markAsRead = (item: NotificationItem) => {
    if (!readIds.includes(item.id)) {
      setReadIds((prev) => [...prev, item.id])
    }
    if (item.targetMenu && onNavigate) {
      onNavigate(item.targetMenu)
    }
  }

  const markAllRead = () => {
    setReadIds(allNotifications.map((n) => n.id))
    toast.success("Semua notifikasi ditandai sudah dibaca")
  }

  const clearAll = () => {
    setCleared(true)
    toast.info("Semua notifikasi dibersihkan")
  }

  return (
    <div className="flex flex-col gap-3.5 px-4 lg:px-6">
      {/* Sticky Header Pusat Notifikasi */}
      <div className="sticky top-0 z-20 -mx-4 flex items-center justify-between gap-3 border-b border-neutral-100/80 bg-background/95 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 backdrop-blur-md lg:-mx-6 lg:px-6 dark:border-border/60">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => (onBack ? onBack() : onNavigate?.("dashboard"))}
            aria-label="Kembali"
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-neutral-900 transition-colors hover:bg-neutral-100 active:scale-95 dark:text-foreground dark:hover:bg-accent"
          >
            <ArrowLeftIcon className="size-5 stroke-[2.2]" />
          </button>
          <h1 className="truncate text-[18px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
            Pusat Notifikasi
          </h1>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Opsi notifikasi"
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-neutral-800 outline-none transition-colors hover:bg-neutral-100 active:scale-95 dark:text-foreground dark:hover:bg-accent"
          >
            <MoreVerticalIcon className="size-5 stroke-[2]" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-2xl p-1.5">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                Aksi Notifikasi
              </DropdownMenuLabel>
              <DropdownMenuItem
                onClick={markAllRead}
                className="rounded-xl py-2"
              >
                <CheckCheckIcon className="size-4 text-[#6FA800]" />
                <span>Tandai Semua Dibaca</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={clearAll}
                className="rounded-xl py-2 text-red-500 focus:text-red-600"
              >
                <Trash2Icon className="size-4" />
                <span>Hapus Semua</span>
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                Tema Tampilan
              </DropdownMenuLabel>
              <DropdownMenuItem
                onClick={() => setTheme("light")}
                className="rounded-xl"
              >
                <SunIcon className="size-4" />
                <span>Mode Terang</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setTheme("dark")}
                className="rounded-xl"
              >
                <MoonIcon className="size-4" />
                <span>Mode Gelap</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setTheme("system")}
                className="rounded-xl"
              >
                <MonitorIcon className="size-4" />
                <span>Ikuti Sistem</span>
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Segmented Tabs: Toko / Mailbox Akun */}
      <div
        role="tablist"
        aria-label="Kategori notifikasi"
        className="grid grid-cols-2 gap-1 rounded-[14px] bg-[#EEF1F4] p-1 dark:bg-muted"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "toko"}
          onClick={() => setActiveTab("toko")}
          className={cn(
            "flex h-10 items-center justify-center gap-2 rounded-[11px] text-[13.5px] transition-all active:scale-[0.98]",
            activeTab === "toko"
              ? "bg-white font-bold text-neutral-950 shadow-[0_2px_8px_rgba(0,0,0,0.06)] dark:bg-card dark:text-foreground"
              : "font-medium text-neutral-500 hover:text-neutral-900 dark:text-muted-foreground"
          )}
        >
          <StoreIcon className="size-4" />
          <span>Toko</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "mailbox"}
          onClick={() => setActiveTab("mailbox")}
          className={cn(
            "flex h-10 items-center justify-center gap-2 rounded-[11px] text-[13.5px] transition-all active:scale-[0.98]",
            activeTab === "mailbox"
              ? "bg-white font-bold text-neutral-950 shadow-[0_2px_8px_rgba(0,0,0,0.06)] dark:bg-card dark:text-foreground"
              : "font-medium text-neutral-500 hover:text-neutral-900 dark:text-muted-foreground"
          )}
        >
          <MailIcon className="size-4" />
          <span>Mailbox Akun</span>
        </button>
      </div>

      {/* Filter Chips (Tab Toko) */}
      {activeTab === "toko" && (
        <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0">
          {[
            { id: "all" as TokoFilter, label: "Semua" },
            { id: "unread" as TokoFilter, label: "Belum Dibaca" },
            { id: "low-stock" as TokoFilter, label: "Stok Tipis" },
            { id: "void" as TokoFilter, label: "Void Kasir" },
          ].map((chip) => {
            const isActive = tokoFilter === chip.id
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setTokoFilter(chip.id)}
                className={cn(
                  "h-9 shrink-0 rounded-full border px-4 text-[13px] whitespace-nowrap transition-all active:scale-95",
                  isActive
                    ? "border-[#B5E354] bg-[#F2FBE0] font-bold text-neutral-950 dark:border-lime-500/50 dark:bg-lime-500/20 dark:text-lime-200"
                    : "border-neutral-200/80 bg-white font-medium text-neutral-700 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-muted-foreground"
                )}
              >
                {chip.label}
              </button>
            )
          })}
        </div>
      )}

      {/* Daftar Notifikasi Dikelompokkan per Tanggal */}
      {groupedNotifications.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[22px] border border-dashed border-neutral-200 bg-white px-6 py-14 text-center dark:border-border dark:bg-card">
          <div className="mb-3.5 flex size-16 items-center justify-center rounded-[20px] bg-[#F3FAE6] text-[#7BC100] dark:bg-lime-500/15 dark:text-lime-400">
            <BellOffIcon className="size-8 stroke-[1.75]" />
          </div>
          <p className="text-[15.5px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
            Tidak ada notifikasi
          </p>
          <p className="mt-1 max-w-[260px] text-[12.5px] font-medium text-neutral-500 dark:text-muted-foreground">
            Semua peringatan dan pesan sudah terbaca atau dibersihkan.
          </p>
        </div>
      ) : (
        <div className="space-y-4 pb-4">
          {groupedNotifications.map((group) => (
            <div key={group.dateGroup} className="space-y-2">
              <p className="px-0.5 text-[11px] font-bold tracking-[0.12em] text-neutral-400 uppercase dark:text-muted-foreground">
                {group.dateGroup}
              </p>

              <div className="flex flex-col gap-2">
                {group.items.map((item) => {
                  const meta = notifIconMeta(item.kind)
                  const Icon = meta.icon

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => markAsRead(item)}
                      className={cn(
                        "flex w-full items-start gap-3.5 rounded-[18px] border bg-white px-4 py-3.5 text-left shadow-[0_2px_10px_rgba(0,0,0,0.02)] transition-colors hover:bg-neutral-50/70 active:scale-[0.99] dark:bg-card dark:hover:bg-accent/50",
                        item.read
                          ? "border-neutral-100 dark:border-border"
                          : "border-[#D6F09A] dark:border-lime-500/35"
                      )}
                    >
                      <div
                        className={cn(
                          "mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full",
                          meta.className
                        )}
                      >
                        <Icon className="size-4.5 stroke-[2]" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-[14.5px] font-bold leading-snug text-neutral-950 dark:text-foreground">
                            {item.title}
                          </p>
                          <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                            {!item.read && (
                              <span className="size-2 rounded-full bg-[#A3E60D]" />
                            )}
                            <span className="text-[11px] font-medium whitespace-nowrap text-neutral-400 tabular-nums">
                              {item.timeLabel}
                            </span>
                          </div>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-neutral-500 dark:text-muted-foreground">
                          {item.message}
                        </p>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
