import * as React from "react"
import { toast } from "sonner"
import { PageAppBar } from "@/components/page-app-bar"
import {
  CalendarIcon,
  MailIcon,
  PencilIcon,
  ShieldCheckIcon,
  UnlinkIcon,
  UserIcon,
} from "lucide-react"

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12Z"
      />
      <path
        fill="#34A853"
        d="M3.6 7.4l3.2 2.3C7.7 7.6 9.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.6 2.5 12 2.5 8.3 2.5 5.1 4.6 3.6 7.4Z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.5c2.5 0 4.6-.8 6.1-2.3l-2.9-2.4c-.8.6-1.9 1.1-3.2 1.1-2.5 0-4.6-1.7-5.3-4l-3.2 2.5c1.5 3 4.7 5.1 8.5 5.1Z"
      />
      <path
        fill="#4285F4"
        d="M21.1 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.2 1.2-1 2.2-2.2 2.9l2.9 2.4c1.7-1.6 3-4.1 3-7.6Z"
      />
    </svg>
  )
}

export function PosProfileView({
  onBack,
  name = "Kasir Utama",
  email = "owner@tauripos.local",
  role = "OWNER",
  registeredAt = "25 April 2026",
}: {
  onBack?: () => void
  name?: string
  email?: string
  role?: string
  registeredAt?: string
}) {
  const [avatarUrl, setAvatarUrl] = React.useState<string>("")
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)

  const initials = React.useMemo(() => {
    const parts = name.trim().split(/\s+/).filter(Boolean)
    if (parts.length === 0) return "KU"
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }, [name])

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast.error("File harus berupa gambar")
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Ukuran foto maksimal 2 MB")
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAvatarUrl(reader.result)
        toast.success("Foto profil diperbarui")
      }
    }
    reader.readAsDataURL(file)
    e.target.value = ""
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pb-8 lg:px-6">
      <PageAppBar
        title="Profil Saya"
        centerTitle
        backIcon="arrow"
        onBack={onBack}
        backAriaLabel="Kembali"
      />

      {/* Hero Profil */}
      <div className="flex flex-col items-center rounded-[24px] border border-neutral-100 bg-white px-6 py-7 text-center shadow-[0_2px_12px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
        <div className="relative">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Ubah foto profil"
            className="flex size-24 items-center justify-center overflow-hidden rounded-full bg-neutral-900 text-2xl font-extrabold text-white ring-4 ring-[#ECF8CF] transition-transform active:scale-95 dark:bg-neutral-200 dark:text-neutral-950 dark:ring-lime-500/25"
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={name}
                className="size-full object-cover"
              />
            ) : (
              initials
            )}
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Edit foto profil"
            className="absolute right-0 bottom-0 flex size-8 items-center justify-center rounded-full bg-[#A3E60D] text-neutral-950 shadow-sm ring-2 ring-white transition-transform hover:bg-[#95D60A] active:scale-95 dark:ring-card"
          >
            <PencilIcon className="size-3.5 stroke-[2.2]" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleAvatarChange}
          />
        </div>

        <h2 className="mt-4 text-[20px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
          {name}
        </h2>
        <p className="mt-0.5 text-[13.5px] font-medium text-neutral-500 dark:text-muted-foreground">
          {email}
        </p>

        <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#D4F08F]/70 bg-[#F2FBE0] px-3 py-1 text-[11px] font-bold tracking-[0.06em] text-[#3F6212] uppercase dark:border-lime-500/30 dark:bg-lime-500/15 dark:text-lime-300">
          <ShieldCheckIcon className="size-3.5 stroke-[2.2]" />
          {role}
        </span>
      </div>

      {/* Informasi Akun */}
      <div className="space-y-2">
        <p className="px-1 text-[11px] font-bold tracking-[0.12em] text-neutral-500 uppercase dark:text-muted-foreground">
          Informasi Akun
        </p>
        <div className="divide-y divide-neutral-100 rounded-[20px] border border-neutral-100 bg-white shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:divide-border dark:border-border dark:bg-card">
          <div className="flex items-start gap-3.5 px-4 py-3.5">
            <UserIcon className="mt-0.5 size-4.5 shrink-0 text-neutral-400" />
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                Nama Lengkap
              </p>
              <p className="mt-0.5 truncate text-[14.5px] font-bold text-neutral-950 dark:text-foreground">
                {name}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5 px-4 py-3.5">
            <MailIcon className="mt-0.5 size-4.5 shrink-0 text-neutral-400" />
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                Email
              </p>
              <p className="mt-0.5 truncate text-[14.5px] font-bold text-neutral-950 dark:text-foreground">
                {email}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5 px-4 py-3.5">
            <CalendarIcon className="mt-0.5 size-4.5 shrink-0 text-neutral-400" />
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                Terdaftar Sejak
              </p>
              <p className="mt-0.5 truncate text-[14.5px] font-bold text-neutral-950 dark:text-foreground">
                {registeredAt}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Metode Masuk / Koneksi Akun */}
      <div className="space-y-2">
        <p className="px-1 text-[11px] font-bold tracking-[0.12em] text-neutral-500 uppercase dark:text-muted-foreground">
          Metode Masuk / Koneksi Akun
        </p>
        <div className="flex items-center justify-between gap-3 rounded-[20px] border border-neutral-100 bg-white px-4 py-3.5 shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-full border border-neutral-100 bg-neutral-50 dark:border-border dark:bg-muted">
              <GoogleMark />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[14.5px] font-bold text-neutral-950 dark:text-foreground">
                Google OAuth
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[12px] font-semibold text-emerald-600 dark:text-emerald-400">
                <span className="size-2 shrink-0 rounded-full bg-emerald-500" />
                <span>Terhubung dengan Google</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              toast.info(
                "Putus koneksi akun akan tersedia saat autentikasi terhubung."
              )
            }
            aria-label="Putus koneksi Google"
            title="Putus koneksi Google"
            className="flex size-9 shrink-0 items-center justify-center rounded-xl text-[#EF4444] transition-colors hover:bg-red-50 active:scale-95 dark:hover:bg-red-500/10"
          >
            <UnlinkIcon className="size-4.5 stroke-[2]" />
          </button>
        </div>
      </div>

      {/* Tombol Kembali */}
      <button
        type="button"
        onClick={onBack}
        className="flex h-11 w-full items-center justify-center rounded-[14px] border border-neutral-200 bg-white text-[14px] font-bold text-[#6FA800] transition-colors hover:bg-[#F8FDE9] active:scale-[0.99] dark:border-border dark:bg-card dark:text-lime-400 dark:hover:bg-lime-500/10"
      >
        Kembali
      </button>
    </div>
  )
}
