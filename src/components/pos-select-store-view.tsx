import * as React from "react"
import { toast } from "sonner"
import {
  ChevronRightIcon,
  CrownIcon,
  LogOutIcon,
  PlusIcon,
  StoreIcon,
  TicketIcon,
  XIcon,
} from "lucide-react"
import { CachedImage } from "@/components/cached-image"
import { LanguageSwitcher } from "@/components/language-switcher"
import {
  PosCreateStoreView,
  type CreatedStorePayload,
} from "@/components/pos-create-store-view"
import { useAppLang, type AppLang } from "@/hooks/use-app-lang"
import { generateUuid } from "@/lib/local-db"
import { localDb } from "@/lib/local-db-store"
import {
  getStoreSubscriptionSummary,
  type SubscriptionStatusSummary,
} from "@/lib/pos-subscription"
import {
  createStoreInSupabase,
  joinStoreByInviteCode,
  listMyStores,
} from "@/lib/supabase-auth"
import { mapBusinessCategoryToDb } from "@/lib/supabase-mappers"
import { cn } from "@/lib/utils"

export interface PosOutletItem {
  id: string
  name: string
  role: "OWNER" | "KARYAWAN"
  typeLabel: string
  logoUrl?: string | null
  hasBrandLogo?: boolean
}

const COPY: Record<
  AppLang,
  {
    title: string
    logoutLabel: string
    sectionTitle: string
    roleStaff: string
    inviteButton: string
    dividerText: string
    createButton: string
    inviteTitle: string
    inviteSubtitle: string
    inviteLabel: string
    invitePlaceholder: string
    inviteSubmit: string
    closeModal: string
    inviteEmptyError: string
    inviteJoined: (name: string) => string
    storeCreated: (name: string) => string
  }
> = {
  ID: {
    title: "Pilih Toko",
    logoutLabel: "Keluar akun",
    sectionTitle: "Outlet Anda",
    roleStaff: "KARYAWAN",
    inviteButton: "Punya Kode Undangan?",
    dividerText: "atau kelola toko baru",
    createButton: "Daftarkan Toko / Outlet Baru",
    inviteTitle: "Gabung ke Toko",
    inviteSubtitle:
      "Masukkan 8 karakter kode undangan yang diberikan oleh pemilik toko Anda.",
    inviteLabel: "Kode Undangan",
    invitePlaceholder: "CONTOH: X7H2K9A1",
    inviteSubmit: "Gabung Sekarang",
    closeModal: "Tutup modal",
    inviteEmptyError: "Masukkan kode undangan terlebih dahulu.",
    inviteJoined: (name) => `Berhasil bergabung ke ${name}`,
    storeCreated: (name) => `Toko "${name}" berhasil dibuat!`,
  },
  EN: {
    title: "Select Store",
    logoutLabel: "Sign out",
    sectionTitle: "Your Outlets",
    roleStaff: "STAFF",
    inviteButton: "Have an Invite Code?",
    dividerText: "or manage a new store",
    createButton: "Register New Store / Outlet",
    inviteTitle: "Join a Store",
    inviteSubtitle:
      "Enter the 8-character invitation code provided by your store owner.",
    inviteLabel: "Invite Code",
    invitePlaceholder: "EXAMPLE: X7H2K9A1",
    inviteSubmit: "Join Now",
    closeModal: "Close modal",
    inviteEmptyError: "Please enter an invitation code first.",
    inviteJoined: (name) => `Successfully joined ${name}`,
    storeCreated: (name) => `Store "${name}" created successfully!`,
  },
}

const INITIAL_OUTLETS: PosOutletItem[] = []

const STORAGE_OUTLETS_KEY = "tauri-pos-outlets"

