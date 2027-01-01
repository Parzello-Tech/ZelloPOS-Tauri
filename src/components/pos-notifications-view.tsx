"use client"

import * as React from "react"
import { useTheme } from "next-themes"
import { toast } from "sonner"
import { PageAppBar } from "@/components/page-app-bar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useI18n } from "@/hooks/use-app-lang"
import { localDb } from "@/lib/local-db-store"
import { notifyApp } from "@/lib/native-notification"
import { type PosProduct } from "@/lib/pos-catalog"
import { type PosMenuId } from "@/lib/pos-menu"
import { loadReminders } from "@/lib/pos-reminders"
import { getSupabaseClient } from "@/lib/supabase-client"
import { type Notification as DbNotification } from "@/types/database"
import { cn } from "@/lib/utils"
import {
  AlertTriangleIcon,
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
  isDbRow?: boolean
  targetMenu?: PosMenuId
}

function mapDbTypeToKind(rawType: string): NotifKind {
  const t = rawType.toLowerCase()
  if (t.includes("promo")) return "promo"
  if (t.includes("low_stock") || t.includes("stock")) return "low-stock"
  if (t.includes("void") || t.includes("refund")) return "void"
  if (t.includes("announcement") || t.includes("broadcast") || t.includes("maintenance")) {
    return "broadcast"
  }
  return "info"
}

