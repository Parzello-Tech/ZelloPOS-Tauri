import * as React from "react"
import { toast } from "sonner"
import { CachedImage } from "@/components/cached-image"
import { PageAppBar } from "@/components/page-app-bar"
import { useI18n } from "@/hooks/use-app-lang"
import { ensureAndroidPermission } from "@/lib/android-permissions"
import { getSupabaseClient } from "@/lib/supabase-client"
import { uploadImageAsset } from "@/lib/supabase-storage"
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
  name: propName,
  email: propEmail,
  role = "OWNER",
  registeredAt: propRegisteredAt,
}: {
  onBack?: () => void
  name?: string
  email?: string
  role?: string
  registeredAt?: string
}) {
  const { t, locale } = useI18n()
  const [userId, setUserId] = React.useState<string | null>(null)
  const [name, setName] = React.useState(propName ?? "")
  const [email, setEmail] = React.useState(propEmail ?? "-")
  const [createdAtIso, setCreatedAtIso] = React.useState<string | null>(null)
  const [avatarUrl, setAvatarUrl] = React.useState<string>("")
  const [googleLinked, setGoogleLinked] = React.useState(false)
  const [identityCount, setIdentityCount] = React.useState(0)
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)

  const displayName = name || t("Pengguna", "User")
  const registeredAt = React.useMemo(() => {
    if (createdAtIso) {
      return new Date(createdAtIso).toLocaleDateString(locale, {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    }
    return propRegisteredAt ?? "-"
  }, [createdAtIso, locale, propRegisteredAt])

  React.useEffect(() => {
    const supabase = getSupabaseClient()
    if (!supabase) return
    let cancelled = false
    void supabase.auth.getUser().then(async ({ data }) => {
      if (cancelled || !data.user) return
      const u = data.user
      setUserId(u.id)
      const userEmail = u.email ?? "-"
      const meta = u.user_metadata ?? {}
      const resolvedName =
        (typeof meta.full_name === "string" && meta.full_name.trim()) ||
        (typeof meta.name === "string" && meta.name.trim()) ||
        (userEmail !== "-" ? userEmail.split("@")[0] : "")
      const resolvedAvatar =
        (typeof meta.avatar_url === "string" && meta.avatar_url) ||
        (typeof meta.picture === "string" && meta.picture) ||
        ""
      const identities = Array.isArray(u.identities) ? u.identities : []
      const hasGoogle =
        identities.some((id) => id.provider === "google") ||
        u.app_metadata?.provider === "google"

      setName(resolvedName)
      setEmail(userEmail)
      setCreatedAtIso(u.created_at ?? null)
      setAvatarUrl(resolvedAvatar)
      setGoogleLinked(hasGoogle)
      setIdentityCount(identities.length)

      // Sinkronkan juga dari public.profiles bila tersedia
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, avatar_url")
        .eq("id", u.id)
        .maybeSingle()
      if (!cancelled && profile) {
        if (profile.full_name?.trim()) setName(profile.full_name.trim())
        if (profile.avatar_url?.trim()) setAvatarUrl(profile.avatar_url.trim())
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  const initials = React.useMemo(() => {
    const parts = displayName.trim().split(/\s+/).filter(Boolean)
    if (parts.length === 0) return "US"
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }, [displayName])

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast.error(t("File harus berupa gambar", "File must be an image"))
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error(
        t("Ukuran foto maksimal 2 MB", "Maximum photo size is 2 MB")
      )
      return
    }

    const toastId = toast.loading(
      t("Mengunggah foto profil...", "Uploading profile photo...")
    )
    try {
      const uploaded = await uploadImageAsset({
        bucket: "store-assets",
        file,
        folder: userId ? `avatars/${userId}` : "avatars",
      })
      setAvatarUrl(uploaded.url)
      const supabase = getSupabaseClient()
      if (supabase && uploaded.uploadedToCloud && userId) {
        await Promise.all([
          supabase.auth.updateUser({ data: { avatar_url: uploaded.url } }),
          supabase
            .from("profiles")
            .update({ avatar_url: uploaded.url })
            .eq("id", userId),
        ])
      }
      toast.success(
        uploaded.uploadedToCloud
          ? t(
              "Foto profil disimpan ke akun",
              "Profile photo saved to account"
            )
          : t("Foto profil dimuat secara lokal", "Profile photo loaded locally"),
        { id: toastId }
      )
    } catch {
      toast.error(
        t("Gagal memperbarui foto profil", "Failed to update profile photo"),
        { id: toastId }
      )
    }
  }

  const handleUnlinkGoogle = async () => {
    const supabase = getSupabaseClient()
    if (!supabase) {
      toast.error(t("Supabase belum dikonfigurasi.", "Supabase is not configured."))
      return
    }
    if (identityCount <= 1) {
      toast.error(
        t(
          "Tidak dapat memutus Google karena merupakan satu-satunya metode masuk.",
          "Cannot unlink Google because it is your only sign-in method."
        )
      )
      return
    }
    const { data } = await supabase.auth.getUser()
    const googleIdentity = data.user?.identities?.find(
      (i) => i.provider === "google"
    )
    if (!googleIdentity) return
    const { error } = await supabase.auth.unlinkIdentity(googleIdentity)
    if (error) {
      toast.error(
        t(
          `Gagal memutus Google: ${error.message}`,
          `Failed to unlink Google: ${error.message}`
        )
      )
      return
    }
    setGoogleLinked(false)
    setIdentityCount((c) => Math.max(0, c - 1))
    toast.success(
      t("Koneksi akun Google diputuskan", "Google account disconnected")
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pb-8 lg:px-6">
      <PageAppBar
        title={t("Profil Saya", "My Profile")}
        centerTitle
        backIcon="arrow"
        onBack={onBack}
        backAriaLabel={t("Kembali", "Back")}
      />

      {/* Hero Profil */}
      <div className="flex flex-col items-center rounded-[24px] border border-neutral-100 bg-white px-6 py-7 text-center shadow-[0_2px_12px_rgba(0,0,0,0.025)] dark:border-border dark:bg-card">
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              void ensureAndroidPermission("storage").then((ok) => {
                if (!ok) {
                  toast.error(
                    t(
                      "Izin akses media/penyimpanan belum diberikan.",
                      "Media/storage access permission has not been granted."
                    )
                  )
                  return
                }
                fileInputRef.current?.click()
              })
            }}
            aria-label={t("Ubah foto profil", "Change profile photo")}
            className="flex size-24 items-center justify-center overflow-hidden rounded-full bg-neutral-900 text-2xl font-extrabold text-white ring-4 ring-[#ECF8CF] transition-transform active:scale-95 dark:bg-neutral-200 dark:text-neutral-950 dark:ring-lime-500/25"
          >
            {avatarUrl ? (
              <CachedImage
                src={avatarUrl}
                alt={displayName}
                className="size-full object-cover"
              />
            ) : (
              initials
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              void ensureAndroidPermission("storage").then((ok) => {
                if (!ok) {
                  toast.error(
                    t(
                      "Izin akses media/penyimpanan belum diberikan.",
                      "Media/storage access permission has not been granted."
                    )
                  )
                  return
                }
                fileInputRef.current?.click()
              })
            }}
            aria-label={t("Edit foto profil", "Edit profile photo")}
            className="absolute right-0 bottom-0 flex size-8 items-center justify-center rounded-full bg-[#A3E60D] text-neutral-950 shadow-sm ring-2 ring-white transition-transform hover:bg-[#95D60A] active:scale-95 dark:ring-card"
          >
            <PencilIcon className="size-3.5 stroke-[2.2]" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => void handleAvatarChange(e)}
          />
        </div>

        <h2 className="mt-4 text-[20px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
          {displayName}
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
          {t("Informasi Akun", "Account Information")}
        </p>
        <div className="divide-y divide-neutral-100 rounded-[20px] border border-neutral-100 bg-white shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:divide-border dark:border-border dark:bg-card">
          <div className="flex items-start gap-3.5 px-4 py-3.5">
            <UserIcon className="mt-0.5 size-4.5 shrink-0 text-neutral-400" />
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                {t("Nama Lengkap", "Full Name")}
              </p>
              <p className="mt-0.5 truncate text-[14.5px] font-bold text-neutral-950 dark:text-foreground">
                {displayName}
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
                {t("Terdaftar Sejak", "Member Since")}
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
          {t("Metode Masuk / Koneksi Akun", "Sign-in Method / Connected Accounts")}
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
              <p
                className={`mt-0.5 flex items-center gap-1.5 text-[12px] font-semibold ${
                  googleLinked
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-neutral-500 dark:text-muted-foreground"
                }`}
              >
                <span
                  className={`size-2 shrink-0 rounded-full ${
                    googleLinked ? "bg-emerald-500" : "bg-neutral-300"
                  }`}
                />
                <span>
                  {googleLinked
                    ? t("Terhubung dengan Google", "Connected with Google")
                    : t("Belum tertaut", "Not linked")}
                </span>
              </p>
            </div>
          </div>
          {googleLinked && (
            <button
              type="button"
              onClick={() => void handleUnlinkGoogle()}
              aria-label={t("Putus koneksi Google", "Disconnect Google")}
              title={t("Putus koneksi Google", "Disconnect Google")}
              className="flex size-9 shrink-0 items-center justify-center rounded-xl text-[#EF4444] transition-colors hover:bg-red-50 active:scale-95 dark:hover:bg-red-500/10"
            >
              <UnlinkIcon className="size-4.5 stroke-[2]" />
            </button>
          )}
        </div>
      </div>

      {/* Tombol Kembali */}
      <button
        type="button"
        onClick={onBack}
        className="flex h-11 w-full items-center justify-center rounded-[14px] border border-neutral-200 bg-white text-[14px] font-bold text-[#6FA800] transition-colors hover:bg-[#F8FDE9] active:scale-[0.99] dark:border-border dark:bg-card dark:text-lime-400 dark:hover:bg-lime-500/10"
      >
        {t("Kembali", "Back")}
      </button>
    </div>
  )
}
