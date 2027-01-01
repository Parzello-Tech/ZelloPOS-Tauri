import * as React from "react"
import { toast } from "sonner"
import { PageAppBar } from "@/components/page-app-bar"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useI18n } from "@/hooks/use-app-lang"
import { cn } from "@/lib/utils"
import {
  AlertTriangleIcon,
  EyeIcon,
  MegaphoneIcon,
  TagIcon,
  WrenchIcon,
} from "lucide-react"

type BroadcastType = "pengumuman" | "penting" | "promo" | "pemeliharaan"

const BROADCAST_TYPES: {
  id: BroadcastType
  labelId: string
  labelEn: string
  icon: React.ComponentType<{ className?: string }>
  iconColor: string
  iconBg: string
  cardBorder: string
  dotColor: string
  badgeClass: string
}[] = [
  {
    id: "pengumuman",
    labelId: "Pengumuman",
    labelEn: "Announcement",
    icon: MegaphoneIcon,
    iconColor: "text-blue-600 dark:text-blue-400",
    iconBg: "bg-blue-50 dark:bg-blue-500/15",
    cardBorder: "border-blue-200/80 dark:border-blue-500/30",
    dotColor: "bg-blue-500",
    badgeClass:
      "bg-blue-50 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300",
  },
  {
    id: "penting",
    labelId: "Penting / Mendesak",
    labelEn: "Important / Urgent",
    icon: AlertTriangleIcon,
    iconColor: "text-red-500 dark:text-red-400",
    iconBg: "bg-red-50 dark:bg-red-500/15",
    cardBorder: "border-red-200/80 dark:border-red-500/30",
    dotColor: "bg-red-500",
    badgeClass: "bg-red-50 text-red-600 dark:bg-red-500/20 dark:text-red-300",
  },
  {
    id: "promo",
    labelId: "Promo & Info",
    labelEn: "Promo & Info",
    icon: TagIcon,
    iconColor: "text-[#6FA800] dark:text-lime-400",
    iconBg: "bg-[#F2FBE0] dark:bg-lime-500/15",
    cardBorder: "border-[#CBEF78]/80 dark:border-lime-500/30",
    dotColor: "bg-[#8CD600]",
    badgeClass:
      "bg-[#F2FBE0] text-[#3F6212] dark:bg-lime-500/20 dark:text-lime-300",
  },
  {
    id: "pemeliharaan",
    labelId: "Pemeliharaan",
    labelEn: "Maintenance",
    icon: WrenchIcon,
    iconColor: "text-amber-600 dark:text-amber-400",
    iconBg: "bg-amber-50 dark:bg-amber-500/15",
    cardBorder: "border-amber-200/80 dark:border-amber-500/30",
    dotColor: "bg-amber-500",
    badgeClass:
      "bg-amber-50 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
  },
]

import { generateUuid, isValidUuid } from "@/lib/local-db"
import { localDb } from "@/lib/local-db-store"
import { getSupabaseClient } from "@/lib/supabase-client"
import { type Notification as DbNotification } from "@/types/database"

