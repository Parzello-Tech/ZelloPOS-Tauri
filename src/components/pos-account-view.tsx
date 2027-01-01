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
import { useI18n } from "@/hooks/use-app-lang"
import { getSupabaseClient } from "@/lib/supabase-client"
import {
  deleteCurrentAccount,
  getOAuthRedirectUrl,
} from "@/lib/supabase-auth"
import { cn } from "@/lib/utils"
import {
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MailIcon,
  ShieldCheckIcon,
  Trash2Icon,
} from "lucide-react"

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4.5" aria-hidden="true">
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

function getPasswordStrength(
  pw: string,
  t: (idText: string, enText: string) => string
): {
  label: string
  score: number
  barColor: string
} {
  if (!pw) return { label: "", score: 0, barColor: "bg-neutral-200" }
  let score = 0
  if (pw.length >= 8) score++
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++
  if (/\d/.test(pw)) score++
  if (/[^A-Za-z0-9]/.test(pw)) score++
  if (score <= 1)
    return { label: t("Lemah", "Weak"), score: 1, barColor: "bg-red-500" }
  if (score <= 2)
    return { label: t("Sedang", "Medium"), score: 2, barColor: "bg-amber-500" }
  return { label: t("Kuat", "Strong"), score: 3, barColor: "bg-emerald-500" }
}

