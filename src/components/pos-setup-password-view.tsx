import * as React from "react"
import { toast } from "sonner"
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  EyeIcon,
  EyeOffIcon,
  LanguagesIcon,
  Loader2Icon,
  LockKeyholeIcon,
} from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { setupUserPassword } from "@/lib/supabase-auth"
import { cn } from "@/lib/utils"

type AuthLang = "ID" | "EN"

const COPY: Record<
  AuthLang,
  {
    title: string
    subtitle: string
    passwordLabel: string
    passwordPlaceholder: string
    confirmPasswordLabel: string
    confirmPasswordPlaceholder: string
    strengthLabels: [string, string, string, string]
    ruleMinLength: string
    ruleUppercase: string
    ruleNumber: string
    submit: string
    submitting: string
    emptyError: string
    passwordTooShort: string
    passwordMismatch: string
    success: string
    showPassword: string
    hidePassword: string
    showConfirmPassword: string
    hideConfirmPassword: string
  }
> = {
  ID: {
    title: "Atur Kata Sandi",
    subtitle:
      "Akun Google Anda berhasil terhubung. Buat kata sandi agar Anda juga dapat masuk menggunakan email.",
    passwordLabel: "Password Baru",
    passwordPlaceholder: "Masukkan kata sandi baru",
    confirmPasswordLabel: "Konfirmasi Password",
    confirmPasswordPlaceholder: "Ulangi kata sandi Anda",
    strengthLabels: ["Lemah", "Cukup", "Kuat", "Sangat Kuat"],
    ruleMinLength: "Minimal 6 karakter",
    ruleUppercase: "Huruf besar (A-Z)",
    ruleNumber: "Angka (0-9)",
    submit: "Simpan & Lanjutkan",
    submitting: "Menyimpan...",
    emptyError: "Password dan konfirmasi password wajib diisi.",
    passwordTooShort: "Password minimal 6 karakter.",
    passwordMismatch: "Konfirmasi password tidak cocok.",
    success: "Kata sandi berhasil diatur.",
    showPassword: "Tampilkan password",
    hidePassword: "Sembunyikan password",
    showConfirmPassword: "Tampilkan konfirmasi password",
    hideConfirmPassword: "Sembunyikan konfirmasi password",
  },
  EN: {
    title: "Set Up Password",
    subtitle:
      "Your Google account is connected. Create a password so you can also sign in with email.",
    passwordLabel: "New Password",
    passwordPlaceholder: "Enter a new password",
    confirmPasswordLabel: "Confirm Password",
    confirmPasswordPlaceholder: "Repeat your password",
    strengthLabels: ["Weak", "Fair", "Strong", "Very Strong"],
    ruleMinLength: "At least 6 characters",
    ruleUppercase: "Uppercase letter (A-Z)",
    ruleNumber: "Number (0-9)",
    submit: "Save & Continue",
    submitting: "Saving...",
    emptyError: "Password and confirmation are required.",
    passwordTooShort: "Password must be at least 6 characters.",
    passwordMismatch: "Passwords do not match.",
    success: "Password has been set successfully.",
    showPassword: "Show password",
    hidePassword: "Hide password",
    showConfirmPassword: "Show confirm password",
    hideConfirmPassword: "Hide confirm password",
  },
}

const STORAGE_LANG_KEY = "tauri-pos-login-lang"

function GoogleMonochromeIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={cn("size-3.5", className)}
      aria-hidden="true"
    >
      <path
        d="M21.35 11.1H12v3.2h5.35c-.25 1.45-1.5 4.25-5.35 4.25-3.22 0-5.85-2.66-5.85-5.95s2.63-5.95 5.85-5.95c1.83 0 3.06.78 3.76 1.45l2.56-2.46C16.68 4.1 14.55 3.15 12 3.15 7.03 3.15 3 7.18 3 12.15s4.03 9 9 9c5.19 0 8.63-3.65 8.63-8.79 0-.59-.07-1.04-.28-1.26Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  )
}

function getPasswordStrength(password: string): {
  score: number
  hasMinLength: boolean
  hasUpper: boolean
  hasNumber: boolean
} {
  const hasMinLength = password.length >= 6
  const hasUpper = /[A-Z]/.test(password)
  const hasNumber = /\d/.test(password)
  const hasSpecialOrLong = password.length >= 10 || /[^A-Za-z0-9]/.test(password)

  let score = 0
  if (hasMinLength) score += 1
  if (hasUpper) score += 1
  if (hasNumber) score += 1
  if (hasSpecialOrLong && password.length >= 6) score += 1

  return { score, hasMinLength, hasUpper, hasNumber }
}