function formatDateGroup(
  iso: string | null | undefined,
  locale: string,
  todayFallback: string
): string {
  const dt = iso ? new Date(iso) : new Date()
  if (Number.isNaN(dt.getTime())) return todayFallback
  return dt
    .toLocaleDateString(locale, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    })
    .toUpperCase()
}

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
  storeId = "default",
  pendingSyncCount = 0,
  onBack,
  onNavigate,
}: {
  products: PosProduct[]
  storeId?: string
  pendingSyncCount?: number
  onBack?: () => void
  onNavigate?: (id: PosMenuId) => void
}) {
  const { setTheme } = useTheme()
  const { t, locale } = useI18n()
  const [activeTab, setActiveTab] = React.useState<NotifTab>("toko")
  const [tokoFilter, setTokoFilter] = React.useState<TokoFilter>("all")
  const [dbNotifications, setDbNotifications] = React.useState<DbNotification[]>(
    () =>
      localDb.readStoreScopedJson<DbNotification[]>("db_notifications", storeId) ??
      []
  )
  const [readIds, setReadIds] = React.useState<string[]>(
    () =>
      localDb.readStoreScopedJson<string[]>("notif_read_ids", storeId) ?? []
  )

  React.useEffect(() => {
    setDbNotifications(
      localDb.readStoreScopedJson<DbNotification[]>("db_notifications", storeId) ??
        []
    )
    setReadIds(
      localDb.readStoreScopedJson<string[]>("notif_read_ids", storeId) ?? []
    )
  }, [storeId])

  const persistReadIds = React.useCallback(
    (next: string[]) => {
      setReadIds(next)
      localDb.writeStoreScopedJson("notif_read_ids", storeId, next)
    },
    [storeId]
  )

  const [reminders, setReminders] = React.useState(() =>
    loadReminders(storeId)
  )

  React.useEffect(() => {
    setReminders(loadReminders(storeId))
    const onChanged = () => setReminders(loadReminders(storeId))
    window.addEventListener("tauri-pos-reminders-changed", onChanged)
    return () =>
      window.removeEventListener("tauri-pos-reminders-changed", onChanged)
  }, [storeId])

  const todayFallback = t("HARI INI", "TODAY")
  const todayGroup = React.useMemo(
    () => formatDateGroup(new Date().toISOString(), locale, todayFallback),
    [locale, todayFallback]
  )

  // Gabungkan notifikasi DB Supabase dengan alert stok menipis & sync lokal real-time
  const allNotifications = React.useMemo(() => {
    const dbItems: NotificationItem[] = dbNotifications.map((n) => {
      const kind = mapDbTypeToKind(n.type)
      const isMailbox = Boolean(n.user_id && !n.store_id)
      const dt = n.created_at ? new Date(n.created_at) : null
      const timeLabel =
        dt && !Number.isNaN(dt.getTime())
          ? dt.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })
          : "-"
      return {
        id: n.id,
        tab: isMailbox ? "mailbox" : "toko",
        kind,
        title: n.title,
        message: n.message,
        dateGroup: formatDateGroup(n.created_at, locale, todayFallback),
        timeLabel,
        read: Boolean(n.is_read) || readIds.includes(n.id),
        isDbRow: true,
        targetMenu:
          kind === "low-stock"
            ? "stok"
            : kind === "void"
              ? "transaksi"
              : undefined,
      }
    })

    const lowStockNotifs: NotificationItem[] = products
      .filter((p) => {
        if (p.archived || p.isInfiniteStock) return false
        const threshold = Math.max(p.minStock, reminders.lowStockThreshold)
        if (p.stock <= 0) return reminders.outOfStock
        return reminders.lowStock && p.stock <= threshold
      })
      .map((p) => ({
        id: `low-${p.id}`,
        tab: "toko" as NotifTab,
        kind: "low-stock" as NotifKind,
        title:
          p.stock <= 0
            ? t("Stok Habis!", "Out of Stock!")
            : t("Stok Menipis!", "Low Stock!"),
        message: t(
          `Produk "${p.name}" sisa ${p.stock}. Segera lakukan restock.`,
          `Product "${p.name}" has ${p.stock} left. Please restock soon.`
        ),
        dateGroup: todayGroup,
        timeLabel: "Real-time",
        read: readIds.includes(`low-${p.id}`),
        targetMenu: "stok" as PosMenuId,
      }))

    const syncNotif: NotificationItem[] =
      reminders.pendingSync && pendingSyncCount > 0
        ? [
            {
              id: "sync-pending",
              tab: "toko",
              kind: "info",
              title: t("Antrean Sinkronisasi", "Sync Queue"),
              message: t(
                `${pendingSyncCount} data lokal menunggu diunggah ke cloud.`,
                `${pendingSyncCount} local items waiting to upload to the cloud.`
              ),
              dateGroup: todayGroup,
              timeLabel: "Real-time",
              read: readIds.includes("sync-pending"),
              targetMenu: "sync",
            },
          ]
        : []

    return [...lowStockNotifs, ...syncNotif, ...dbItems]
  }, [
    products,
    pendingSyncCount,
    dbNotifications,
    readIds,
    todayGroup,
    reminders,
    locale,
    todayFallback,
    t,
  ])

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
      persistReadIds([...readIds, item.id])
    }
    if (item.isDbRow) {
      setDbNotifications((prev) => {
        const next = prev.map((n) =>
          n.id === item.id ? { ...n, is_read: true } : n
        )
        localDb.writeStoreScopedJson("db_notifications", storeId, next)
        return next
      })
      const supabase = getSupabaseClient()
      if (supabase && navigator.onLine) {
        void supabase
          .from("notifications")
          .update({ is_read: true })
          .eq("id", item.id)
      }
    }
    if (item.targetMenu && onNavigate) {
      onNavigate(item.targetMenu)
    }
  }

  const markAllRead = () => {
    persistReadIds(allNotifications.map((n) => n.id))
    const dbUnreadIds = dbNotifications.filter((n) => !n.is_read).map((n) => n.id)
    if (dbUnreadIds.length > 0) {
      setDbNotifications((prev) => {
        const next = prev.map((n) => ({ ...n, is_read: true }))
        localDb.writeStoreScopedJson("db_notifications", storeId, next)
        return next
      })
      const supabase = getSupabaseClient()
      if (supabase && navigator.onLine) {
        void supabase
          .from("notifications")
          .update({ is_read: true })
          .in("id", dbUnreadIds)
      }
    }
    toast.success(
      t(
        "Semua notifikasi ditandai sudah dibaca",
        "All notifications marked as read"
      )
    )
  }

  const clearAll = () => {
    const idsToDelete = dbNotifications.map((n) => n.id)
    setDbNotifications([])
    localDb.writeStoreScopedJson("db_notifications", storeId, [])
    persistReadIds(allNotifications.map((n) => n.id))
    const supabase = getSupabaseClient()
    if (supabase && navigator.onLine && idsToDelete.length > 0) {
      void supabase.from("notifications").delete().in("id", idsToDelete)
    }
    toast.info(t("Semua notifikasi dibersihkan", "All notifications cleared"))
  }

  return (
    <div className="flex flex-col gap-3.5 px-4 lg:px-6">
      <PageAppBar
        title={t("Pusat Notifikasi", "Notification Center")}
        centerTitle
        backIcon="arrow"
        onBack={() => (onBack ? onBack() : onNavigate?.("dashboard"))}
        backAriaLabel={t("Kembali", "Back")}
        right={
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={t("Opsi notifikasi", "Notification options")}
              className="flex size-9 shrink-0 items-center justify-center rounded-full text-neutral-800 outline-none transition-colors hover:bg-neutral-100 active:scale-95 dark:text-foreground dark:hover:bg-accent"
            >
              <MoreVerticalIcon className="size-5 stroke-[2]" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-2xl p-1.5">
              <DropdownMenuGroup>
                <DropdownMenuLabel className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                  {t("Aksi Notifikasi", "Notification Actions")}
                </DropdownMenuLabel>
                <DropdownMenuItem
                  onClick={() => {
                    void notifyApp({
                      title: t("Notifikasi ZelloPOS", "ZelloPOS Notification"),
                      body: t(
                        "Notifikasi perangkat aktif dan siap digunakan.",
                        "Device notifications are active and ready to use."
                      ),
                      variant: "success",
                    }).then((sentNative) => {
                      if (sentNative) {
                        toast.success(
                          t("Notifikasi sistem dikirim", "System notification sent")
                        )
                      } else {
                        toast.warning(
                          t(
                            "Izin notifikasi perangkat belum aktif. Menampilkan notifikasi dalam aplikasi.",
                            "Device notification permission is not enabled. Showing in-app notification."
                          )
                        )
                      }
                    })
                  }}
                  className="rounded-xl py-2"
                >
                  <BellIcon className="size-4 text-[#6FA800]" />
                  <span>{t("Tes Notifikasi", "Test Notification")}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={markAllRead}
                  className="rounded-xl py-2"
                >
                  <CheckCheckIcon className="size-4 text-[#6FA800]" />
                  <span>{t("Tandai Semua Dibaca", "Mark All as Read")}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={clearAll}
                  className="rounded-xl py-2 text-red-500 focus:text-red-600"
                >
                  <Trash2Icon className="size-4" />
                  <span>{t("Hapus Semua", "Clear All")}</span>
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                  {t("Tema Tampilan", "Display Theme")}
                </DropdownMenuLabel>
                <DropdownMenuItem
                  onClick={() => setTheme("light")}
                  className="rounded-xl"
                >
                  <SunIcon className="size-4" />
                  <span>{t("Mode Terang", "Light Mode")}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setTheme("dark")}
                  className="rounded-xl"
                >
                  <MoonIcon className="size-4" />
                  <span>{t("Mode Gelap", "Dark Mode")}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setTheme("system")}
                  className="rounded-xl"
                >
                  <MonitorIcon className="size-4" />
                  <span>{t("Ikuti Sistem", "Follow System")}</span>
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />

      {/* Segmented Tabs: Toko / Mailbox Akun */}
      <div
        role="tablist"
        aria-label={t("Kategori notifikasi", "Notification categories")}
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
          <span>{t("Toko", "Store")}</span>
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
          <span>{t("Mailbox Akun", "Account Mailbox")}</span>
        </button>
      </div>

      {/* Filter Chips (Tab Toko) */}
      {activeTab === "toko" && (
        <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0">
          {[
            { id: "all" as TokoFilter, label: t("Semua", "All") },
            { id: "unread" as TokoFilter, label: t("Belum Dibaca", "Unread") },
            { id: "low-stock" as TokoFilter, label: t("Stok Tipis", "Low Stock") },
            { id: "void" as TokoFilter, label: t("Void Kasir", "Cashier Void") },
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

      {/* Daftar Notifikasi */}
      {groupedNotifications.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[22px] border border-dashed border-neutral-200 bg-white px-6 py-14 text-center dark:border-border dark:bg-card">
          <div className="mb-3.5 flex size-16 items-center justify-center rounded-[20px] bg-[#F3FAE6] text-[#7BC100] dark:bg-lime-500/15 dark:text-lime-400">
            <BellOffIcon className="size-8 stroke-[1.75]" />
          </div>
          <p className="text-[15.5px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
            {t("Tidak ada notifikasi", "No notifications")}
          </p>
          <p className="mt-1 max-w-[260px] text-[12.5px] font-medium text-neutral-500 dark:text-muted-foreground">
            {t(
              "Semua peringatan dan pesan sudah terbaca atau dibersihkan.",
              "All alerts and messages have been read or cleared."
            )}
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
