import * as React from "react"
import { toast } from "sonner"
import { PageAppBar } from "@/components/page-app-bar"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DEFAULT_STORE_SETTINGS,
  type PosStoreSettings,
} from "@/lib/pos-settings"
import { cn } from "@/lib/utils"
import {
  CameraIcon,
  ClockIcon,
  InfoIcon,
  MapIcon,
  MapPinIcon,
  PhoneIcon,
  SaveIcon,
  StoreIcon,
  Trash2Icon,
} from "lucide-react"

const DAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"] as const

const TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => {
  const hh = String(Math.floor(i / 2)).padStart(2, "0")
  const mm = i % 2 === 0 ? "00" : "30"
  return `${hh}:${mm}`
})

const PROVINCE_CITIES: Record<string, string[]> = {
  Aceh: ["Kota Banda Aceh", "Kota Langsa", "Kota Lhokseumawe", "Aceh Besar"],
  "Sumatera Utara": ["Kota Medan", "Kota Binjai", "Kota Pematangsiantar", "Deli Serdang"],
  "Sumatera Barat": ["Kota Padang", "Kota Bukittinggi", "Kota Payakumbuh"],
  Riau: ["Kota Pekanbaru", "Kota Dumai", "Kampar"],
  "DKI Jakarta": [
    "Jakarta Pusat",
    "Jakarta Selatan",
    "Jakarta Barat",
    "Jakarta Timur",
    "Jakarta Utara",
  ],
  "Jawa Barat": ["Kota Bandung", "Kota Bekasi", "Kota Depok", "Kota Bogor", "Kota Cimahi"],
  "Jawa Tengah": ["Kota Semarang", "Kota Surakarta", "Kota Magelang", "Banyumas"],
  "DI Yogyakarta": ["Kota Yogyakarta", "Sleman", "Bantul"],
  "Jawa Timur": ["Kota Surabaya", "Kota Malang", "Kota Kediri", "Sidoarjo"],
  Banten: ["Kota Tangerang", "Kota Tangerang Selatan", "Kota Serang"],
  Bali: ["Kota Denpasar", "Badung", "Gianyar"],
  "Kalimantan Timur": ["Kota Samarinda", "Kota Balikpapan", "Kota Bontang"],
  "Sulawesi Selatan": ["Kota Makassar", "Kota Parepare", "Gowa"],
}

const PROVINCES = Object.keys(PROVINCE_CITIES)

function StoreLogoMark({ src }: { src?: string }) {
  if (src) {
    return (
      <img
        src={src}
        alt="Logo toko"
        className="size-full object-cover"
      />
    )
  }
  return (
    <svg viewBox="0 0 36 36" fill="none" className="size-9" aria-hidden="true">
      <defs>
        <linearGradient id="storeLogoGrad" x1="4" y1="4" x2="32" y2="32">
          <stop offset="0%" stopColor="#E879F9" />
          <stop offset="50%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
      </defs>
      <path
        d="M9 17.5C9 12.25 13.25 8 18.5 8H24.5C26.43 8 28 9.57 28 11.5C28 13.43 26.43 15 24.5 15H17.5C15.57 15 14 16.57 14 18.5"
        stroke="url(#storeLogoGrad)"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <path
        d="M27 18.5C27 23.75 22.75 28 17.5 28H11.5C9.57 28 8 26.43 8 24.5C8 22.57 9.57 21 11.5 21H18.5C20.43 21 22 19.43 22 17.5"
        stroke="url(#storeLogoGrad)"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
    </svg>
  )
}

function normalizeSettings(s: PosStoreSettings): PosStoreSettings {
  const province = s.province && PROVINCE_CITIES[s.province] ? s.province : "DKI Jakarta"
  const cities = PROVINCE_CITIES[province] ?? []
  const city = s.city && cities.includes(s.city) ? s.city : (cities[0] ?? "")
  return {
    ...DEFAULT_STORE_SETTINGS,
    ...s,
    province,
    city,
    operatingDays:
      Array.isArray(s.operatingDays) && s.operatingDays.length > 0
        ? s.operatingDays
        : [...(DEFAULT_STORE_SETTINGS.operatingDays ?? DAYS)],
    openTime: s.openTime || "08:00",
    closeTime: s.closeTime || "21:00",
    businessType: s.businessType || "RETAIL",
    logo: s.logo || "",
  }
}

