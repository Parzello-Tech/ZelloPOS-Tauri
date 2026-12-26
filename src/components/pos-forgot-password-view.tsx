import * as React from "react"
import { toast } from "sonner"
import {
  ArrowLeftIcon,
  CheckIcon,
  ChevronDownIcon,
  KeyRoundIcon,
  LanguagesIcon,
  Loader2Icon,
  MailCheckIcon,
} from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { sendPasswordReset } from "@/lib/supabase-auth"
import { cn } from "@/lib/utils"

type AuthLang = "ID" | "EN"

const COPY: Record<
  AuthLang,
  {
    title: string
    subtitle: string
    emailLabel: string
    emailPlaceholder: string
    submit: string
    submitting: string
    backToLogin: string
    emptyError: string
    invalidEmail: string
    sentTitle: string
    sentSubtitlePrefix: string
    sentSubtitleSuffix: string
    resend: string
    resentToast: string
    sentToast: string
  }
> = {
  ID: {
    title: "Lupa Kata Sandi",
    subtitle:
      "Masukkan email Anda dan kami akan mengirimkan tautan pemulihan kata sandi.",
    emailLabel: "Alamat Email",
    emailPlaceholder: "Masukkan email Anda",
    submit: "Kirim Tautan Pemulihan",
    submitting: "Mengirim...",
    backToLogin: "Kembali ke Masuk",
    emptyError: "Alamat email wajib diisi.",
    invalidEmail: "Format email tidak valid.",
    sentTitle: "Tautan Terkirim",
    sentSubtitlePrefix: "Kami telah mengirimkan tautan pemulihan ke",
    sentSubtitleSuffix: "Silakan periksa kotak masuk atau folder spam Anda.",
    resend: "Kirim Ulang Tautan",
    resentToast: "Tautan pemulihan berhasil dikirim ulang.",
    sentToast: "Tautan pemulihan telah dikirim ke email Anda.",
  },
  EN: {
    title: "Forgot Password",
    subtitle:
      "Enter your email and we will send you a password recovery link.",
    emailLabel: "Email Address",
    emailPlaceholder: "Enter your email",
    submit: "Send Recovery Link",
    submitting: "Sending...",
    backToLogin: "Back to Sign In",
    emptyError: "Email address is required.",
    invalidEmail: "Please enter a valid email address.",
    sentTitle: "Link Sent",
    sentSubtitlePrefix: "We have sent a recovery link to",
    sentSubtitleSuffix: "Please check your inbox or spam folder.",
    resend: "Resend Link",
    resentToast: "Recovery link has been resent.",
    sentToast: "Recovery link has been sent to your email.",
  },
}

const STORAGE_LANG_KEY = "tauri-pos-login-lang"