export function PosAccountView({
  onBack,
  onAccountDeleted,
}: {
  onBack?: () => void
  onAccountDeleted?: () => void
}) {
  const { t, isEn } = useI18n()
  const [currentPassword, setCurrentPassword] = React.useState("")
  const [newPassword, setNewPassword] = React.useState("")
  const [confirmPassword, setConfirmPassword] = React.useState("")
  const [showCurrent, setShowCurrent] = React.useState(false)
  const [showNew, setShowNew] = React.useState(false)
  const [showConfirm, setShowConfirm] = React.useState(false)
  const [savingPw, setSavingPw] = React.useState(false)
  const [savingEmail, setSavingEmail] = React.useState(false)
  const [deletingAccount, setDeletingAccount] = React.useState(false)

  const [googleLinked, setGoogleLinked] = React.useState(false)
  const [identityCount, setIdentityCount] = React.useState(0)
  const [email, setEmail] = React.useState("-")

  const [emailDrawerOpen, setEmailDrawerOpen] = React.useState(false)
  const [draftEmail, setDraftEmail] = React.useState("")
  const [confirmUnlinkOpen, setConfirmUnlinkOpen] = React.useState(false)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = React.useState(false)
  const [confirmDeleteEmail, setConfirmDeleteEmail] = React.useState("")

  React.useEffect(() => {
    const supabase = getSupabaseClient()
    if (!supabase) return
    let cancelled = false
    void supabase.auth.getUser().then(({ data }) => {
      if (cancelled || !data.user) return
      const u = data.user
      setEmail(u.email ?? "-")
      const identities = Array.isArray(u.identities) ? u.identities : []
      setIdentityCount(identities.length)
      setGoogleLinked(
        identities.some((i) => i.provider === "google") ||
          u.app_metadata?.provider === "google"
      )
    })
    return () => {
      cancelled = true
    }
  }, [])

  const strength = getPasswordStrength(newPassword, t)

  const handleSavePassword = async () => {
    if (!currentPassword) {
      toast.error(t("Masukkan kata sandi saat ini", "Enter your current password"))
      return
    }
    if (newPassword.length < 8) {
      toast.error(
        t(
          "Kata sandi baru minimal 8 karakter",
          "New password must be at least 8 characters"
        )
      )
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error(
        t(
          "Konfirmasi kata sandi tidak cocok",
          "Password confirmation does not match"
        )
      )
      return
    }
    const supabase = getSupabaseClient()
    if (!supabase) {
      toast.error(t("Supabase belum dikonfigurasi.", "Supabase is not configured."))
      return
    }
    setSavingPw(true)
    try {
      // Verifikasi kata sandi lama terlebih dahulu jika email tersedia
      if (email && email !== "-") {
        const { error: verifyErr } = await supabase.auth.signInWithPassword({
          email,
          password: currentPassword,
        })
        if (verifyErr) {
          toast.error(
            t("Kata sandi saat ini salah.", "Current password is incorrect.")
          )
          return
        }
      }
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
        data: { password_set: true },
      })
      if (error) {
        toast.error(
          t(
            `Gagal memperbarui kata sandi: ${error.message}`,
            `Failed to update password: ${error.message}`
          )
        )
        return
      }
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
      toast.success(
        t("Kata sandi berhasil diperbarui", "Password updated successfully")
      )
    } finally {
      setSavingPw(false)
    }
  }

  const handleSaveEmail = async () => {
    const clean = draftEmail.trim().toLowerCase()
    if (!clean || !clean.includes("@")) {
      toast.error(
        t("Masukkan alamat email yang valid", "Enter a valid email address")
      )
      return
    }
    const supabase = getSupabaseClient()
    if (!supabase) {
      toast.error(t("Supabase belum dikonfigurasi.", "Supabase is not configured."))
      return
    }
    setSavingEmail(true)
    try {
      const { error } = await supabase.auth.updateUser({ email: clean })
      if (error) {
        toast.error(
          t(
            `Gagal mengubah email: ${error.message}`,
            `Failed to change email: ${error.message}`
          )
        )
        return
      }
      setEmail(clean)
      setEmailDrawerOpen(false)
      toast.success(
        t(
          "Permintaan ubah email dikirim. Silakan cek kotak masuk email baru.",
          "Email change request sent. Please check your new email inbox."
        )
      )
    } finally {
      setSavingEmail(false)
    }
  }

  const handleLinkGoogle = async () => {
    const supabase = getSupabaseClient()
    if (!supabase) {
      toast.error(t("Supabase belum dikonfigurasi.", "Supabase is not configured."))
      return
    }
    const { error } = await supabase.auth.linkIdentity({
      provider: "google",
      options: { redirectTo: getOAuthRedirectUrl() },
    })
    if (error) {
      toast.error(
        t(
          `Gagal menautkan Google: ${error.message}`,
          `Failed to link Google: ${error.message}`
        )
      )
    }
  }

  const handleUnlinkGoogle = async () => {
    const supabase = getSupabaseClient()
    if (!supabase) return
    if (identityCount <= 1) {
      setConfirmUnlinkOpen(false)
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
    if (!googleIdentity) {
      setConfirmUnlinkOpen(false)
      return
    }
    const { error } = await supabase.auth.unlinkIdentity(googleIdentity)
    if (error) {
      toast.error(
        t(
          `Gagal memutus tautan Google: ${error.message}`,
          `Failed to unlink Google: ${error.message}`
        )
      )
      return
    }
    setGoogleLinked(false)
    setIdentityCount((c) => Math.max(0, c - 1))
    setConfirmUnlinkOpen(false)
    toast.success(t("Tautan akun Google diputuskan", "Google account unlinked"))
  }

  const isDeleteEmailMatched =
    email !== "-" &&
    confirmDeleteEmail.trim().toLowerCase() === email.trim().toLowerCase()

  const handleDeleteAccount = async () => {
    if (deletingAccount || !isDeleteEmailMatched) return
    setDeletingAccount(true)
    try {
      const res = await deleteCurrentAccount(confirmDeleteEmail)
      setConfirmDeleteOpen(false)
      setConfirmDeleteEmail("")
      const notes: string[] = []
      if (res.transferredStores > 0) {
        notes.push(
          t(
            `${res.transferredStores} toko dipindahkan ke Owner lain`,
            `${res.transferredStores} store(s) transferred to another Owner`
          )
        )
      }
      if (res.archivedStores > 0) {
        notes.push(
          t(
            `${res.archivedStores} toko diarsipkan`,
            `${res.archivedStores} store(s) archived`
          )
        )
      }
      toast.success(
        t(
          `Akun berhasil dihapus permanen${notes.length > 0 ? ` (${notes.join(", ")})` : ""}.`,
          `Account permanently deleted${notes.length > 0 ? ` (${notes.join(", ")})` : ""}.`
        )
      )
      onAccountDeleted?.()
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : t("Gagal menghapus akun.", "Failed to delete account.")
      )
    } finally {
      setDeletingAccount(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pb-8 lg:px-6">
      <PageAppBar
        title={t("Pengaturan Akun", "Account Settings")}
        centerTitle
        backIcon="arrow"
        onBack={onBack}
        backAriaLabel={t("Kembali", "Back")}
      />

      {/* Card 1: Ganti Kata Sandi */}
      <div className="space-y-3.5 rounded-[20px] border border-neutral-100 bg-white p-4 dark:border-border dark:bg-card">
        <div className="flex items-center gap-2 px-0.5">
          <LockIcon className="size-4 text-[#6FA800] stroke-[2]" />
          <h2 className="text-[14px] font-bold text-neutral-950 dark:text-foreground">
            {t("Ganti Kata Sandi", "Change Password")}
          </h2>
        </div>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label
              htmlFor="pw-current"
              className="text-[12px] font-semibold text-neutral-700 dark:text-foreground"
            >
              {t("Kata Sandi Saat Ini", "Current Password")}
            </Label>
            <div className="relative">
              <Input
                id="pw-current"
                type={showCurrent ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder={t(
                  "Masukkan kata sandi lama",
                  "Enter current password"
                )}
                className="h-10.5 rounded-[12px] border-neutral-200/80 pr-10 text-sm dark:border-border"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((p) => !p)}
                aria-label={t(
                  "Tampilkan kata sandi saat ini",
                  "Show current password"
                )}
                className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 dark:hover:bg-muted"
              >
                {showCurrent ? (
                  <EyeOffIcon className="size-4" />
                ) : (
                  <EyeIcon className="size-4" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="pw-new"
              className="text-[12px] font-semibold text-neutral-700 dark:text-foreground"
            >
              {t("Kata Sandi Baru", "New Password")}
            </Label>
            <div className="relative">
              <Input
                id="pw-new"
                type={showNew ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t("Minimal 8 karakter", "Minimum 8 characters")}
                className="h-10.5 rounded-[12px] border-neutral-200/80 pr-10 text-sm dark:border-border"
              />
              <button
                type="button"
                onClick={() => setShowNew((p) => !p)}
                aria-label={t("Tampilkan kata sandi baru", "Show new password")}
                className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 dark:hover:bg-muted"
              >
                {showNew ? (
                  <EyeOffIcon className="size-4" />
                ) : (
                  <EyeIcon className="size-4" />
                )}
              </button>
            </div>
            {newPassword && (
              <div className="flex items-center gap-2 pt-0.5">
                <div className="grid flex-1 grid-cols-3 gap-1">
                  {[1, 2, 3].map((lvl) => (
                    <span
                      key={lvl}
                      className={cn(
                        "h-1 rounded-full transition-colors",
                        lvl <= strength.score
                          ? strength.barColor
                          : "bg-neutral-100 dark:bg-muted"
                      )}
                    />
                  ))}
                </div>
                <span className="text-[11px] font-semibold text-neutral-500">
                  {strength.label}
                </span>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="pw-confirm"
              className="text-[12px] font-semibold text-neutral-700 dark:text-foreground"
            >
              {t("Konfirmasi Kata Sandi Baru", "Confirm New Password")}
            </Label>
            <div className="relative">
              <Input
                id="pw-confirm"
                type={showConfirm ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t("Ulangi kata sandi baru", "Repeat new password")}
                className="h-10.5 rounded-[12px] border-neutral-200/80 pr-10 text-sm dark:border-border"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((p) => !p)}
                aria-label={t(
                  "Tampilkan konfirmasi kata sandi",
                  "Show password confirmation"
                )}
                className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 dark:hover:bg-muted"
              >
                {showConfirm ? (
                  <EyeOffIcon className="size-4" />
                ) : (
                  <EyeIcon className="size-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="button"
            disabled={savingPw}
            onClick={() => void handleSavePassword()}
            className="flex h-10.5 w-full items-center justify-center gap-2 rounded-[12px] bg-[#A3E60D] text-[13.5px] font-bold text-neutral-950 transition-colors hover:bg-[#95D60A] active:scale-[0.99] disabled:opacity-60"
          >
            {savingPw
              ? t("Menyimpan...", "Saving...")
              : t("Simpan Kata Sandi", "Save Password")}
          </button>
        </div>
      </div>

      {/* Card 2: Tautkan Akun & Metode Masuk */}
      <div className="space-y-1 rounded-[20px] border border-neutral-100 bg-white p-4 dark:border-border dark:bg-card">
        <div className="mb-2 flex items-center gap-2 px-0.5">
          <ShieldCheckIcon className="size-4 text-[#6FA800] stroke-[2]" />
          <h2 className="text-[14px] font-bold text-neutral-950 dark:text-foreground">
            {t("Akun Tertaut & Metode Masuk", "Linked Accounts & Sign-in Methods")}
          </h2>
        </div>

        <div className="divide-y divide-neutral-100 dark:divide-border">
          {/* Google OAuth */}
          <div className="flex items-center justify-between gap-3 py-3 first:pt-1">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-neutral-100 bg-neutral-50 dark:border-border dark:bg-muted">
                <GoogleMark />
              </div>
              <div className="min-w-0">
                <p className="text-[13.5px] font-bold text-neutral-950 dark:text-foreground">
                  Google
                </p>
                <p
                  className={cn(
                    "truncate text-[12px] font-medium",
                    googleLinked
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-neutral-500 dark:text-muted-foreground"
                  )}
                >
                  {googleLinked
                    ? t(`Terhubung • ${email}`, `Connected • ${email}`)
                    : t("Belum tertaut", "Not linked")}
                </p>
              </div>
            </div>

            {googleLinked ? (
              <button
                type="button"
                onClick={() => setConfirmUnlinkOpen(true)}
                className="h-8 shrink-0 rounded-lg border border-red-200/80 px-3 text-[12px] font-semibold text-[#EF4444] transition-colors hover:bg-red-50 active:scale-95 dark:border-red-500/30 dark:hover:bg-red-500/15"
              >
                {t("Putus", "Unlink")}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleLinkGoogle()}
                className="h-8 shrink-0 rounded-lg bg-[#A3E60D] px-3 text-[12px] font-bold text-neutral-950 transition-colors hover:bg-[#95D60A] active:scale-95"
              >
                {t("Tautkan", "Link")}
              </button>
            )}
          </div>

          {/* Email */}
          <div className="flex items-center justify-between gap-3 py-3 last:pb-1">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-600 dark:bg-muted dark:text-muted-foreground">
                <MailIcon className="size-4.5 stroke-[2]" />
              </div>
              <div className="min-w-0">
                <p className="text-[13.5px] font-bold text-neutral-950 dark:text-foreground">
                  {t("Email Akun", "Account Email")}
                </p>
                <p className="truncate text-[12px] text-neutral-500 dark:text-muted-foreground">
                  {email}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setDraftEmail(email === "-" ? "" : email)
                setEmailDrawerOpen(true)
              }}
              className="h-8 shrink-0 rounded-lg border border-neutral-200/80 px-3 text-[12px] font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 active:scale-95 dark:border-border dark:text-foreground dark:hover:bg-accent"
            >
              {t("Ubah", "Change")}
            </button>
          </div>
        </div>
      </div>

      {/* Card 4: Hapus Akun */}
      <div className="flex items-center justify-between gap-3 rounded-[18px] border border-red-200/80 bg-red-50/40 p-4 dark:border-red-500/30 dark:bg-red-500/10">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-red-100/80 text-[#EF4444] dark:bg-red-500/20 dark:text-red-400">
            <Trash2Icon className="size-4 stroke-[2]" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13.5px] font-bold text-[#DC2626] dark:text-red-400">
              {t("Hapus Akun", "Delete Account")}
            </p>
            <p className="truncate text-[11.5px] text-red-500/90 dark:text-red-300/80">
              {t(
                "Hapus permanen akun beserta data terkait",
                "Permanently delete account and related data"
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setConfirmDeleteEmail("")
            setConfirmDeleteOpen(true)
          }}
          className="h-8.5 shrink-0 rounded-[10px] bg-[#EF4444] px-3.5 text-[12px] font-bold text-white transition-colors hover:bg-[#DC2626] active:scale-95"
        >
          {t("Hapus", "Delete")}
        </button>
      </div>

      {/* Drawer Ubah Email */}
      <Drawer open={emailDrawerOpen} onOpenChange={setEmailDrawerOpen}>
        <DrawerContent className="sm:mx-auto sm:max-w-md sm:border-x">
          <DrawerHeader className="px-5 pt-4 pb-2 text-left">
            <DrawerTitle className="text-[16px] font-bold">
              {t("Ubah Email Akun", "Change Account Email")}
            </DrawerTitle>
            <DrawerDescription className="text-[12px]">
              {t(
                "Supabase akan mengirimkan tautan konfirmasi ke email baru Anda.",
                "Supabase will send a confirmation link to your new email."
              )}
            </DrawerDescription>
          </DrawerHeader>
          <div className="px-5 py-2">
            <Input
              type="email"
              value={draftEmail}
              onChange={(e) => setDraftEmail(e.target.value)}
              placeholder={t("nama@email.com", "name@email.com")}
              className="h-10.5 rounded-[12px]"
            />
          </div>
          <DrawerFooter className="flex-row gap-2 px-5 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <DrawerClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 flex-1 rounded-[12px] text-[13px] font-semibold"
                />
              }
            >
              {t("Batal", "Cancel")}
            </DrawerClose>
            <Button
              type="button"
              disabled={savingEmail}
              onClick={() => void handleSaveEmail()}
              className="h-10 flex-1 rounded-[12px] bg-[#A3E60D] text-[13px] font-bold text-neutral-950 hover:bg-[#95D60A]"
            >
              {savingEmail
                ? t("Menyimpan...", "Saving...")
                : t("Simpan Email", "Save Email")}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {/* Konfirmasi Putus Tautan Google */}
      <Drawer open={confirmUnlinkOpen} onOpenChange={setConfirmUnlinkOpen}>
        <DrawerContent className="sm:mx-auto sm:max-w-md sm:border-x">
          <DrawerHeader className="px-5 pt-4 pb-2 text-left">
            <DrawerTitle className="text-[16px] font-bold">
              {t("Putus Tautan Google?", "Unlink Google Account?")}
            </DrawerTitle>
            <DrawerDescription className="text-[12.5px]">
              {t(
                "Anda tetap bisa masuk menggunakan email dan kata sandi.",
                "You can still sign in using your email and password."
              )}
            </DrawerDescription>
          </DrawerHeader>
          <DrawerFooter className="flex-row gap-2 px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <DrawerClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 flex-1 rounded-[12px] text-[13px] font-semibold"
                />
              }
            >
              {t("Batal", "Cancel")}
            </DrawerClose>
            <Button
              type="button"
              onClick={() => void handleUnlinkGoogle()}
              className="h-10 flex-1 rounded-[12px] bg-[#EF4444] text-[13px] font-bold text-white hover:bg-[#DC2626]"
            >
              {t("Ya, Putus", "Yes, Unlink")}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {/* Konfirmasi Hapus Akun */}
      <Drawer
        open={confirmDeleteOpen}
        onOpenChange={(open) => {
          if (!deletingAccount) {
            setConfirmDeleteOpen(open)
            if (!open) setConfirmDeleteEmail("")
          }
        }}
      >
        <DrawerContent className="sm:mx-auto sm:max-w-md sm:border-x">
          <DrawerHeader className="px-5 pt-4 pb-2 text-left">
            <DrawerTitle className="text-[16px] font-bold text-red-600 dark:text-red-400">
              {t("Hapus Akun Permanen?", "Delete Account Permanently?")}
            </DrawerTitle>
            <DrawerDescription className="text-[12.5px] leading-relaxed">
              {t(
                "Tindakan ini tidak dapat dibatalkan. Toko yang Anda miliki sendiri akan diarsipkan (atau dipindahkan ke co-owner aktif jika ada), sedangkan riwayat transaksi toko tetap aman.",
                "This action cannot be undone. Stores you own exclusively will be archived (or transferred to an active co-owner if any), while store transaction history remains safe."
              )}
            </DrawerDescription>
          </DrawerHeader>
          <div className="space-y-1.5 px-5 py-2">
            <Label
              htmlFor="confirm-delete-email"
              className="text-[12px] font-semibold text-neutral-700 dark:text-foreground"
            >
              {isEn ? (
                <>
                  Type <span className="font-mono font-bold">{email}</span> to
                  confirm
                </>
              ) : (
                <>
                  Ketik <span className="font-mono font-bold">{email}</span>{" "}
                  untuk konfirmasi
                </>
              )}
            </Label>
            <Input
              id="confirm-delete-email"
              type="email"
              disabled={deletingAccount}
              value={confirmDeleteEmail}
              onChange={(e) => setConfirmDeleteEmail(e.target.value)}
              placeholder={email}
              className="h-10.5 rounded-[12px]"
            />
          </div>
          <DrawerFooter className="flex-row gap-2 px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <DrawerClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  disabled={deletingAccount}
                  className="h-10 flex-1 rounded-[12px] text-[13px] font-semibold"
                />
              }
            >
              {t("Batal", "Cancel")}
            </DrawerClose>
            <Button
              type="button"
              disabled={!isDeleteEmailMatched || deletingAccount}
              onClick={() => void handleDeleteAccount()}
              className="h-10 flex-[1.2] rounded-[12px] bg-[#EF4444] text-[13px] font-bold text-white hover:bg-[#DC2626] disabled:opacity-50"
            >
              {deletingAccount
                ? t("Menghapus...", "Deleting...")
                : t("Ya, Hapus Permanen", "Yes, Delete Permanently")}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  )
}
