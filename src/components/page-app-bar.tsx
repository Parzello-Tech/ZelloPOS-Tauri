import * as React from "react"
import { useI18n } from "@/hooks/use-app-lang"
import { cn } from "@/lib/utils"
import { ArrowLeftIcon, ChevronLeftIcon } from "lucide-react"

export function PageAppBar({
  title,
  subtitle,
  onBack,
  backAriaLabel,
  backIcon = "chevron",
  centerTitle = false,
  variant = "default",
  right,
  className,
}: {
  title: string
  subtitle?: string
  onBack?: () => void
  backAriaLabel?: string
  backIcon?: "chevron" | "arrow"
  centerTitle?: boolean
  variant?: "default" | "tinted"
  right?: React.ReactNode
  className?: string
}) {
  const { t } = useI18n()
  const resolvedBackLabel = backAriaLabel ?? t("Kembali", "Back")
  const BackIcon = backIcon === "arrow" ? ArrowLeftIcon : ChevronLeftIcon

  return (
    <header
      className={cn(
        "sticky top-0 z-20 -mx-4 flex items-center justify-between gap-3 border-b border-neutral-100/80 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 md:backdrop-blur-md lg:-mx-6 lg:px-6 dark:border-border/60",
        variant === "tinted"
          ? "bg-[#F7FCEE] md:bg-[#F7FCEE]/90 dark:bg-background md:dark:bg-background/90"
          : "bg-background md:bg-background/85",
        className
      )}
    >
      {centerTitle ? (
        <>
          <div className="flex w-10 shrink-0 items-center justify-start">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label={resolvedBackLabel}
                className="flex size-10 items-center justify-center rounded-full text-neutral-900 transition-colors hover:bg-black/5 active:scale-95 dark:text-foreground dark:hover:bg-accent"
              >
                <BackIcon className="size-5 stroke-[2.2]" />
              </button>
            )}
          </div>

          <div className="min-w-0 flex-1 text-center">
            <h1 className="truncate text-[17px] font-extrabold leading-tight tracking-tight text-neutral-950 dark:text-foreground">
              {title}
            </h1>
            {subtitle && (
              <p className="truncate text-[11.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex min-w-10 shrink-0 items-center justify-end gap-2">
            {right}
          </div>
        </>
      ) : (
        <>
          <div className="flex min-w-0 items-center gap-3">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label={resolvedBackLabel}
                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-neutral-100/90 text-neutral-800 transition-colors hover:bg-neutral-200/80 active:scale-95 dark:bg-muted dark:text-foreground"
              >
                <BackIcon className="size-5 stroke-[2.2]" />
              </button>
            )}
            <div className="min-w-0">
              <h1 className="truncate text-[18px] font-extrabold leading-tight tracking-tight text-neutral-950 dark:text-foreground">
                {title}
              </h1>
              {subtitle && (
                <p className="truncate text-[12px] font-medium text-neutral-500 dark:text-muted-foreground">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          {right && (
            <div className="flex shrink-0 items-center gap-2">{right}</div>
          )}
        </>
      )}
    </header>
  )
}
