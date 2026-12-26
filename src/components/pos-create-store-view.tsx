import * as React from "react"
import { toast } from "sonner"
import {
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  FlameIcon,
  Loader2Icon,
  MapIcon,
  MapPinIcon,
  SearchIcon,
  StoreIcon,
  UtensilsIcon,
} from "lucide-react"
import { LanguageSwitcher } from "@/components/language-switcher"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { useAppLang, type AppLang } from "@/hooks/use-app-lang"
import wilayahData from "@/lib/indonesia-wilayah.json"
import { cn } from "@/lib/utils"

export type BusinessCategoryId = "fnb" | "retail" | "cafe"

export interface CreatedStorePayload {
  name: string
  category: BusinessCategoryId
  provinceCode: string
  provinceName: string
  regencyCode: string
  regencyName: string
  address: string
}

interface WilayahItem {
  code: string
  name: string
}

interface CategoryOption {
  id: BusinessCategoryId
  title: string
  description: string
  icon: React.ComponentType<{ className?: string }>
  iconBoxClass: string
  iconClass: string
}

const BUSINESS_CATEGORIES: CategoryOption[] = [
  {
    id: "fnb",
    title: "Restoran / F&B",
    description: "Restoran, warung makan, katering",
    icon: UtensilsIcon,
    iconBoxClass: "bg-[#ECFBD6] dark:bg-lime-500/20",
    iconClass: "text-[#7AC700] dark:text-lime-400",
  },
  {
    id: "retail",
    title: "Toko Ritel / Dagang",
    description: "Toko kelontong, minimarket, fashion",
    icon: StoreIcon,
    iconBoxClass: "bg-[#E6F4FE] dark:bg-sky-500/20",
    iconClass: "text-[#0EA5E9] dark:text-sky-400",
  },
  {
    id: "cafe",
    title: "Kedai Kopi / Cafe",
    description: "Kafe, bakeri, minuman kekinian",
    icon: FlameIcon,
    iconBoxClass: "bg-[#FFF5D6] dark:bg-amber-500/20",
    iconClass: "text-[#F59E0B] dark:text-amber-400",
  },
]

const CREATE_STORE_COPY: Record<
  AppLang,
  {
    heroTitle: string
    heroSubtitle: string
    step1Title: string
    step1Subtitle: string
    next: string
    step2Title: string
    nameLabel: string
    namePlaceholder: string
    provinceLabel: string
    provincePlaceholder: string
    regencyLabel: string
    regencyDisabled: string
    regencyPlaceholder: string
    addressLabel: string
    addressPlaceholder: string
    submit: string
    provinceSheetTitle: string
    provinceSheetDesc: string
    provinceSearch: string
    provinceEmpty: string
    regencySheetTitle: string
    regencySearch: string
    regencyEmpty: string
    back: string
    backStep1: string
  }
> = {
  ID: {
    heroTitle: "Selamat Datang!",
    heroSubtitle:
      "Satu langkah lagi untuk memulai bisnis Anda. Mari buat toko pertama Anda.",
    step1Title: "Pilih Kategori Bisnis",
    step1Subtitle: "Pilih kategori yang paling sesuai dengan bisnis Anda.",
    next: "Lanjut",
    step2Title: "Informasi Toko",
    nameLabel: "Nama Toko / Outlet",
    namePlaceholder: "Contoh: Kopi Kenangan Jaya",
    provinceLabel: "Provinsi",
    provincePlaceholder: "Pilih Provinsi",
    regencyLabel: "Kota / Kabupaten",
    regencyDisabled: "Pilih provinsi dulu",
    regencyPlaceholder: "Pilih Kota / Kabupaten",
    addressLabel: "Alamat Lengkap",
    addressPlaceholder: "Jl. Merdeka No. 123",
    submit: "Konfirmasi & Mulai",
    provinceSheetTitle: "Pilih Provinsi",
    provinceSheetDesc: "38 provinsi • Data offline wilayah.id",
    provinceSearch: "Cari provinsi...",
    provinceEmpty: "Provinsi tidak ditemukan.",
    regencySheetTitle: "Pilih Kota / Kabupaten",
    regencySearch: "Cari kota atau kabupaten...",
    regencyEmpty: "Kota / kabupaten tidak ditemukan.",
    back: "Kembali",
    backStep1: "Kembali ke pilih kategori",
  },
  EN: {
    heroTitle: "Welcome!",
    heroSubtitle:
      "One last step to start your business. Let's create your first store.",
    step1Title: "Choose Business Category",
    step1Subtitle: "Select the category that best fits your business.",
    next: "Continue",
    step2Title: "Store Information",
    nameLabel: "Store / Outlet Name",
    namePlaceholder: "Example: Sunrise Coffee Shop",
    provinceLabel: "Province",
    provincePlaceholder: "Select Province",
    regencyLabel: "City / Regency",
    regencyDisabled: "Select a province first",
    regencyPlaceholder: "Select City / Regency",
    addressLabel: "Full Address",
    addressPlaceholder: "123 Merdeka Street",
    submit: "Confirm & Start",
    provinceSheetTitle: "Select Province",
    provinceSheetDesc: "38 provinces • Offline wilayah.id data",
    provinceSearch: "Search province...",
    provinceEmpty: "No province found.",
    regencySheetTitle: "Select City / Regency",
    regencySearch: "Search city or regency...",
    regencyEmpty: "No city or regency found.",
    back: "Back",
    backStep1: "Back to category selection",
  },
}