export function PosSettingsView({
  settings,
  onSaveSettings,
  onBack,
}: {
  settings: PosStoreSettings
  onSaveSettings: (next: PosStoreSettings) => void
  onBack?: () => void
}) {
  const [draft, setDraft] = React.useState<PosStoreSettings>(() =>
    normalizeSettings(settings)
  )
  const [confirmDeleteOpen, setConfirmDeleteOpen] = React.useState(false)
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)

  React.useEffect(() => {
    setDraft(normalizeSettings(settings))
  }, [settings])

  const normalizedOriginal = React.useMemo(
    () => normalizeSettings(settings),
    [settings]
  )

  const isDirty = React.useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(normalizedOriginal),
    [draft, normalizedOriginal]
  )

  const operatingDays = draft.operatingDays ?? [...DAYS]
  const cityOptions = PROVINCE_CITIES[draft.province ?? "DKI Jakarta"] ?? []

  const toggleDay = (day: string) => {
    setDraft((prev) => {
      const current = prev.operatingDays ?? [...DAYS]
      const exists = current.includes(day)
      const next = exists
        ? current.filter((d) => d !== day)
        : DAYS.filter((d) => d === day || current.includes(d))
      return { ...prev, operatingDays: next }
    })
  }

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast.error("File harus berupa gambar")
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Ukuran logo maksimal 2 MB")
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setDraft((prev) => ({ ...prev, logo: reader.result as string }))
      }
    }
    reader.readAsDataURL(file)
    e.target.value = ""
  }

  const handleSave = () => {
    if (!draft.storeName.trim()) {
      toast.error("Nama toko tidak boleh kosong")
      return
    }
    if (operatingDays.length === 0) {
      toast.error("Pilih minimal 1 hari operasional buka")
      return
    }
    const next: PosStoreSettings = {
      ...draft,
      storeName: draft.storeName.trim(),
      phone: draft.phone.trim(),
      address: draft.address.trim(),
    }
    onSaveSettings(next)
    toast.success("Informasi toko berhasil disimpan")
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pb-8 lg:px-6">
      <PageAppBar
        title="Informasi Toko"
        centerTitle
        backIcon="arrow"
        onBack={onBack}
        backAriaLabel="Kembali"
      />

      {/* Card 1: Identitas & Logo Toko */}
      <div className="flex items-center gap-4 rounded-[22px] border border-neutral-100 bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          aria-label="Ubah logo toko"
          className="relative flex size-[68px] shrink-0 items-center justify-center overflow-hidden rounded-[18px] bg-[#0B0D12] shadow-sm transition-transform active:scale-95"
        >
          <StoreLogoMark src={draft.logo} />
          <span className="absolute right-0.5 bottom-0.5 flex size-6 items-center justify-center rounded-full bg-neutral-900 text-white ring-2 ring-white dark:ring-card">
            <CameraIcon className="size-3 stroke-[2.2]" />
          </span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleLogoChange}
        />

        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
            {draft.storeName.trim() || "Nama Toko"}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-[10.5px] font-bold tracking-[0.06em] text-neutral-600 uppercase dark:border-border dark:bg-muted dark:text-muted-foreground">
              <StoreIcon className="size-3" />
              {draft.businessType || "RETAIL"}
            </span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-[12.5px] font-bold text-[#2563EB] transition-colors hover:underline dark:text-blue-400"
            >
              Ubah Logo
            </button>
          </div>
        </div>
      </div>

      {/* Card 2: Detail Informasi Toko */}
      <div className="space-y-4 rounded-[22px] border border-neutral-100 bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
        <div className="flex items-center gap-2">
          <InfoIcon className="size-4.5 text-neutral-800 stroke-[2] dark:text-foreground" />
          <h2 className="text-[15.5px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
            Detail Informasi Toko
          </h2>
        </div>

        <div className="space-y-3.5">
          {/* Nama Toko */}
          <div className="space-y-1.5">
            <Label
              htmlFor="store-name"
              className="text-[12.5px] font-bold text-neutral-800 dark:text-foreground"
            >
              Nama Toko
            </Label>
            <div className="relative">
              <StoreIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-neutral-400" />
              <Input
                id="store-name"
                value={draft.storeName}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, storeName: e.target.value }))
                }
                placeholder="Nama toko Anda"
                className="h-11 rounded-[14px] border-neutral-200/80 bg-white pl-10 text-sm dark:border-border dark:bg-background"
              />
            </div>
          </div>

          {/* Nomor Telepon / WhatsApp */}
          <div className="space-y-1.5">
            <Label
              htmlFor="store-phone"
              className="text-[12.5px] font-bold text-neutral-800 dark:text-foreground"
            >
              Nomor Telepon / WhatsApp
            </Label>
            <div className="relative">
              <PhoneIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-neutral-400" />
              <Input
                id="store-phone"
                value={draft.phone}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, phone: e.target.value }))
                }
                placeholder="08xxxxxxxxxx"
                className="h-11 rounded-[14px] border-neutral-200/80 bg-white pl-10 text-sm tabular-nums dark:border-border dark:bg-background"
              />
            </div>
          </div>

          {/* Alamat Lengkap */}
          <div className="space-y-1.5">
            <Label
              htmlFor="store-address"
              className="text-[12.5px] font-bold text-neutral-800 dark:text-foreground"
            >
              Alamat Lengkap
            </Label>
            <div className="relative">
              <MapPinIcon className="pointer-events-none absolute top-3.5 left-3.5 size-4 text-neutral-400" />
              <textarea
                id="store-address"
                rows={2}
                value={draft.address}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, address: e.target.value }))
                }
                placeholder="Jalan, nomor, kelurahan..."
                className="flex w-full resize-none rounded-[14px] border border-neutral-200/80 bg-white py-2.5 pr-3.5 pl-10 text-sm leading-relaxed text-neutral-950 outline-none placeholder:text-neutral-400 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:border-border dark:bg-background dark:text-foreground"
              />
            </div>
          </div>

          {/* Provinsi */}
          <div className="space-y-1.5">
            <Label className="text-[12.5px] font-bold text-neutral-800 dark:text-foreground">
              Provinsi
            </Label>
            <div className="relative">
              <MapIcon className="pointer-events-none absolute top-1/2 left-3.5 z-10 size-4 -translate-y-1/2 text-neutral-400" />
              <Select
                value={draft.province ?? "DKI Jakarta"}
                onValueChange={(val) => {
                  if (!val) return
                  const nextCities = PROVINCE_CITIES[val] ?? []
                  setDraft((prev) => ({
                    ...prev,
                    province: val,
                    city: nextCities[0] ?? "",
                  }))
                }}
              >
                <SelectTrigger className="h-11 w-full rounded-[14px] border-neutral-200/80 bg-white pl-10 text-sm font-medium data-[size=default]:h-11 dark:border-border dark:bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PROVINCES.map((prov) => (
                    <SelectItem key={prov} value={prov}>
                      {prov}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Kota / Kabupaten */}
          <div className="space-y-1.5">
            <Label className="text-[12.5px] font-bold text-neutral-800 dark:text-foreground">
              Kota / Kabupaten
            </Label>
            <div className="relative">
              <MapPinIcon className="pointer-events-none absolute top-1/2 left-3.5 z-10 size-4 -translate-y-1/2 text-neutral-400" />
              <Select
                value={draft.city ?? cityOptions[0] ?? ""}
                onValueChange={(val) => {
                  if (val) setDraft((prev) => ({ ...prev, city: val }))
                }}
              >
                <SelectTrigger className="h-11 w-full rounded-[14px] border-neutral-200/80 bg-white pl-10 text-sm font-medium data-[size=default]:h-11 dark:border-border dark:bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {cityOptions.map((city) => (
                    <SelectItem key={city} value={city}>
                      {city}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </div>

      {/* Card 3: Jadwal & Jam Operasional */}
      <div className="space-y-4 rounded-[22px] border border-neutral-100 bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ClockIcon className="size-4.5 text-neutral-800 stroke-[2] dark:text-foreground" />
              <h2 className="text-[15.5px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                Jadwal &amp; Jam Operasional
              </h2>
            </div>
            <span className="shrink-0 rounded-full bg-[#EEF9CE] px-2.5 py-0.5 text-[11px] font-bold text-[#3F6212] tabular-nums dark:bg-lime-500/20 dark:text-lime-300">
              {operatingDays.length}/7 Hari
            </span>
          </div>
          <p className="text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
            Jadwal buka toko untuk operasional dan laporan penjualan
          </p>
        </div>

        {/* Hari Operasional Buka */}
        <div className="space-y-2">
          <p className="text-[12.5px] font-bold text-neutral-800 dark:text-foreground">
            Hari Operasional Buka
          </p>
          <div className="grid grid-cols-7 gap-1.5">
            {DAYS.map((day) => {
              const isActive = operatingDays.includes(day)
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(day)}
                  aria-pressed={isActive}
                  className={cn(
                    "flex h-10 items-center justify-center rounded-[11px] text-[12.5px] font-bold transition-all active:scale-95",
                    isActive
                      ? "bg-[#A3E60D] text-neutral-950 shadow-[0_2px_8px_rgba(163,230,13,0.28)]"
                      : "border border-neutral-200/80 bg-neutral-50 text-neutral-500 hover:bg-neutral-100 dark:border-border dark:bg-muted/50 dark:text-muted-foreground"
                  )}
                >
                  {day}
                </button>
              )
            })}
          </div>
        </div>

        {/* Jam Operasional Harian */}
        <div className="space-y-2">
          <p className="text-[12.5px] font-bold text-neutral-800 dark:text-foreground">
            Jam Operasional Harian
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <span className="text-[11.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                Buka Pukul
              </span>
              <Select
                value={draft.openTime ?? "08:00"}
                onValueChange={(val) => {
                  if (val) setDraft((prev) => ({ ...prev, openTime: val }))
                }}
              >
                <SelectTrigger className="h-11 w-full rounded-[14px] border-neutral-200/80 bg-white px-3.5 text-sm font-bold tabular-nums data-[size=default]:h-11 dark:border-border dark:bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIME_OPTIONS.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <span className="text-[11.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                Tutup Pukul
              </span>
              <Select
                value={draft.closeTime ?? "21:00"}
                onValueChange={(val) => {
                  if (val) setDraft((prev) => ({ ...prev, closeTime: val }))
                }}
              >
                <SelectTrigger className="h-11 w-full rounded-[14px] border-neutral-200/80 bg-white px-3.5 text-sm font-bold tabular-nums data-[size=default]:h-11 dark:border-border dark:bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIME_OPTIONS.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </div>

      {/* Card 4: Hapus Toko Ini */}
      <div className="flex items-center justify-between gap-3 rounded-[20px] border border-red-200/80 bg-red-50/40 p-4 dark:border-red-500/30 dark:bg-red-500/10">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-red-100/80 text-[#EF4444] dark:bg-red-500/20 dark:text-red-400">
            <Trash2Icon className="size-4.5 stroke-[2]" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-extrabold text-[#DC2626] dark:text-red-400">
              Hapus Toko Ini
            </p>
            <p className="truncate text-[12px] font-medium text-red-500/90 dark:text-red-300/80">
              Hapus toko dan sembunyikan dari staf
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setConfirmDeleteOpen(true)}
          className="h-9 shrink-0 rounded-[11px] bg-[#EF4444] px-4 text-[13px] font-bold text-white shadow-sm transition-colors hover:bg-[#DC2626] active:scale-95"
        >
          Hapus
        </button>
      </div>

      {/* Tombol Simpan Perubahan */}
      <button
        type="button"
        disabled={!isDirty}
        onClick={handleSave}
        className={cn(
          "flex h-12 w-full items-center justify-center gap-2 rounded-[14px] text-[14.5px] font-bold transition-all",
          isDirty
            ? "bg-[#A3E60D] text-neutral-950 shadow-[0_6px_18px_rgba(163,230,13,0.3)] hover:bg-[#95D60A] active:scale-[0.99]"
            : "bg-[#E5E9F0] text-[#94A3B8] dark:bg-muted dark:text-muted-foreground"
        )}
      >
        <SaveIcon className="size-4 stroke-[2.2]" />
        <span>Simpan Perubahan</span>
      </button>

      {/* Konfirmasi Hapus Toko */}
      <Drawer open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <DrawerContent className="sm:mx-auto sm:max-w-md sm:border-x">
          <DrawerHeader className="px-5 pt-4 pb-2 text-left">
            <DrawerTitle className="text-[17px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
              Hapus Toko Ini?
            </DrawerTitle>
            <DrawerDescription className="text-[13px] text-neutral-500 dark:text-muted-foreground">
              Tindakan ini akan menyembunyikan toko{" "}
              <span className="font-bold text-neutral-900 dark:text-foreground">
                {draft.storeName || "ini"}
              </span>{" "}
              dari daftar staf.
            </DrawerDescription>
          </DrawerHeader>
          <DrawerFooter className="flex-row gap-2.5 px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <DrawerClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 flex-1 rounded-[14px] font-bold"
                />
              }
            >
              Batal
            </DrawerClose>
            <Button
              type="button"
              onClick={() => {
                setConfirmDeleteOpen(false)
                toast.info(
                  "Fitur hapus toko belum terhubung ke backend/autentikasi."
                )
              }}
              className="h-11 flex-1 rounded-[14px] bg-[#EF4444] font-bold text-white hover:bg-[#DC2626]"
            >
              Ya, Hapus
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  )
}