function StoreAvatar({
  name,
  logoUrl,
}: {
  name: string
  logoUrl?: string | null
}) {
  const [imgError, setImgError] = React.useState(false)

  if (logoUrl && !imgError) {
    return (
      <CachedImage
        src={logoUrl}
        alt={name}
        loading="eager"
        onError={() => setImgError(true)}
        className="size-12 shrink-0 rounded-full border border-neutral-100 object-cover dark:border-border"
      />
    )
  }

  return (
    <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[#F6F7F9] text-neutral-900 dark:bg-muted dark:text-foreground">
      <StoreIcon className="size-[22px] stroke-[1.9]" />
    </div>
  )
}

function StoreSubscriptionBadge({
  summary,
  lang,
}: {
  summary: SubscriptionStatusSummary
  lang: AppLang
}) {
  if (summary.isTrial && !summary.isExpired) {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full bg-amber-100 px-2 py-0.5 text-[9.5px] font-extrabold tracking-wide text-amber-800 uppercase dark:bg-amber-500/20 dark:text-amber-300">
        Trial
      </span>
    )
  }
  if (summary.inGracePeriod) {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full bg-amber-100 px-2 py-0.5 text-[9.5px] font-extrabold tracking-wide text-amber-800 uppercase dark:bg-amber-500/20 dark:text-amber-300">
        {lang === "EN" ? "Grace" : "Tenggang"}
      </span>
    )
  }
  if (summary.isPro && !summary.isExpired) {
    return (
      <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#131C26] px-2 py-0.5 text-[9.5px] font-extrabold tracking-wide text-[#A3E60D] uppercase ring-1 ring-[#A3E60D]/40">
        <CrownIcon className="size-2.5 shrink-0 stroke-[2.2]" />
        <span>Pro</span>
      </span>
    )
  }
  if (summary.isExpired) {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full bg-red-100 px-2 py-0.5 text-[9.5px] font-extrabold tracking-wide text-red-700 uppercase dark:bg-red-500/20 dark:text-red-300">
        {lang === "EN" ? "Expired" : "Berakhir"}
      </span>
    )
  }
  return (
    <span className="inline-flex shrink-0 items-center rounded-full bg-neutral-100 px-2 py-0.5 text-[9.5px] font-bold tracking-wide text-neutral-500 uppercase dark:bg-muted dark:text-muted-foreground">
      Free
    </span>
  )
}