const STATIC_PROVINCES: WilayahItem[] = wilayahData.provinces
const STATIC_REGENCIES: Record<string, WilayahItem[]> = wilayahData.regencies

export function PosCreateStoreView({
  onBack,
  onComplete,
}: {
  onBack: () => void
  onComplete: (payload: CreatedStorePayload) => void
}) {
  const [lang, setLang] = useAppLang()
  const t = CREATE_STORE_COPY[lang]
  const [step, setStep] = React.useState<1 | 2>(1)
  const [category, setCategory] = React.useState<BusinessCategoryId>("fnb")
  const [storeName, setStoreName] = React.useState("")
  const [address, setAddress] = React.useState("")

  // Static wilayah data (offline-first, bersumber dari wilayah.id)
  const [selectedProvince, setSelectedProvince] =
    React.useState<WilayahItem | null>(null)
  const [selectedRegency, setSelectedRegency] =
    React.useState<WilayahItem | null>(null)

  // Picker sheets
  const [provinceSheetOpen, setProvinceSheetOpen] = React.useState(false)
  const [regencySheetOpen, setRegencySheetOpen] = React.useState(false)
  const [provinceQuery, setProvinceQuery] = React.useState("")
  const [regencyQuery, setRegencyQuery] = React.useState("")

  const [isSubmitting, setIsSubmitting] = React.useState(false)

  const regencies = React.useMemo(
    () =>
      selectedProvince ? (STATIC_REGENCIES[selectedProvince.code] ?? []) : [],
    [selectedProvince]
  )

  const handleSelectProvince = (prov: WilayahItem) => {
    setSelectedProvince(prov)
    setSelectedRegency(null)
    setProvinceSheetOpen(false)
    setProvinceQuery("")
  }

  const handleSelectRegency = (reg: WilayahItem) => {
    setSelectedRegency(reg)
    setRegencySheetOpen(false)
    setRegencyQuery("")
  }

  const filteredProvinces = React.useMemo(() => {
    const q = provinceQuery.trim().toLowerCase()
    if (!q) return STATIC_PROVINCES
    return STATIC_PROVINCES.filter((item) => item.name.toLowerCase().includes(q))
  }, [provinceQuery])

  const filteredRegencies = React.useMemo(() => {
    const q = regencyQuery.trim().toLowerCase()
    if (!q) return regencies
    return regencies.filter((item) => item.name.toLowerCase().includes(q))
  }, [regencies, regencyQuery])

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault()
    if (isSubmitting) return

    const name = storeName.trim()
    const addr = address.trim()

    if (!name) {
      toast.error("Nama toko / outlet wajib diisi.")
      return
    }
    if (!selectedProvince) {
      toast.error("Silakan pilih provinsi terlebih dahulu.")
      return
    }
    if (!selectedRegency) {
      toast.error("Silakan pilih kota / kabupaten terlebih dahulu.")
      return
    }
    if (!addr) {
      toast.error("Alamat lengkap wajib diisi.")
      return
    }

    setIsSubmitting(true)
    window.setTimeout(() => {
      setIsSubmitting(false)
      onComplete({
        name,
        category,
        provinceCode: selectedProvince.code,
        provinceName: selectedProvince.name,
        regencyCode: selectedRegency.code,
        regencyName: selectedRegency.name,
        address: addr,
      })
    }, 300)
  }

  return (
    <div className="flex min-h-dvh w-full flex-col bg-[#FAFAFA] px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-neutral-950 dark:bg-background dark:text-foreground">
      {/* Top Bar: Back Button & Language Switcher */}
      <header className="flex w-full items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          aria-label={t.back}
          className="flex size-10 items-center justify-center rounded-full border border-neutral-100 bg-white text-neutral-900 shadow-[0_2px_12px_rgba(0,0,0,0.06)] transition-all hover:bg-neutral-50 active:scale-95 dark:border-border dark:bg-card dark:text-foreground"
        >
          <ChevronLeftIcon className="size-5 stroke-[2.2]" />
        </button>
        <LanguageSwitcher lang={lang} onChange={setLang} />
      </header>

      <main className="mx-auto flex w-full max-w-[400px] flex-1 flex-col pt-3 pb-4">
        {/* Welcome Hero */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-5 flex size-14 items-center justify-center rounded-[18px] bg-[#9AE600] text-neutral-950 shadow-[0_10px_28px_rgba(154,230,0,0.35)]">
            <StoreIcon className="size-7 stroke-[2]" />
          </div>
          <h1 className="text-[26px] leading-tight font-bold tracking-tight text-neutral-950 dark:text-foreground">
            {t.heroTitle}
          </h1>
          <p className="mt-2 max-w-[330px] text-[13px] leading-[1.45] text-neutral-700 dark:text-muted-foreground">
            {t.heroSubtitle}
          </p>
        </div>

        {/* Progress Bar + Elevated Card */}
        <div className="w-full overflow-hidden rounded-[28px] bg-white shadow-[0_10px_40px_rgba(0,0,0,0.06)] dark:border dark:border-border dark:bg-card">
          {/* Top Progress Track */}
          <div className="h-[4px] w-full bg-neutral-100 dark:bg-muted">
            <div
              className="h-full bg-[#9AE600] transition-all duration-300 ease-out"
              style={{ width: step === 1 ? "50%" : "100%" }}
            />
          </div>

          {step === 1 ? (
            <div className="p-6">
              <h2 className="text-[21px] font-bold tracking-tight text-neutral-950 dark:text-foreground">
                {t.step1Title}
              </h2>
              <p className="mt-1.5 text-[13px] text-neutral-600 dark:text-muted-foreground">
                {t.step1Subtitle}
              </p>

              <div className="mt-5 flex flex-col gap-3">
                {BUSINESS_CATEGORIES.map((item) => {
                  const Icon = item.icon
                  const isSelected = category === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCategory(item.id)}
                      className={cn(
                        "flex w-full items-center gap-3.5 rounded-[20px] border bg-white px-4 py-3.5 text-left transition-all active:scale-[0.99] dark:bg-card",
                        isSelected
                          ? "border-[1.8px] border-[#9AE600] shadow-[0_4px_14px_rgba(154,230,0,0.08)]"
                          : "border-neutral-100 hover:border-neutral-200 dark:border-border"
                      )}
                    >
                      <div
                        className={cn(
                          "flex size-11 shrink-0 items-center justify-center rounded-[14px]",
                          item.iconBoxClass
                        )}
                      >
                        <Icon className={cn("size-5 stroke-[2]", item.iconClass)} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14.5px] font-bold text-neutral-950 dark:text-foreground">
                          {item.title}
                        </p>
                        <p className="mt-0.5 truncate text-[12px] text-[#8E939E] dark:text-muted-foreground">
                          {item.description}
                        </p>
                      </div>

                      <div
                        className={cn(
                          "flex size-[22px] shrink-0 items-center justify-center rounded-full transition-colors",
                          isSelected
                            ? "bg-[#9AE600] text-white"
                            : "border-[1.8px] border-neutral-200 bg-transparent dark:border-border"
                        )}
                      >
                        {isSelected && <CheckIcon className="size-3.5 stroke-[3]" />}
                      </div>
                    </button>
                  )
                })}
              </div>

              <button
                type="button"
                onClick={() => setStep(2)}
                className="mt-6 flex h-[48px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#9AE600] text-[14.5px] font-bold text-neutral-950 transition-all hover:bg-[#8ED600] active:scale-[0.985]"
              >
                <span>{t.next}</span>
                <ArrowRightIcon className="size-4 stroke-[2.3]" />
              </button>
            </div>
          ) : (
            <form onSubmit={handleConfirm} className="p-6">
              {/* Card Header with Step Back */}
              <div className="mb-5 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  aria-label={t.backStep1}
                  className="flex size-8 items-center justify-center rounded-full text-neutral-900 transition-colors hover:bg-neutral-100 active:scale-95 dark:text-foreground dark:hover:bg-accent"
                >
                  <ChevronLeftIcon className="size-5 stroke-[2.2]" />
                </button>
                <h2 className="text-[21px] font-bold tracking-tight text-neutral-950 dark:text-foreground">
                  {t.step2Title}
                </h2>
              </div>

              <div className="space-y-4">
                {/* Nama Toko / Outlet */}
                <div className="space-y-2">
                  <label
                    htmlFor="create-store-name"
                    className="block text-[11.5px] font-bold tracking-[0.04em] text-neutral-900 uppercase dark:text-foreground"
                  >
                    {t.nameLabel}
                  </label>
                  <input
                    id="create-store-name"
                    type="text"
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder={t.namePlaceholder}
                    className="h-[50px] w-full rounded-[20px] border border-neutral-200/80 bg-[#F3F4F6] px-4 text-[14px] text-neutral-950 placeholder:text-[#8E939E] outline-none transition-shadow focus:border-[#9AE600] focus:ring-2 focus:ring-[#9AE600]/30 dark:border-border dark:bg-muted dark:text-foreground"
                  />
                </div>

                {/* Provinsi */}
                <div className="space-y-2">
                  <label className="block text-[11.5px] font-bold tracking-[0.04em] text-neutral-900 uppercase dark:text-foreground">
                    {t.provinceLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() => setProvinceSheetOpen(true)}
                    className="flex h-[50px] w-full items-center gap-3 rounded-[20px] border border-neutral-200/80 bg-[#F3F4F6] px-4 text-left text-[14px] transition-colors hover:bg-[#ECEEF1] dark:border-border dark:bg-muted"
                  >
                    <MapIcon className="size-4.5 shrink-0 stroke-[1.9] text-[#6B7280]" />
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate",
                        selectedProvince
                          ? "font-medium text-neutral-950 dark:text-foreground"
                          : "text-[#8E939E]"
                      )}
                    >
                      {selectedProvince
                        ? selectedProvince.name
                        : t.provincePlaceholder}
                    </span>
                    <ChevronDownIcon className="size-4 shrink-0 text-[#8E939E]" />
                  </button>
                </div>

                {/* Kota / Kabupaten */}
                <div className="space-y-2">
                  <label className="block text-[11.5px] font-bold tracking-[0.04em] text-neutral-900 uppercase dark:text-foreground">
                    {t.regencyLabel}
                  </label>
                  <button
                    type="button"
                    disabled={!selectedProvince}
                    onClick={() => setRegencySheetOpen(true)}
                    className="flex h-[50px] w-full items-center gap-3 rounded-[20px] border border-neutral-200/80 bg-[#F3F4F6] px-4 text-left text-[14px] transition-colors hover:bg-[#ECEEF1] disabled:cursor-not-allowed disabled:opacity-65 dark:border-border dark:bg-muted"
                  >
                    <MapPinIcon className="size-4.5 shrink-0 stroke-[1.9] text-[#8E939E]" />
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate",
                        selectedRegency
                          ? "font-medium text-neutral-950 dark:text-foreground"
                          : "text-[#8E939E]"
                      )}
                    >
                      {!selectedProvince
                        ? t.regencyDisabled
                        : selectedRegency
                          ? selectedRegency.name
                          : t.regencyPlaceholder}
                    </span>
                    <ChevronDownIcon className="size-4 shrink-0 text-[#8E939E]" />
                  </button>
                </div>

                {/* Alamat Lengkap */}
                <div className="space-y-2">
                  <label
                    htmlFor="create-store-address"
                    className="block text-[11.5px] font-bold tracking-[0.04em] text-neutral-900 uppercase dark:text-foreground"
                  >
                    {t.addressLabel}
                  </label>
                  <textarea
                    id="create-store-address"
                    rows={3}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder={t.addressPlaceholder}
                    className="min-h-[84px] w-full resize-none rounded-[20px] border border-neutral-200/80 bg-[#F3F4F6] px-4 py-3 text-[14px] text-neutral-950 placeholder:text-[#8E939E] outline-none transition-shadow focus:border-[#9AE600] focus:ring-2 focus:ring-[#9AE600]/30 dark:border-border dark:bg-muted dark:text-foreground"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-6 flex h-[48px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#9AE600] text-[14.5px] font-bold text-neutral-950 transition-all hover:bg-[#8ED600] active:scale-[0.985] disabled:opacity-70"
              >
                {isSubmitting && <Loader2Icon className="size-4 animate-spin" />}
                <span>{t.submit}</span>
              </button>
            </form>
          )}
        </div>
      </main>

      {/* Sheet Picker: Provinsi */}
      <Sheet open={provinceSheetOpen} onOpenChange={setProvinceSheetOpen}>
        <SheetContent
          side="bottom"
          className="flex max-h-[80dvh] flex-col rounded-t-[28px] px-5 pt-5 pb-[calc(1rem+env(safe-area-inset-bottom))]"
        >
          <SheetHeader className="text-left">
            <SheetTitle className="text-[18px] font-bold">
              {t.provinceSheetTitle}
            </SheetTitle>
            <SheetDescription>
              {t.provinceSheetDesc}
            </SheetDescription>
          </SheetHeader>

          <div className="relative mt-3">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={provinceQuery}
              onChange={(e) => setProvinceQuery(e.target.value)}
              placeholder={t.provinceSearch}
              className="h-11 w-full rounded-full bg-[#F3F4F6] pr-4 pl-10 text-[14px] text-neutral-950 placeholder:text-[#8E939E] outline-none focus:ring-2 focus:ring-[#9AE600]/40 dark:bg-muted dark:text-foreground"
            />
          </div>

          <div className="mt-3 flex-1 overflow-y-auto pr-1">
            {filteredProvinces.length === 0 ? (
              <p className="py-10 text-center text-sm text-neutral-500">
                {t.provinceEmpty}
              </p>
            ) : (
              <ul className="divide-y divide-neutral-100 dark:divide-border">
                {filteredProvinces.map((prov) => {
                  const isSelected = selectedProvince?.code === prov.code
                  return (
                    <li key={prov.code}>
                      <button
                        type="button"
                        onClick={() => handleSelectProvince(prov)}
                        className={cn(
                          "flex w-full items-center justify-between rounded-xl px-3 py-3 text-left text-[14px] transition-colors hover:bg-neutral-50 dark:hover:bg-accent",
                          isSelected && "font-bold text-[#4D7C0F] dark:text-lime-400"
                        )}
                      >
                        <span>{prov.name}</span>
                        {isSelected && <CheckIcon className="size-4 text-[#7AC700]" />}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Sheet Picker: Kota / Kabupaten */}
      <Sheet open={regencySheetOpen} onOpenChange={setRegencySheetOpen}>
        <SheetContent
          side="bottom"
          className="flex max-h-[80dvh] flex-col rounded-t-[28px] px-5 pt-5 pb-[calc(1rem+env(safe-area-inset-bottom))]"
        >
          <SheetHeader className="text-left">
            <SheetTitle className="text-[18px] font-bold">
              {t.regencySheetTitle}
            </SheetTitle>
            <SheetDescription>
              {selectedProvince
                ? `${selectedProvince.name} • ${regencies.length} wilayah`
                : t.regencyDisabled}
            </SheetDescription>
          </SheetHeader>

          <div className="relative mt-3">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={regencyQuery}
              onChange={(e) => setRegencyQuery(e.target.value)}
              placeholder={t.regencySearch}
              className="h-11 w-full rounded-full bg-[#F3F4F6] pr-4 pl-10 text-[14px] text-neutral-950 placeholder:text-[#8E939E] outline-none focus:ring-2 focus:ring-[#9AE600]/40 dark:bg-muted dark:text-foreground"
            />
          </div>

          <div className="mt-3 flex-1 overflow-y-auto pr-1">
            {filteredRegencies.length === 0 ? (
              <p className="py-10 text-center text-sm text-neutral-500">
                {t.regencyEmpty}
              </p>
            ) : (
              <ul className="divide-y divide-neutral-100 dark:divide-border">
                {filteredRegencies.map((reg) => {
                  const isSelected = selectedRegency?.code === reg.code
                  return (
                    <li key={reg.code}>
                      <button
                        type="button"
                        onClick={() => handleSelectRegency(reg)}
                        className={cn(
                          "flex w-full items-center justify-between rounded-xl px-3 py-3 text-left text-[14px] transition-colors hover:bg-neutral-50 dark:hover:bg-accent",
                          isSelected && "font-bold text-[#4D7C0F] dark:text-lime-400"
                        )}
                      >
                        <span>{reg.name}</span>
                        {isSelected && <CheckIcon className="size-4 text-[#7AC700]" />}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