export function PosSetupPasswordView({
  email,
  onComplete,
  onBack,
}: {
  email: string
  onComplete: () => void
  onBack: () => void
}) {
  const [lang, setLang] = React.useState<AuthLang>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_LANG_KEY)
      if (saved === "ID" || saved === "EN") return saved
    } catch {
      // Abaikan error localStorage
    }
    return "ID"
  })
  const [password, setPassword] = React.useState("")
  const [confirmPassword, setConfirmPassword] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const t = COPY[lang]
  const strength = getPasswordStrength(password)

  const handleSelectLang = (next: AuthLang) => {
    setLang(next)
    try {
      localStorage.setItem(STORAGE_LANG_KEY, next)
    } catch {
      // Abaikan error localStorage
    }
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (isSubmitting) return

    if (!password || !confirmPassword) {
      setError(t.emptyError)
      return
    }
    if (password.length < 6) {
      setError(t.passwordTooShort)
      return
    }
    if (password !== confirmPassword) {
      setError(t.passwordMismatch)
      return
    }

    setError(null)
    setIsSubmitting(true)

    try {
      await setupUserPassword(password)
      toast.success(t.success)
      onComplete()
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal menyimpan kata sandi."
      setError(msg)
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  const strengthColor =
    strength.score <= 1
      ? "bg-red-500"
      : strength.score === 2
        ? "bg-amber-400"
        : strength.score === 3
          ? "bg-[#9AE600]"
          : "bg-[#16B364]"

  return (
    <div className="relative flex min-h-dvh w-full flex-col bg-white px-5 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-neutral-950 dark:bg-background dark:text-foreground">
      {/* Top Bar */}
      <header className="flex w-full items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali ke login"
          className="flex size-9 items-center justify-center rounded-full border border-neutral-100 bg-white text-neutral-900 shadow-[0_2px_12px_rgba(0,0,0,0.06)] transition-colors hover:bg-neutral-50 active:scale-95 dark:border-border dark:bg-card dark:text-foreground"
        >
          <ChevronLeftIcon className="size-4.5 stroke-[2.2]" />
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Pilih bahasa"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-neutral-100 bg-white px-3.5 text-[13px] font-semibold text-neutral-900 shadow-[0_2px_12px_rgba(0,0,0,0.06)] outline-none transition-colors hover:bg-neutral-50 active:scale-[0.98] dark:border-border dark:bg-card dark:text-foreground"
          >
            <LanguagesIcon className="size-4 stroke-[1.9] text-neutral-800 dark:text-foreground" />
            <span>{lang}</span>
            <ChevronDownIcon className="size-3.5 stroke-[2] text-neutral-500" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            sideOffset={8}
            className="w-40 rounded-2xl border border-neutral-100 p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.1)] dark:border-border"
          >
            <DropdownMenuItem
              onClick={() => handleSelectLang("ID")}
              className={cn(
                "flex items-center justify-between rounded-xl px-3 py-2 text-[13px] font-semibold",
                lang === "ID" &&
                  "bg-[#F2F9E4] text-neutral-950 dark:bg-primary/15 dark:text-foreground"
              )}
            >
              <span>Indonesia (ID)</span>
              {lang === "ID" && <CheckIcon className="size-4 text-[#6FA800]" />}
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => handleSelectLang("EN")}
              className={cn(
                "flex items-center justify-between rounded-xl px-3 py-2 text-[13px] font-semibold",
                lang === "EN" &&
                  "bg-[#F2F9E4] text-neutral-950 dark:bg-primary/15 dark:text-foreground"
              )}
            >
              <span>English (EN)</span>
              {lang === "EN" && <CheckIcon className="size-4 text-[#6FA800]" />}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {/* Main Centered Form */}
      <main className="mx-auto flex w-full max-w-[380px] flex-1 flex-col justify-center py-8">
        {/* Icon & Heading */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-5 flex size-14 items-center justify-center rounded-[18px] bg-[#9AE600] text-neutral-950 shadow-[0_10px_28px_rgba(154,230,0,0.35)]">
            <LockKeyholeIcon className="size-6 stroke-[2]" />
          </div>

          <h1 className="text-[26px] leading-tight font-bold tracking-tight text-neutral-950 sm:text-[28px] dark:text-foreground">
            {t.title}
          </h1>
          <p className="mt-2.5 max-w-[320px] text-[13.5px] leading-[1.45] text-[#8E939E] dark:text-muted-foreground">
            {t.subtitle}
          </p>

          {/* Connected Google Email Badge */}
          {email && (
            <div className="mt-4 inline-flex max-w-full items-center gap-2 rounded-full border border-neutral-100 bg-[#F6F7F9] px-3.5 py-1.5 text-[12.5px] font-semibold text-neutral-700 dark:border-border dark:bg-muted dark:text-foreground">
              <GoogleMonochromeIcon className="shrink-0 text-neutral-900 dark:text-foreground" />
              <span className="truncate">{email}</span>
            </div>
          )}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Password Baru */}
          <div className="space-y-2">
            <label
              htmlFor="setup-password"
              className="block text-[13.5px] font-bold text-neutral-950 dark:text-foreground"
            >
              {t.passwordLabel}
            </label>
            <div className="relative">
              <input
                id="setup-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                autoFocus
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  if (error) setError(null)
                }}
                placeholder={t.passwordPlaceholder}
                className="h-[50px] w-full rounded-full bg-[#F1F2F4] pr-12 pl-5 text-[14px] text-neutral-950 placeholder:text-[#A0A5B0] outline-none transition-shadow focus:ring-2 focus:ring-[#9AE600]/70 dark:bg-muted dark:text-foreground dark:placeholder:text-muted-foreground"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? t.hidePassword : t.showPassword}
                className="absolute top-1/2 right-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-[#8E939E] transition-colors hover:bg-neutral-200/60 hover:text-neutral-700 dark:hover:bg-accent"
              >
                {showPassword ? (
                  <EyeIcon className="size-[18px] stroke-[1.9]" />
                ) : (
                  <EyeOffIcon className="size-[18px] stroke-[1.9]" />
                )}
              </button>
            </div>

            {/* Strength Meter */}
            {password.length > 0 && (
              <div className="space-y-2 px-1 pt-1">
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4].map((level) => (
                    <div
                      key={level}
                      className={cn(
                        "h-1.5 flex-1 rounded-full transition-colors",
                        strength.score >= level
                          ? strengthColor
                          : "bg-neutral-200/80 dark:bg-muted"
                      )}
                    />
                  ))}
                  <span className="ml-1.5 shrink-0 text-[11px] font-bold text-neutral-600 dark:text-muted-foreground">
                    {t.strengthLabels[Math.max(0, strength.score - 1)]}
                  </span>
                </div>

                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11.5px]">
                  {[
                    { ok: strength.hasMinLength, label: t.ruleMinLength },
                    { ok: strength.hasUpper, label: t.ruleUppercase },
                    { ok: strength.hasNumber, label: t.ruleNumber },
                  ].map((rule) => (
                    <span
                      key={rule.label}
                      className={cn(
                        "inline-flex items-center gap-1 font-medium transition-colors",
                        rule.ok
                          ? "text-[#16B364]"
                          : "text-[#9A9FA8] dark:text-muted-foreground"
                      )}
                    >
                      <CheckIcon
                        className={cn(
                          "size-3 stroke-[2.5]",
                          rule.ok ? "opacity-100" : "opacity-40"
                        )}
                      />
                      <span>{rule.label}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Konfirmasi Password */}
          <div className="space-y-2">
            <label
              htmlFor="setup-confirm-password"
              className="block text-[13.5px] font-bold text-neutral-950 dark:text-foreground"
            >
              {t.confirmPasswordLabel}
            </label>
            <div className="relative">
              <input
                id="setup-confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value)
                  if (error) setError(null)
                }}
                placeholder={t.confirmPasswordPlaceholder}
                className="h-[50px] w-full rounded-full bg-[#F1F2F4] pr-12 pl-5 text-[14px] text-neutral-950 placeholder:text-[#A0A5B0] outline-none transition-shadow focus:ring-2 focus:ring-[#9AE600]/70 dark:bg-muted dark:text-foreground dark:placeholder:text-muted-foreground"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={
                  showConfirmPassword
                    ? t.hideConfirmPassword
                    : t.showConfirmPassword
                }
                className="absolute top-1/2 right-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-[#8E939E] transition-colors hover:bg-neutral-200/60 hover:text-neutral-700 dark:hover:bg-accent"
              >
                {showConfirmPassword ? (
                  <EyeIcon className="size-[18px] stroke-[1.9]" />
                ) : (
                  <EyeOffIcon className="size-[18px] stroke-[1.9]" />
                )}
              </button>
            </div>
          </div>

          {/* Inline Error */}
          {error && (
            <p
              role="alert"
              className="px-2 text-[12.5px] font-medium text-red-500"
            >
              {error}
            </p>
          )}

          {/* Primary Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#9AE600] text-[15px] font-bold text-neutral-950 transition-all hover:bg-[#8ED600] active:scale-[0.985] disabled:opacity-70"
            >
              {isSubmitting && <Loader2Icon className="size-4 animate-spin" />}
              <span>{isSubmitting ? t.submitting : t.submit}</span>
            </button>
          </div>
        </form>
      </main>
    </div>
  )
}
