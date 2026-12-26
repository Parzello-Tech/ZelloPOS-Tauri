import { CheckIcon, ChevronDownIcon, LanguagesIcon } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { type AppLang } from "@/hooks/use-app-lang"
import { cn } from "@/lib/utils"

export function LanguageSwitcher({
  lang,
  onChange,
  className,
}: {
  lang: AppLang
  onChange: (next: AppLang) => void
  className?: string
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={lang === "ID" ? "Pilih bahasa" : "Choose language"}
        className={cn(
          "inline-flex h-9 items-center gap-1.5 rounded-full border border-neutral-100 bg-white px-3.5 text-[13px] font-semibold text-neutral-900 shadow-[0_2px_12px_rgba(0,0,0,0.06)] outline-none transition-colors hover:bg-neutral-50 active:scale-[0.98] dark:border-border dark:bg-card dark:text-foreground",
          className
        )}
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
          onClick={() => onChange("ID")}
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
          onClick={() => onChange("EN")}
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
  )
}