export function PosForgotPasswordView({
  onBackToLogin,
}: {
  onBackToLogin: () => void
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
  const [email, setEmail] = React.useState("")
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [isSent, setIsSent] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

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
    if (isSubmitting) return

    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      setError(t.emptyError)
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError(t.invalidEmail)
      return
    }

    setError(null)
    setIsSubmitting(true)

    try {
      await sendPasswordReset(trimmedEmail)
      setIsSent(true)
      toast.success(t.sentToast)
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal mengirim tautan pemulihan."
      setError(msg)
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleResend = async () => {
    if (isSubmitting) return
    setIsSubmitting(true)
    try {
      await sendPasswordReset(email.trim())
      toast.success(t.resentToast)
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal mengirim ulang tautan."
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="relative flex min-h-dvh w-full flex-col bg-white px-5 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-neutral-950 dark:bg-background dark:text-foreground">
      {/* Top Bar: Back Button & Language Switcher */}
      <header className="flex w-full items-center justify-between">
        <button
          type="button"
          onClick={onBackToLogin}
          aria-label={t.backToLogin}
          className="flex size-9 items-center justify-center rounded-full border border-neutral-100 bg-white text-neutral-900 shadow-[0_2px_12px_rgba(0,0,0,0.06)] transition-colors hover:bg-neutral-50 active:scale-95 dark:border-border dark:bg-card dark:text-foreground"
        >
          <ArrowLeftIcon className="size-4.5 stroke-[2]" />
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

      {/* Main Centered Content */}
      <main className="mx-auto flex w-full max-w-[380px] flex-1 flex-col justify-center py-8">
        {!isSent ? (
          <>
            {/* Icon & Heading */}
            <div className="mb-6 flex flex-col items-center text-center">
              <div className="mb-5 flex size-14 items-center justify-center rounded-full bg-[#F1F2F4] text-neutral-900 dark:bg-muted dark:text-foreground">
                <KeyRoundIcon className="size-6 stroke-[2]" />
              </div>

              <h1 className="text-[26px] leading-tight font-bold tracking-tight text-neutral-950 sm:text-[28px] dark:text-foreground">
                {t.title}
              </h1>
              <p className="mt-2.5 max-w-[310px] text-[13.5px] leading-[1.45] text-[#8E939E] dark:text-muted-foreground">
                {t.subtitle}
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="space-y-2">
                <label
                  htmlFor="forgot-email"
                  className="block text-[13.5px] font-bold text-neutral-950 dark:text-foreground"
                >
                  {t.emailLabel}
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  autoComplete="email"
                  autoFocus
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    if (error) setError(null)
                  }}
                  placeholder={t.emailPlaceholder}
                  className="h-[50px] w-full rounded-full bg-[#F1F2F4] px-5 text-[14px] text-neutral-950 placeholder:text-[#A0A5B0] outline-none transition-shadow focus:ring-2 focus:ring-[#9AE600]/70 dark:bg-muted dark:text-foreground dark:placeholder:text-muted-foreground"
                />
              </div>

              {error && (
                <p
                  role="alert"
                  className="px-2 text-[12.5px] font-medium text-red-500"
                >
                  {error}
                </p>
              )}

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#9AE600] text-[15px] font-bold text-neutral-950 transition-all hover:bg-[#8ED600] active:scale-[0.985] disabled:opacity-70"
                >
                  {isSubmitting && (
                    <Loader2Icon className="size-4 animate-spin" />
                  )}
                  <span>{isSubmitting ? t.submitting : t.submit}</span>
                </button>
              </div>
            </form>

            {/* Back to Login Link */}
            <button
              type="button"
              onClick={onBackToLogin}
              className="mx-auto mt-6 text-[13.5px] font-bold text-neutral-950 transition-opacity hover:opacity-75 dark:text-foreground"
            >
              {t.backToLogin}
            </button>
          </>
        ) : (
          <div className="flex flex-col items-center text-center">
            <div className="mb-5 flex size-14 items-center justify-center rounded-full bg-[#F1FDE0] text-[#4D7C0F] dark:bg-lime-500/20 dark:text-lime-300">
              <MailCheckIcon className="size-6 stroke-[2]" />
            </div>

            <h1 className="text-[26px] leading-tight font-bold tracking-tight text-neutral-950 dark:text-foreground">
              {t.sentTitle}
            </h1>
            <p className="mt-2.5 max-w-[320px] text-[13.5px] leading-[1.5] text-[#8E939E] dark:text-muted-foreground">
              {t.sentSubtitlePrefix}{" "}
              <span className="font-bold text-neutral-900 dark:text-foreground">
                {email.trim()}
              </span>
              . {t.sentSubtitleSuffix}
            </p>

            <button
              type="button"
              onClick={onBackToLogin}
              className="mt-7 flex h-[52px] w-full items-center justify-center rounded-full bg-[#9AE600] text-[15px] font-bold text-neutral-950 transition-all hover:bg-[#8ED600] active:scale-[0.985]"
            >
              {t.backToLogin}
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleResend}
              className="mt-5 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#8E939E] transition-colors hover:text-neutral-950 disabled:opacity-60 dark:text-muted-foreground dark:hover:text-foreground"
            >
              {isSubmitting && <Loader2Icon className="size-3.5 animate-spin" />}
              <span>{t.resend}</span>
            </button>
          </div>
        )}
      </main>
    </div>
  )
}