export function PosBroadcastView({
  storeId = "default",
  onBack,
}: {
  storeId?: string
  onBack?: () => void
}) {
  const { t } = useI18n()
  const [type, setType] = React.useState<BroadcastType>("pengumuman")
  const [title, setTitle] = React.useState("")
  const [message, setMessage] = React.useState("")
  const [sending, setSending] = React.useState(false)

  const activeMeta =
    BROADCAST_TYPES.find((item) => item.id === type) ?? BROADCAST_TYPES[0]
  const ActiveIcon = activeMeta.icon

  const handleSend = async () => {
    if (sending) return
    const cleanTitle = title.trim()
    const cleanMessage = message.trim()
    if (!cleanTitle) {
      toast.error(
        t("Judul notifikasi wajib diisi", "Notification title is required")
      )
      return
    }
    if (!cleanMessage) {
      toast.error(
        t("Pesan notifikasi wajib diisi", "Notification message is required")
      )
      return
    }

    const dbType =
      type === "pengumuman"
        ? "announcement"
        : type === "penting"
          ? "info"
          : type === "promo"
            ? "promo"
            : "maintenance"

    const supabase = getSupabaseClient()
    if (!supabase || !isValidUuid(storeId)) {
      toast.error(
        t(
          "Toko belum terhubung ke Supabase untuk mengirim broadcast.",
          "Store is not connected to Supabase to send a broadcast."
        )
      )
      return
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      toast.error(
        t(
          "Koneksi internet diperlukan untuk mengirim broadcast ke staf.",
          "An internet connection is required to send a broadcast to staff."
        )
      )
      return
    }

    setSending(true)
    try {
      const row: DbNotification = {
        id: generateUuid(),
        store_id: storeId,
        user_id: null,
        type: dbType,
        title: cleanTitle,
        message: cleanMessage,
        image_url: null,
        metadata: { broadcast_kind: type },
        is_read: false,
        created_at: new Date().toISOString(),
      }
      const { error } = await supabase.from("notifications").insert(row)
      if (error) {
        toast.error(
          t(
            `Gagal mengirim broadcast: ${error.message}`,
            `Failed to send broadcast: ${error.message}`
          )
        )
        return
      }
      const prev =
        localDb.readStoreScopedJson<DbNotification[]>(
          "db_notifications",
          storeId
        ) ?? []
      localDb.writeStoreScopedJson("db_notifications", storeId, [row, ...prev])
      toast.success(
        t(
          `Broadcast "${cleanTitle}" terkirim ke seluruh staf toko`,
          `Broadcast "${cleanTitle}" sent to all store staff`
        )
      )
      setTitle("")
      setMessage("")
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pb-8 lg:px-6">
      <PageAppBar
        title={t("Kirim Broadcast", "Send Broadcast")}
        centerTitle
        backIcon="arrow"
        onBack={onBack}
        backAriaLabel={t("Kembali", "Back")}
      />

      {/* Intro */}
      <div className="space-y-1">
        <h2 className="text-[22px] font-extrabold leading-tight tracking-tight text-neutral-950 dark:text-foreground">
          {t("Broadcast Notifikasi", "Broadcast Notification")}
        </h2>
        <p className="text-[13.5px] leading-relaxed text-neutral-500 dark:text-muted-foreground">
          {t(
            "Kirim notifikasi real-time yang akan langsung muncul di perangkat seluruh staf toko.",
            "Send a real-time notification that appears immediately on all store staff devices."
          )}
        </p>
      </div>

      {/* Live Preview */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5 px-0.5 text-[11px] font-bold tracking-[0.1em] text-neutral-500 uppercase dark:text-muted-foreground">
          <EyeIcon className="size-3.5" />
          <span>
            {t(
              "Pratinjau Notifikasi (Live Preview)",
              "Notification Preview (Live Preview)"
            )}
          </span>
        </div>

        <div
          className={cn(
            "flex items-start gap-3.5 rounded-[20px] border bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.025)] transition-colors dark:bg-card",
            activeMeta.cardBorder
          )}
        >
          <div
            className={cn(
              "flex size-11 shrink-0 items-center justify-center rounded-full transition-colors",
              activeMeta.iconBg,
              activeMeta.iconColor
            )}
          >
            <ActiveIcon className="size-5 stroke-[2]" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p
                className={cn(
                  "truncate text-[14.5px] font-extrabold leading-tight",
                  title.trim()
                    ? "text-neutral-950 dark:text-foreground"
                    : "text-neutral-300 dark:text-muted-foreground/50"
                )}
              >
                {title.trim() ||
                  t("Judul Notifikasi Anda", "Your Notification Title")}
              </p>
              <span
                className={cn(
                  "mt-1 size-2 shrink-0 rounded-full",
                  activeMeta.dotColor
                )}
              />
            </div>

            <p
              className={cn(
                "mt-1 line-clamp-3 text-[12.5px] leading-relaxed",
                message.trim()
                  ? "text-neutral-600 dark:text-muted-foreground"
                  : "text-neutral-300 dark:text-muted-foreground/50"
              )}
            >
              {message.trim() ||
                t(
                  "Isi pesan broadcast yang akan Anda kirim ke seluruh staf toko akan muncul di sini...",
                  "The broadcast message you send to all store staff will appear here..."
                )}
            </p>

            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-neutral-400">
                {t("Baru Saja", "Just Now")}
              </span>
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[10.5px] font-bold",
                  activeMeta.badgeClass
                )}
              >
                {t(activeMeta.labelId, activeMeta.labelEn)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Form Broadcast */}
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label className="text-[13px] font-bold text-neutral-900 dark:text-foreground">
            {t("Tipe Pemberitahuan", "Notification Type")}
          </Label>
          <Select
            value={type}
            onValueChange={(v) => {
              if (
                v === "pengumuman" ||
                v === "penting" ||
                v === "promo" ||
                v === "pemeliharaan"
              ) {
                setType(v)
              }
            }}
          >
            <SelectTrigger className="h-11 w-full rounded-[14px] border-neutral-200/80 bg-white px-3.5 text-sm font-semibold data-[size=default]:h-11 dark:border-border dark:bg-card">
              <SelectValue>
                <span className="flex items-center gap-2">
                  <ActiveIcon className={cn("size-4", activeMeta.iconColor)} />
                  <span>{t(activeMeta.labelId, activeMeta.labelEn)}</span>
                </span>
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {BROADCAST_TYPES.map((opt) => {
                const OptIcon = opt.icon
                return (
                  <SelectItem key={opt.id} value={opt.id}>
                    <span className="flex items-center gap-2">
                      <OptIcon className={cn("size-4", opt.iconColor)} />
                      <span>{t(opt.labelId, opt.labelEn)}</span>
                    </span>
                  </SelectItem>
                )
              })}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label
            htmlFor="broadcast-title"
            className="text-[13px] font-bold text-neutral-900 dark:text-foreground"
          >
            {t("Judul Notifikasi", "Notification Title")}
          </Label>
          <Input
            id="broadcast-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t(
              "Masukkan judul pemberitahuan",
              "Enter notification title"
            )}
            className="h-11 rounded-[14px] border-neutral-200/80 bg-white text-sm dark:border-border dark:bg-card"
          />
        </div>

        <div className="space-y-1.5">
          <Label
            htmlFor="broadcast-message"
            className="text-[13px] font-bold text-neutral-900 dark:text-foreground"
          >
            {t("Pesan / Isi Notifikasi", "Message / Notification Body")}
          </Label>
          <textarea
            id="broadcast-message"
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t(
              "Ketik pesan yang ingin Anda sampaikan...",
              "Type the message you want to send..."
            )}
            className="flex w-full resize-none rounded-[14px] border border-neutral-200/80 bg-white px-3.5 py-3 text-sm leading-relaxed text-neutral-950 outline-none placeholder:text-neutral-400 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:border-border dark:bg-card dark:text-foreground"
          />
        </div>
      </div>

      {/* Tombol Kirim */}
      <button
        type="button"
        disabled={sending}
        onClick={() => void handleSend()}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-[#A3E60D] text-[14.5px] font-extrabold text-neutral-950 transition-colors hover:bg-[#95D60A] active:scale-[0.99] disabled:opacity-60"
      >
        <MegaphoneIcon className="size-4.5 stroke-[2.2]" />
        <span>
          {sending
            ? t("Mengirim...", "Sending...")
            : t("Kirim Broadcast Sekarang", "Send Broadcast Now")}
        </span>
      </button>
    </div>
  )
}
