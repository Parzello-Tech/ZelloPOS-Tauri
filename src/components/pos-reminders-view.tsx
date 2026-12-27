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
    toast.success("Pengaturan notifikasi & pengingat disimpan")
  }

  const handleTestNotification = async () => {
    if (draft.soundEnabled) {
      playReminderSound()
    }
    if (draft.systemPush) {
      const granted = await ensureAndroidPermission("notifications")
      if (!granted) {
        toast.error("Izin notifikasi belum diberikan.")
        return
      }
    }
    if (
      draft.systemPush &&
      typeof window !== "undefined" &&
      "Notification" in window
    ) {
      if (Notification.permission === "granted") {
        new Notification("ZelloPOS — Notifikasi Uji", {
          body: `Pengingat stok rendah (ambang ≤ ${draft.lowStockThreshold}) & laporan harian aktif.`,
        })
      } else if (Notification.permission === "default") {
        void Notification.requestPermission().then((perm) => {
          if (perm === "granted") {
            new Notification("ZelloPOS — Notifikasi Uji", {
              body: `Pengingat stok rendah (ambang ≤ ${draft.lowStockThreshold}) & laporan harian aktif.`,
            })
          }
        })
      }
    }
    toast.success("Notifikasi Uji", {
      description: `Ambang stok rendah ≤ ${draft.lowStockThreshold} • Laporan harian ${draft.dailySummaryTime}.`,
    })
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pb-8 lg:px-6">
      <PageAppBar
        title="Notifikasi & Pengingat"
        centerTitle
        backIcon="arrow"
        onBack={onBack}
        backAriaLabel="Kembali"
      />

      {/* Card 1: Peringatan Stok & Operasional */}
      <div className="space-y-1 rounded-[20px] border border-neutral-100 bg-white p-4 dark:border-border dark:bg-card">
        <div className="mb-2 flex items-center gap-2 px-1">
          <BellRingIcon className="size-4 text-[#6FA800] stroke-[2]" />
          <h2 className="text-[13.5px] font-bold text-neutral-950 dark:text-foreground">
            Peringatan Stok &amp; Operasional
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
                    Peringatan Stok Rendah
                  </p>
                  <p className="text-[12px] text-neutral-500 dark:text-muted-foreground">
                    Beri tahu saat stok produk mendekati habis
                  </p>
                </div>
              </div>
              <ToggleSwitch
                checked={draft.lowStock}
                onChange={(v) => setDraft((p) => ({ ...p, lowStock: v }))}
                label="Peringatan stok rendah"
              />
            </div>

            {draft.lowStock && (
              <div className="mt-2.5 flex items-center justify-between gap-3 pl-7">
                <span className="text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                  Batas minimum stok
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
                  Produk Stok Habis
                </p>
                <p className="text-[12px] text-neutral-500 dark:text-muted-foreground">
                  Notifikasi segera saat stok mencapai 0 pcs
                </p>
              </div>
            </div>
            <ToggleSwitch
              checked={draft.outOfStock}
              onChange={(v) => setDraft((p) => ({ ...p, outOfStock: v }))}
              label="Produk stok habis"
            />
          </div>

          {/* Antrean Sync */}
          <div className="flex items-center justify-between gap-3 py-3">
            <div className="flex min-w-0 items-start gap-3">
              <RefreshCwIcon className="mt-0.5 size-4 shrink-0 text-blue-500" />
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-neutral-950 dark:text-foreground">
                  Antrean Sync Tertunda
                </p>
                <p className="text-[12px] text-neutral-500 dark:text-muted-foreground">
                  Ingatkan jika ada transaksi belum tersinkron
                </p>
              </div>
            </div>
            <ToggleSwitch
              checked={draft.pendingSync}
              onChange={(v) => setDraft((p) => ({ ...p, pendingSync: v }))}
              label="Antrean sync tertunda"
            />
          </div>

          {/* Void & Refund */}
          <div className="flex items-center justify-between gap-3 py-3 last:pb-1">
            <div className="flex min-w-0 items-start gap-3">
              <RotateCcwIcon className="mt-0.5 size-4 shrink-0 text-neutral-500" />
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-neutral-950 dark:text-foreground">
                  Aktivitas Void &amp; Refund
                </p>
                <p className="text-[12px] text-neutral-500 dark:text-muted-foreground">
                  Pantau setiap pembatalan transaksi kasir
                </p>
              </div>
            </div>
            <ToggleSwitch
              checked={draft.voidAlert}
              onChange={(v) => setDraft((p) => ({ ...p, voidAlert: v }))}
              label="Aktivitas void dan refund"
            />
          </div>
        </div>
      </div>

      {/* Card 2: Pengingat Rutin & Laporan */}
      <div className="space-y-1 rounded-[20px] border border-neutral-100 bg-white p-4 dark:border-border dark:bg-card">
        <div className="mb-2 flex items-center gap-2 px-1">
          <ClockIcon className="size-4 text-[#6FA800] stroke-[2]" />
          <h2 className="text-[13.5px] font-bold text-neutral-950 dark:text-foreground">
            Pengingat Rutin
          </h2>
        </div>

        <div className="divide-y divide-neutral-100 dark:divide-border">
          {/* Ringkasan Harian */}
          <div className="py-3 first:pt-1">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-neutral-950 dark:text-foreground">
                  Ringkasan Penjualan Harian
                </p>
                <p className="text-[12px] text-neutral-500 dark:text-muted-foreground">
                  Rekap omzet &amp; transaksi setiap malam
                </p>
              </div>
              <ToggleSwitch
                checked={draft.dailySummary}
                onChange={(v) => setDraft((p) => ({ ...p, dailySummary: v }))}
                label="Ringkasan penjualan harian"
              />
            </div>

            {draft.dailySummary && (
              <div className="mt-2.5 flex items-center justify-between gap-3">
                <span className="text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                  Jam pengingat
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
                Pengingat Tutup Kasir
              </p>
              <p className="text-[12px] text-neutral-500 dark:text-muted-foreground">
                Ingatkan staf sebelum jam tutup toko
              </p>
            </div>
            <ToggleSwitch
              checked={draft.shiftClosing}
              onChange={(v) => setDraft((p) => ({ ...p, shiftClosing: v }))}
              label="Pengingat tutup kasir"
            />
          </div>

          {/* Status Langganan */}
          <div className="flex items-center justify-between gap-3 py-3 last:pb-1">
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold text-neutral-950 dark:text-foreground">
                Status Langganan &amp; Tagihan
              </p>
              <p className="text-[12px] text-neutral-500 dark:text-muted-foreground">
                Pemberitahuan masa aktif paket toko
              </p>
            </div>
            <ToggleSwitch
              checked={draft.subscriptionAlert}
              onChange={(v) =>
                setDraft((p) => ({ ...p, subscriptionAlert: v }))
              }
              label="Status langganan"
            />
          </div>
        </div>
      </div>

      {/* Card 3: Preferensi Notifikasi */}
      <div className="space-y-1 rounded-[20px] border border-neutral-100 bg-white p-4 dark:border-border dark:bg-card">
        <div className="mb-2 flex items-center gap-2 px-1">
          <Volume2Icon className="size-4 text-[#6FA800] stroke-[2]" />
          <h2 className="text-[13.5px] font-bold text-neutral-950 dark:text-foreground">
            Preferensi
          </h2>
        </div>

        <div className="divide-y divide-neutral-100 dark:divide-border">
          <div className="flex items-center justify-between gap-3 py-3 first:pt-1">
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold text-neutral-950 dark:text-foreground">
                Suara Notifikasi
              </p>
              <p className="text-[12px] text-neutral-500 dark:text-muted-foreground">
                Putar bunyi saat ada peringatan baru
              </p>
            </div>
            <ToggleSwitch
              checked={draft.soundEnabled}
              onChange={(v) => setDraft((p) => ({ ...p, soundEnabled: v }))}
              label="Suara notifikasi"
            />
          </div>

          <div className="flex items-center justify-between gap-3 py-3 last:pb-1">
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold text-neutral-950 dark:text-foreground">
                Notifikasi Sistem
              </p>
              <p className="text-[12px] text-neutral-500 dark:text-muted-foreground">
                Tampilkan banner notifikasi perangkat
              </p>
            </div>
            <ToggleSwitch
              checked={draft.systemPush}
              onChange={(v) => setDraft((p) => ({ ...p, systemPush: v }))}
              label="Notifikasi sistem"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handleTestNotification}
          className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-[12px] border border-neutral-200/80 bg-neutral-50 text-[12.5px] font-semibold text-neutral-700 transition-colors hover:bg-neutral-100 active:scale-[0.99] dark:border-border dark:bg-muted/40 dark:text-foreground"
        >
          <BellIcon className="size-3.5" />
          <span>Kirim Notifikasi Uji</span>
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
        <span>Simpan Pengaturan</span>
      </button>
    </div>
  )
}
