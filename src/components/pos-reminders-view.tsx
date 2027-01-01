import * as React from "react"
import { toast } from "sonner"
import { PageAppBar } from "@/components/page-app-bar"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useI18n } from "@/hooks/use-app-lang"
import { ensureAndroidPermission } from "@/lib/android-permissions"
import {
  loadReminders,
  playReminderSound,
  saveReminders,
  type ReminderSettings,
} from "@/lib/pos-reminders"
import { cn } from "@/lib/utils"
import {
  BellIcon,
  BellRingIcon,
  ClockIcon,
  PackageXIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  SaveIcon,
  Volume2Icon,
} from "lucide-react"

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-6 w-11 shrink-0 rounded-full transition-colors",
        checked ? "bg-[#A3E60D]" : "bg-neutral-200 dark:bg-muted"
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-sm transition-transform",
          checked && "translate-x-5"
        )}
      />
    </button>
  )
}

export function PosRemindersView({
  storeId = "default",
  onBack,
}: {
  storeId?: string
  onBack?: () => void
}) {
  const { t } = useI18n()
  const [saved, setSaved] = React.useState<ReminderSettings>(() =>
    loadReminders(storeId)
  )
  const [draft, setDraft] = React.useState<ReminderSettings>(saved)

  React.useEffect(() => {
    const next = loadReminders(storeId)
    setSaved(next)
    setDraft(next)
  }, [storeId])

  const isDirty = React.useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(saved),
    [draft, saved]
  )

  const handleSave = () => {
    saveReminders(draft, storeId)
    setSaved(draft)
    toast.success(
      t(
        "Pengaturan notifikasi & pengingat disimpan",
        "Notification & reminder settings saved"
      )
    )
  }

  const handleTestNotification = async () => {
    if (draft.soundEnabled) {
      playReminderSound()
    }
    if (draft.systemPush) {
      const granted = await ensureAndroidPermission("notifications")
      if (!granted) {
        toast.error(
          t(
            "Izin notifikasi belum diberikan.",
            "Notification permission has not been granted."
          )
        )
        return
      }
    }
    if (
      draft.systemPush &&
      typeof window !== "undefined" &&
      "Notification" in window
    ) {
      const notifTitle = t(
        "ZelloPOS — Notifikasi Uji",
        "ZelloPOS — Test Notification"
      )
      const notifBody = t(
        `Pengingat stok rendah (ambang ≤ ${draft.lowStockThreshold}) & laporan harian aktif.`,
        `Low stock alerts (threshold ≤ ${draft.lowStockThreshold}) & daily summary are active.`
      )
      if (Notification.permission === "granted") {
        new Notification(notifTitle, { body: notifBody })
      } else if (Notification.permission === "default") {
        void Notification.requestPermission().then((perm) => {
          if (perm === "granted") {
            new Notification(notifTitle, { body: notifBody })
          }
        })
      }
    }
    toast.success(t("Notifikasi Uji", "Test Notification"), {
      description: t(
        `Ambang stok rendah ≤ ${draft.lowStockThreshold} • Laporan harian ${draft.dailySummaryTime}.`,
        `Low stock threshold ≤ ${draft.lowStockThreshold} • Daily summary ${draft.dailySummaryTime}.`
      ),
    })
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pb-8 lg:px-6">
      <PageAppBar
        title={t("Notifikasi & Pengingat", "Notifications & Reminders")}
        centerTitle
        backIcon="arrow"
        onBack={onBack}
        backAriaLabel={t("Kembali", "Back")}
      />

      {/* Card 1: Peringatan Stok & Operasional */}
      <div className="space-y-1 rounded-[20px] border border-neutral-100 bg-white p-4 dark:border-border dark:bg-card">
        <div className="mb-2 flex items-center gap-2 px-1">
          <BellRingIcon className="size-4 text-[#6FA800] stroke-[2]" />
          <h2 className="text-[13.5px] font-bold text-neutral-950 dark:text-foreground">
            {t("Peringatan Stok & Operasional", "Stock & Operational Alerts")}
          </h2>
        </div>

        <div className="divide-y divide-neutral-100 dark:divide-border">
          {/* Stok Rendah */}
          <div className="py-3 first:pt-1">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <PackageXIcon className="mt-0.5 size-4 shrink-0 text-amber-500" />
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-neutral-950 dark:text-foreground">
                    {t("Peringatan Stok Rendah", "Low Stock Alert")}
                  </p>
                  <p className="text-[12px] text-neutral-500 dark:text-muted-foreground">
                    {t(
                      "Beri tahu saat stok produk mendekati habis",
                      "Notify when product stock is running low"
                    )}
                  </p>
                </div>
              </div>
              <ToggleSwitch
                checked={draft.lowStock}
                onChange={(v) => setDraft((p) => ({ ...p, lowStock: v }))}
                label={t("Peringatan stok rendah", "Low stock alert")}
              />
            </div>

            {draft.lowStock && (
              <div className="mt-2.5 flex items-center justify-between gap-3 pl-7">
                <span className="text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                  {t("Batas minimum stok", "Minimum stock threshold")}
                </span>
                <Select
                  value={String(draft.lowStockThreshold)}
                  onValueChange={(v) => {
                    if (v) {
                      setDraft((p) => ({
                        ...p,
                        lowStockThreshold: Number(v),
                      }))
                    }
                  }}
                >
                  <SelectTrigger className="h-8 w-[108px] rounded-[10px] text-[12px] font-semibold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="5">&le; 5 pcs</SelectItem>
                    <SelectItem value="10">&le; 10 pcs</SelectItem>
                    <SelectItem value="15">&le; 15 pcs</SelectItem>
                    <SelectItem value="20">&le; 20 pcs</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* Stok Habis */}
          <div className="flex items-center justify-between gap-3 py-3">
            <div className="flex min-w-0 items-start gap-3">
              <PackageXIcon className="mt-0.5 size-4 shrink-0 text-red-500" />
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-neutral-950 dark:text-foreground">
                  {t("Produk Stok Habis", "Out of Stock Products")}
                </p>
                <p className="text-[12px] text-neutral-500 dark:text-muted-foreground">
                  {t(
                    "Notifikasi segera saat stok mencapai 0 pcs",
                    "Immediate alert when stock reaches 0 pcs"
                  )}
                </p>
              </div>
            </div>
            <ToggleSwitch
              checked={draft.outOfStock}
              onChange={(v) => setDraft((p) => ({ ...p, outOfStock: v }))}
              label={t("Produk stok habis", "Out of stock products")}
            />
          </div>

          {/* Antrean Sync */}
          <div className="flex items-center justify-between gap-3 py-3">
            <div className="flex min-w-0 items-start gap-3">
              <RefreshCwIcon className="mt-0.5 size-4 shrink-0 text-blue-500" />
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-neutral-950 dark:text-foreground">
                  {t("Antrean Sync Tertunda", "Pending Sync Queue")}
                </p>
                <p className="text-[12px] text-neutral-500 dark:text-muted-foreground">
                  {t(
                    "Ingatkan jika ada transaksi belum tersinkron",
                    "Remind when there are unsynced transactions"
                  )}
                </p>
              </div>
            </div>
            <ToggleSwitch
              checked={draft.pendingSync}
              onChange={(v) => setDraft((p) => ({ ...p, pendingSync: v }))}
              label={t("Antrean sync tertunda", "Pending sync queue")}
            />
          </div>

          {/* Void & Refund */}
          <div className="flex items-center justify-between gap-3 py-3 last:pb-1">
            <div className="flex min-w-0 items-start gap-3">
              <RotateCcwIcon className="mt-0.5 size-4 shrink-0 text-neutral-500" />
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-neutral-950 dark:text-foreground">
                  {t("Aktivitas Void & Refund", "Void & Refund Activity")}
                </p>
                <p className="text-[12px] text-neutral-500 dark:text-muted-foreground">
                  {t(
                    "Pantau setiap pembatalan transaksi kasir",
                    "Monitor every cancelled cashier transaction"
                  )}
                </p>
              </div>
            </div>
            <ToggleSwitch
              checked={draft.voidAlert}
              onChange={(v) => setDraft((p) => ({ ...p, voidAlert: v }))}
              label={t("Aktivitas void dan refund", "Void and refund activity")}
            />
          </div>
        </div>
      </div>

      {/* Card 2: Pengingat Rutin & Laporan */}
      <div className="space-y-1 rounded-[20px] border border-neutral-100 bg-white p-4 dark:border-border dark:bg-card">
        <div className="mb-2 flex items-center gap-2 px-1">
          <ClockIcon className="size-4 text-[#6FA800] stroke-[2]" />
          <h2 className="text-[13.5px] font-bold text-neutral-950 dark:text-foreground">
            {t("Pengingat Rutin", "Routine Reminders")}
          </h2>
        </div>

        <div className="divide-y divide-neutral-100 dark:divide-border">
          {/* Ringkasan Harian */}
          <div className="py-3 first:pt-1">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-neutral-950 dark:text-foreground">
                  {t("Ringkasan Penjualan Harian", "Daily Sales Summary")}
                </p>
                <p className="text-[12px] text-neutral-500 dark:text-muted-foreground">
                  {t(
                    "Rekap omzet & transaksi setiap malam",
                    "Revenue & transaction recap every night"
                  )}
                </p>
              </div>
              <ToggleSwitch
                checked={draft.dailySummary}
                onChange={(v) => setDraft((p) => ({ ...p, dailySummary: v }))}
                label={t("Ringkasan penjualan harian", "Daily sales summary")}
              />
            </div>

            {draft.dailySummary && (
              <div className="mt-2.5 flex items-center justify-between gap-3">
                <span className="text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                  {t("Jam pengingat", "Reminder time")}
                </span>
                <Select
                  value={draft.dailySummaryTime}
                  onValueChange={(v) => {
                    if (v) setDraft((p) => ({ ...p, dailySummaryTime: v }))
                  }}
                >
                  <SelectTrigger className="h-8 w-[108px] rounded-[10px] text-[12px] font-semibold tabular-nums">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="20:00">20:00</SelectItem>
                    <SelectItem value="21:00">21:00</SelectItem>
                    <SelectItem value="21:30">21:30</SelectItem>
                    <SelectItem value="22:00">22:00</SelectItem>
                    <SelectItem value="23:00">23:00</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* Tutup Kasir */}
          <div className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold text-neutral-950 dark:text-foreground">
                {t("Pengingat Tutup Kasir", "Shift Closing Reminder")}
              </p>
              <p className="text-[12px] text-neutral-500 dark:text-muted-foreground">
                {t(
                  "Ingatkan staf sebelum jam tutup toko",
                  "Remind staff before store closing time"
                )}
              </p>
            </div>
            <ToggleSwitch
              checked={draft.shiftClosing}
              onChange={(v) => setDraft((p) => ({ ...p, shiftClosing: v }))}
              label={t("Pengingat tutup kasir", "Shift closing reminder")}
            />
          </div>

          {/* Status Langganan */}
          <div className="flex items-center justify-between gap-3 py-3 last:pb-1">
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold text-neutral-950 dark:text-foreground">
                {t(
                  "Status Langganan & Tagihan",
                  "Subscription & Billing Status"
                )}
              </p>
              <p className="text-[12px] text-neutral-500 dark:text-muted-foreground">
                {t(
                  "Pemberitahuan masa aktif paket toko",
                  "Store plan expiration notifications"
                )}
              </p>
            </div>
            <ToggleSwitch
              checked={draft.subscriptionAlert}
              onChange={(v) =>
                setDraft((p) => ({ ...p, subscriptionAlert: v }))
              }
              label={t("Status langganan", "Subscription status")}
            />
          </div>
        </div>
      </div>

      {/* Card 3: Preferensi Notifikasi */}
      <div className="space-y-1 rounded-[20px] border border-neutral-100 bg-white p-4 dark:border-border dark:bg-card">
        <div className="mb-2 flex items-center gap-2 px-1">
          <Volume2Icon className="size-4 text-[#6FA800] stroke-[2]" />
          <h2 className="text-[13.5px] font-bold text-neutral-950 dark:text-foreground">
            {t("Preferensi", "Preferences")}
          </h2>
        </div>

        <div className="divide-y divide-neutral-100 dark:divide-border">
          <div className="flex items-center justify-between gap-3 py-3 first:pt-1">
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold text-neutral-950 dark:text-foreground">
                {t("Suara Notifikasi", "Notification Sound")}
              </p>
              <p className="text-[12px] text-neutral-500 dark:text-muted-foreground">
                {t(
                  "Putar bunyi saat ada peringatan baru",
                  "Play sound when a new alert arrives"
                )}
              </p>
            </div>
            <ToggleSwitch
              checked={draft.soundEnabled}
              onChange={(v) => setDraft((p) => ({ ...p, soundEnabled: v }))}
              label={t("Suara notifikasi", "Notification sound")}
            />
          </div>

          <div className="flex items-center justify-between gap-3 py-3 last:pb-1">
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold text-neutral-950 dark:text-foreground">
                {t("Notifikasi Sistem", "System Notifications")}
              </p>
              <p className="text-[12px] text-neutral-500 dark:text-muted-foreground">
                {t(
                  "Tampilkan banner notifikasi perangkat",
                  "Show device notification banners"
                )}
              </p>
            </div>
            <ToggleSwitch
              checked={draft.systemPush}
              onChange={(v) => setDraft((p) => ({ ...p, systemPush: v }))}
              label={t("Notifikasi sistem", "System notifications")}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handleTestNotification}
          className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-[12px] border border-neutral-200/80 bg-neutral-50 text-[12.5px] font-semibold text-neutral-700 transition-colors hover:bg-neutral-100 active:scale-[0.99] dark:border-border dark:bg-muted/40 dark:text-foreground"
        >
          <BellIcon className="size-3.5" />
          <span>{t("Kirim Notifikasi Uji", "Send Test Notification")}</span>
        </button>
      </div>

      {/* Tombol Simpan */}
      <button
        type="button"
        disabled={!isDirty}
        onClick={handleSave}
        className={cn(
          "flex h-11 w-full items-center justify-center gap-2 rounded-[14px] text-[13.5px] font-bold transition-all",
          isDirty
            ? "bg-[#A3E60D] text-neutral-950 hover:bg-[#95D60A] active:scale-[0.99]"
            : "bg-neutral-100 text-neutral-400 dark:bg-muted dark:text-muted-foreground"
        )}
      >
        <SaveIcon className="size-4 stroke-[2.2]" />
        <span>{t("Simpan Pengaturan", "Save Settings")}</span>
      </button>
    </div>
  )
}
