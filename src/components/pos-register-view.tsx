import * as React from "react"
import { toast } from "sonner"
import {
  CheckIcon,
  ChevronDownIcon,
  EyeIcon,
  EyeOffIcon,
  LanguagesIcon,
  Loader2Icon,
} from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  signInWithGoogle,
  signUpWithEmail,
} from "@/lib/supabase-auth"
import { cn } from "@/lib/utils"

type AuthLang = "ID" | "EN"

const COPY: Record<
  AuthLang,
  {
    title: string
    subtitle: string
    nameLabel: string
    namePlaceholder: string
    emailLabel: string
    emailPlaceholder: string
    passwordLabel: string
    passwordPlaceholder: string
    confirmPasswordLabel: string
    confirmPasswordPlaceholder: string
    submit: string
    submitting: string
    or: string
    googleButton: string
    hasAccount: string
    login: string
    emptyError: string
    invalidEmail: string
    passwordTooShort: string
    passwordMismatch: string
    registerSuccess: string
    googleSuccess: string
    showPassword: string
    hidePassword: string
    showConfirmPassword: string
    hideConfirmPassword: string
  }
> = {
  ID: {
    title: "Buat Akun",
    subtitle: "Mulai kelola bisnis Anda dengan sistem POS modern.",
    nameLabel: "Nama Lengkap",
    namePlaceholder: "Masukkan nama lengkap Anda",
    emailLabel: "Email",
    emailPlaceholder: "Masukkan email Anda",
    passwordLabel: "Password",
    passwordPlaceholder: "Masukkan kata sandi Anda",
    confirmPasswordLabel: "Konfirmasi Password",
    confirmPasswordPlaceholder: "Konfirmasi kata sandi Anda",
    submit: "Daftar",
    submitting: "Memproses...",
    or: "ATAU",
    googleButton: "Lanjutkan dengan Google",
    hasAccount: "Sudah punya akun?",
    login: "Masuk",
    emptyError: "Semua kolom wajib diisi.",
    invalidEmail: "Format email tidak valid.",
    passwordTooShort: "Password minimal 6 karakter.",
    passwordMismatch: "Konfirmasi password tidak cocok.",
    registerSuccess: "Akun berhasil dibuat. Selamat datang di Tauri POS!",
    googleSuccess: "Berhasil masuk dengan Google.",
    showPassword: "Tampilkan password",
    hidePassword: "Sembunyikan password",
    showConfirmPassword: "Tampilkan konfirmasi password",
    hideConfirmPassword: "Sembunyikan konfirmasi password",
  },
  EN: {
    title: "Create Account",
    subtitle: "Start managing your business with a modern POS system.",
    nameLabel: "Full Name",
    namePlaceholder: "Enter your full name",
    emailLabel: "Email",
    emailPlaceholder: "Enter your email",
    passwordLabel: "Password",
    passwordPlaceholder: "Enter your password",
    confirmPasswordLabel: "Confirm Password",
    confirmPasswordPlaceholder: "Confirm your password",
    submit: "Sign Up",
    submitting: "Creating account...",
    or: "OR",
    googleButton: "Continue with Google",
    hasAccount: "Already have an account?",
    login: "Sign In",
    emptyError: "All fields are required.",
    invalidEmail: "Please enter a valid email address.",
    passwordTooShort: "Password must be at least 6 characters.",
    passwordMismatch: "Passwords do not match.",
    registerSuccess: "Account created. Welcome to Tauri POS!",
    googleSuccess: "Successfully signed in with Google.",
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
      className={cn("size-[18px]", className)}
      aria-hidden="true"
    >
      <path
        d="M21.35 11.1H12v3.2h5.35c-.25 1.45-1.5 4.25-5.35 4.25-3.22 0-5.85-2.66-5.85-5.95s2.63-5.95 5.85-5.95c1.83 0 3.06.78 3.76 1.45l2.56-2.46C16.68 4.1 14.55 3.15 12 3.15 7.03 3.15 3 7.18 3 12.15s4.03 9 9 9c5.19 0 8.63-3.65 8.63-8.79 0-.59-.07-1.04-.28-1.26Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function PosRegisterView({
  onRegister,
  onGoLogin,
}: {
  onRegister: (payload: {
    fullName: string
    email: string
    provider: "email" | "google"
  }) => void
  onGoLogin: () => void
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
  const [fullName, setFullName] = React.useState("")
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [confirmPassword, setConfirmPassword] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [isGoogleLoading, setIsGoogleLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!isGoogleLoading) return
    const reset = () => {
      window.setTimeout(() => setIsGoogleLoading(false), 1200)
    }
    window.addEventListener("focus", reset)
    return () => window.removeEventListener("focus", reset)
  }, [isGoogleLoading])

  const t = COPY[lang]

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
    if (isSubmitting || isGoogleLoading) return

    const trimmedName = fullName.trim()
    const trimmedEmail = email.trim()

    if (!trimmedName || !trimmedEmail || !password || !confirmPassword) {
      setError(t.emptyError)
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError(t.invalidEmail)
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
      const data = await signUpWithEmail(trimmedName, trimmedEmail, password)
      if (!data.session) {
        toast.info(
          lang === "ID"
            ? "Akun dibuat! Silakan verifikasi email Anda sebelum masuk."
            : "Account created! Please verify your email before signing in."
        )
        onGoLogin()
        return
      }
      toast.success(t.registerSuccess)
      onRegister({
        fullName: trimmedName,
        email: trimmedEmail,
        provider: "email",
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal membuat akun."
      setError(msg)
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleGoogleRegister = async () => {
    if (isSubmitting || isGoogleLoading) return
    setError(null)
    setIsGoogleLoading(true)
    try {
      await signInWithGoogle()
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal memulai daftar Google."
      setError(msg)
      toast.error(msg)
      setIsGoogleLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-dvh w-full flex-col bg-white px-5 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-neutral-950 dark:bg-background dark:text-foreground">
      {/* Top Bar: Language Switcher */}
      <header className="flex w-full items-center justify-end">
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

      {/* Main Centered Auth Form */}
      <main className="mx-auto flex w-full max-w-[380px] flex-1 flex-col justify-center py-8">
        {/* Heading */}
        <div className="mb-7 text-center">
          <h1 className="text-[26px] leading-tight font-bold tracking-tight text-neutral-950 sm:text-[28px] dark:text-foreground">
            {t.title}
          </h1>
          <p className="mx-auto mt-2.5 max-w-[320px] text-[13.5px] leading-[1.45] font-normal text-[#8E939E] dark:text-muted-foreground">
            {t.subtitle}
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Nama Lengkap */}
          <div className="space-y-2">
            <label
              htmlFor="register-name"
              className="block text-[13.5px] font-bold text-neutral-950 dark:text-foreground"
            >
              {t.nameLabel}
            </label>
            <input
              id="register-name"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value)
                if (error) setError(null)
              }}
              placeholder={t.namePlaceholder}
              className="h-[50px] w-full rounded-full bg-[#F1F2F4] px-5 text-[14px] text-neutral-950 placeholder:text-[#A0A5B0] outline-none transition-shadow focus:ring-2 focus:ring-[#9AE600]/70 dark:bg-muted dark:text-foreground dark:placeholder:text-muted-foreground"
            />
          </div>

          {/* Email */}
          <div className="space-y-2">
            <label
              htmlFor="register-email"
              className="block text-[13.5px] font-bold text-neutral-950 dark:text-foreground"
            >
              {t.emailLabel}
            </label>
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                if (error) setError(null)
              }}
              placeholder={t.emailPlaceholder}
              className="h-[50px] w-full rounded-full bg-[#F1F2F4] px-5 text-[14px] text-neutral-950 placeholder:text-[#A0A5B0] outline-none transition-shadow focus:ring-2 focus:ring-[#9AE600]/70 dark:bg-muted dark:text-foreground dark:placeholder:text-muted-foreground"
            />
          </div>

          {/* Password */}
          <div className="space-y-2">
            <label
              htmlFor="register-password"
              className="block text-[13.5px] font-bold text-neutral-950 dark:text-foreground"
            >
              {t.passwordLabel}
            </label>
            <div className="relative">
              <input
                id="register-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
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
          </div>

          {/* Konfirmasi Password */}
          <div className="space-y-2">
            <label
              htmlFor="register-confirm-password"
              className="block text-[13.5px] font-bold text-neutral-950 dark:text-foreground"
            >
              {t.confirmPasswordLabel}
            </label>
            <div className="relative">
              <input
                id="register-confirm-password"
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
              disabled={isSubmitting || isGoogleLoading}
              className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#9AE600] text-[15px] font-bold text-neutral-950 transition-all hover:bg-[#8ED600] active:scale-[0.985] disabled:opacity-70"
            >
              {isSubmitting && <Loader2Icon className="size-4 animate-spin" />}
              <span>{isSubmitting ? t.submitting : t.submit}</span>
            </button>
          </div>
        </form>

        {/* Divider */}
        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-neutral-200/80 dark:bg-border" />
          <span className="text-[11px] font-medium tracking-[0.06em] text-[#9A9FA8] uppercase dark:text-muted-foreground">
            {t.or}
          </span>
          <div className="h-px flex-1 bg-neutral-200/80 dark:bg-border" />
        </div>

        {/* Google Button */}
        <button
          type="button"
          onClick={handleGoogleRegister}
          disabled={isSubmitting || isGoogleLoading}
          className="flex h-[50px] w-full items-center justify-center gap-2.5 rounded-full bg-[#F1F2F4] text-[14px] font-bold text-neutral-950 transition-all hover:bg-[#E7E9ED] active:scale-[0.985] disabled:opacity-70 dark:bg-muted dark:text-foreground dark:hover:bg-accent"
        >
          {isGoogleLoading ? (
            <Loader2Icon className="size-4 animate-spin" />
          ) : (
            <GoogleMonochromeIcon />
          )}
          <span>{t.googleButton}</span>
        </button>

        {/* Footer Login Link */}
        <p className="mt-6 text-center text-[13.5px] text-[#8E939E] dark:text-muted-foreground">
          {t.hasAccount}{" "}
          <button
            type="button"
            onClick={onGoLogin}
            className="font-bold text-neutral-950 transition-opacity hover:opacity-75 dark:text-foreground"
          >
            {t.login}
          </button>
        </p>
      </main>
    </div>
  )
}