export function PosSelectStoreView({
  onSelectStore,
  onLogout,
}: {
  onSelectStore: (outlet: PosOutletItem) => void
  onLogout: () => void
}) {
  const [lang, setLang] = useAppLang()
  const t = COPY[lang]

  const [outlets, setOutlets] = React.useState<PosOutletItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_OUTLETS_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) return parsed
      }
    } catch {
      // Abaikan error localStorage
    }
    return INITIAL_OUTLETS
  })

  const [inviteOpen, setInviteOpen] = React.useState(false)
  const [inviteCode, setInviteCode] = React.useState("")
  const [inviteLoading, setInviteLoading] = React.useState(false)
  const [createMode, setCreateMode] = React.useState(false)

  // Muat daftar outlet langsung dari Supabase (merged ke localStorage)
  React.useEffect(() => {
    let cancelled = false
    void listMyStores()
      .then((remote) => {
        if (cancelled) return
        setOutlets(remote)
        try {
          localStorage.setItem(STORAGE_OUTLETS_KEY, JSON.stringify(remote))
        } catch {
          // Abaikan error localStorage
        }
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  const persistOutlets = (next: PosOutletItem[]) => {
    setOutlets(next)
    try {
      localStorage.setItem(STORAGE_OUTLETS_KEY, JSON.stringify(next))
    } catch {
      // Abaikan error localStorage
    }
  }

  const handleJoinInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    if (inviteLoading) return
    const code = inviteCode.trim().toUpperCase()
    if (!code) {
      toast.error(t.inviteEmptyError)
      return
    }
    setInviteLoading(true)
    try {
      const joined = await joinStoreByInviteCode(code)
      const exists = outlets.some((o) => o.id === joined.id)
      persistOutlets(exists ? outlets : [...outlets, joined])
      setInviteCode("")
      setInviteOpen(false)
      toast.success(t.inviteJoined(joined.name))
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal bergabung ke toko."
      toast.error(msg)
    } finally {
      setInviteLoading(false)
    }
  }

  const handleCompleteCreateStore = async (payload: CreatedStorePayload) => {
    try {
      const created = await createStoreInSupabase(payload)
      const next = [...outlets.filter((o) => o.id !== created.id), created]
      persistOutlets(next)
      setCreateMode(false)
      toast.success(t.storeCreated(created.name))
      onSelectStore(created)
    } catch (err) {
      // Fallback simpan lokal jika sedang offline
      const msg =
        err instanceof Error ? err.message : "Gagal membuat toko di server."
      toast.error(msg)
      const fallback: PosOutletItem = {
        id: generateUuid(),
        name: payload.name,
        role: "OWNER",
        typeLabel: "Outlet",
      }
      void localDb.upsertStore({
        id: fallback.id,
        owner_id: null,
        name: payload.name,
        address: payload.address,
        phone: null,
        email: null,
        business_type: mapBusinessCategoryToDb(payload.category),
        country: "Indonesia",
        province: payload.provinceName,
        city: payload.regencyName,
        is_public: false,
        invite_code: null,
        logo_url: null,
        settings: {},
        created_at: new Date().toISOString(),
        deleted_at: null,
      })
      persistOutlets([...outlets, fallback])
      setCreateMode(false)
      onSelectStore(fallback)
    }
  }

  if (createMode) {
    return (
      <PosCreateStoreView
        onBack={() => setCreateMode(false)}
        onComplete={handleCompleteCreateStore}
      />
    )
  }

  return (
    <div className="flex min-h-dvh w-full flex-col bg-white text-neutral-950 dark:bg-background dark:text-foreground">
      {/* Header */}
      <header className="flex w-full items-center justify-between px-5 pt-[calc(1rem+env(safe-area-inset-top))] pb-3">
        <h1 className="text-[20px] font-bold tracking-tight text-neutral-950 dark:text-foreground">
          {t.title}
        </h1>
        <div className="flex items-center gap-2">
          <LanguageSwitcher lang={lang} onChange={setLang} />
          <button
            type="button"
            onClick={onLogout}
            aria-label={t.logoutLabel}
            className="flex size-9 items-center justify-center rounded-full text-[#EF4444] transition-colors hover:bg-red-50 active:scale-95 dark:hover:bg-red-500/10"
          >
            <LogOutIcon className="size-[20px] stroke-[1.9]" />
          </button>
        </div>
      </header>

      {/* Outlet List */}
      <main className="mx-auto flex w-full max-w-[440px] flex-1 flex-col px-5 pt-4 pb-8">
        <div className="mb-4 flex items-center justify-center gap-2 text-[#8E939E] dark:text-muted-foreground">
          <StoreIcon className="size-4 stroke-[1.9]" />
          <span className="text-[12px] font-bold tracking-[0.06em] uppercase">
            {t.sectionTitle}
          </span>
        </div>

        <div className="flex flex-col gap-3">
          {outlets.map((outlet) => {
            const subSummary = getStoreSubscriptionSummary(outlet.id)
            return (
            <button
              key={outlet.id}
              type="button"
              onClick={() => onSelectStore(outlet)}
              className="group flex w-full items-center gap-4 rounded-[22px] border border-neutral-100 bg-white px-4 py-3.5 text-left shadow-[0_2px_12px_rgba(0,0,0,0.03)] transition-all hover:border-neutral-200 hover:shadow-[0_4px_16px_rgba(0,0,0,0.05)] active:scale-[0.99] dark:border-border dark:bg-card dark:hover:bg-accent/40"
            >
              <StoreAvatar name={outlet.name} logoUrl={outlet.logoUrl} />

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-[16px] leading-snug font-bold tracking-tight text-neutral-950 dark:text-foreground">
                    {outlet.name}
                  </p>
                  <StoreSubscriptionBadge summary={subSummary} lang={lang} />
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[10px] leading-tight tracking-[0.03em] uppercase",
                      outlet.role === "OWNER"
                        ? "bg-[#9AE600] font-extrabold text-neutral-950"
                        : "bg-[#F1F2F4] font-bold text-[#6B7280] dark:bg-muted dark:text-muted-foreground"
                    )}
                  >
                    {outlet.role === "OWNER" ? "OWNER" : t.roleStaff}
                  </span>
                  <span className="text-[12.5px] font-medium text-[#9A9FA8] dark:text-muted-foreground">
                    {outlet.typeLabel}
                  </span>
                </div>
              </div>

              <ChevronRightIcon className="size-4.5 shrink-0 text-neutral-300 transition-transform group-hover:translate-x-0.5 group-hover:text-neutral-500 dark:text-muted-foreground" />
            </button>
            )
          })}
        </div>
      </main>

      {/* Bottom Actions */}
      <footer className="mt-auto w-full bg-white px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] dark:bg-background">
        <div className="mx-auto flex w-full max-w-[440px] flex-col">
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#9AE600] text-[15px] font-bold text-neutral-950 transition-all hover:bg-[#8ED600] active:scale-[0.985]"
          >
            <TicketIcon className="size-[19px] stroke-[2]" />
            <span>{t.inviteButton}</span>
          </button>

          <div className="my-4 flex items-center gap-3 px-6">
            <div className="h-px flex-1 bg-neutral-200/80 dark:bg-border" />
            <span className="text-[12px] font-normal text-[#9A9FA8] dark:text-muted-foreground">
              {t.dividerText}
            </span>
            <div className="h-px flex-1 bg-neutral-200/80 dark:bg-border" />
          </div>

          <button
            type="button"
            onClick={() => setCreateMode(true)}
            className="flex h-[52px] w-full items-center justify-center gap-1.5 rounded-full border-[1.5px] border-[#9AE600] bg-white text-[15px] font-bold text-neutral-950 transition-all hover:bg-[#F7FDEA] active:scale-[0.985] dark:bg-transparent dark:text-foreground dark:hover:bg-lime-500/10"
          >
            <PlusIcon className="size-4 stroke-[2.5]" />
            <span>{t.createButton}</span>
          </button>
        </div>
      </footer>

      {/* Modal: Gabung ke Toko (Kode Undangan) */}
      {inviteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 sm:p-4"
          onClick={() => setInviteOpen(false)}
        >
          <div
            className="relative w-full bg-white px-5 pt-10 pb-8 shadow-xl sm:max-w-[420px] sm:rounded-[28px] sm:px-7 dark:bg-card"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setInviteOpen(false)}
              aria-label={t.closeModal}
              className="absolute top-4 right-4 flex size-9 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:hover:bg-accent"
            >
              <XIcon className="size-5 stroke-[1.9]" />
            </button>

            <div className="flex flex-col items-center text-center">
              <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-[#F1FDE0] text-neutral-950 dark:bg-lime-500/20 dark:text-lime-300">
                <TicketIcon className="size-6 stroke-[2]" />
              </div>

              <h2
                id="invite-modal-title"
                className="text-[20px] font-bold tracking-tight text-neutral-950 dark:text-foreground"
              >
                {t.inviteTitle}
              </h2>
              <p className="mt-2 max-w-[300px] text-[13.5px] leading-[1.45] text-[#7E8490] dark:text-muted-foreground">
                {t.inviteSubtitle}
              </p>
            </div>

            <form onSubmit={handleJoinInvite} className="mt-5 space-y-4">
              <div className="space-y-2">
                <label
                  htmlFor="invite-code-input"
                  className="block text-[11.5px] font-semibold tracking-[0.04em] text-[#8E939E] uppercase dark:text-muted-foreground"
                >
                  {t.inviteLabel}
                </label>
                <input
                  id="invite-code-input"
                  type="text"
                  maxLength={8}
                  autoFocus
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder={t.invitePlaceholder}
                  className="h-[50px] w-full rounded-full border border-neutral-200 bg-white px-5 text-[14px] font-medium text-neutral-950 uppercase placeholder:text-[#8E939E] outline-none transition-shadow focus:border-[#9AE600] focus:ring-2 focus:ring-[#9AE600]/30 dark:border-border dark:bg-muted dark:text-foreground"
                />
              </div>

              <button
                type="submit"
                disabled={inviteLoading}
                className="flex h-[52px] w-full items-center justify-center rounded-full bg-[#9AE600] text-[15px] font-bold text-neutral-950 transition-all hover:bg-[#8ED600] active:scale-[0.985] disabled:opacity-70"
              >
                {inviteLoading ? "..." : t.inviteSubmit}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
