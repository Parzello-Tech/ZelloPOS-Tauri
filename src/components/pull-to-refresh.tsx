import * as React from "react"
import { ArrowDownIcon, Loader2Icon } from "lucide-react"
import { useI18n } from "@/hooks/use-app-lang"
import { cn } from "@/lib/utils"

const PULL_THRESHOLD = 72
const MAX_TOP_BOUNCE = 124
const MAX_BOTTOM_BOUNCE = 92
const SPRING_BACK_TRANSITION = "transform 420ms cubic-bezier(0.18, 0.89, 0.32, 1.12)"
const SETTLE_TRANSITION = "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)"

/**
 * Kurva resistensi elastis ala Flutter BouncingScrollPhysics():
 * responsif saat tarikan awal, lalu melambat halus mendekati batas maksimum.
 */
function applyBounceResistance(delta: number, max: number): number {
  const abs = Math.abs(delta)
  const sign = delta < 0 ? -1 : 1
  const dampened = (abs * 0.55) / (1 + abs / (max * 2.2))
  return sign * Math.min(max, dampened)
}

function getViewportScrollMetrics() {
  const doc = document.documentElement
  const scrollTop = window.scrollY || doc.scrollTop || 0
  const viewHeight = window.innerHeight || doc.clientHeight || 0
  const scrollHeight = Math.max(doc.scrollHeight, document.body.scrollHeight)
  const atTop = scrollTop <= 2
  const atBottom = scrollTop + viewHeight >= scrollHeight - 2
  return { atTop, atBottom }
}

function isIgnoredTouchTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  return Boolean(
    target.closest(
      'input, textarea, select, [role="dialog"], [role="alertdialog"], [data-slot="drawer-content"], [data-slot="sheet-content"], [data-no-bounce="true"]'
    )
  )
}

/**
 * Wrapper scroll elastis ringan (Flutter BouncingScrollPhysics)
 * untuk halaman tanpa Pull-to-Refresh (Login, Register, Pilih Toko, dll.).
 */
export function BouncingScrollContainer({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <PullToRefresh enableRefresh={false} className={className}>
      {children}
    </PullToRefresh>
  )
}

/**
 * PullToRefresh + Flutter BouncingScrollPhysics() (atas & bawah).
 *
 * Performa tinggi di Android WebView:
 * - Tidak memanggil setState pada setiap touchmove (menggunakan transform GPU langsung pada ref).
 * - Membersihkan `transform` kembali ke "" setelah spring-back selesai agar elemen
 *   `position: fixed` di dalam halaman tidak terjebak containing block.
 */
export function PullToRefresh({
  onRefresh,
  enableRefresh = true,
  className,
  children,
}: {
  onRefresh?: () => Promise<void>
  enableRefresh?: boolean
  className?: string
  children: React.ReactNode
}) {
  const { t } = useI18n()
  const contentRef = React.useRef<HTMLDivElement | null>(null)
  const pillWrapRef = React.useRef<HTMLDivElement | null>(null)

  const startXRef = React.useRef<number | null>(null)
  const startYRef = React.useRef<number | null>(null)
  const bounceModeRef = React.useRef<"none" | "top" | "bottom">("none")
  const offsetRef = React.useRef(0)
  const isRefreshingRef = React.useRef(false)
  const axisLockedRef = React.useRef<"none" | "vertical" | "horizontal">("none")
  const clearTimerRef = React.useRef<number | null>(null)

  const [isRefreshing, setIsRefreshing] = React.useState(false)
  const [readyToRefresh, setReadyToRefresh] = React.useState(false)
  const readyRef = React.useRef(false)

  const applyTransform = React.useCallback((offset: number, transition = "") => {
    offsetRef.current = offset
    const contentEl = contentRef.current
    if (contentEl) {
      contentEl.style.transition = transition
      if (offset === 0 && !transition) {
        contentEl.style.transform = ""
        contentEl.style.willChange = "auto"
      } else {
        contentEl.style.willChange = "transform"
        contentEl.style.transform = `translate3d(0, ${offset.toFixed(2)}px, 0)`
      }
    }

    const pillEl = pillWrapRef.current
    if (pillEl) {
      if (offset > 6) {
        const clamped = Math.min(offset, 84)
        const progress = Math.min(1, offset / PULL_THRESHOLD)
        pillEl.style.transition = transition
        pillEl.style.opacity = `${Math.min(1, progress * 1.15).toFixed(2)}`
        pillEl.style.transform = `translate3d(-50%, ${(clamped - 44).toFixed(1)}px, 0)`
      } else {
        pillEl.style.transition = transition
        pillEl.style.opacity = "0"
        pillEl.style.transform = "translate3d(-50%, -48px, 0)"
      }
    }
  }, [])

  const scheduleCleanup = React.useCallback((delayMs: number) => {
    if (clearTimerRef.current !== null) {
      window.clearTimeout(clearTimerRef.current)
    }
    clearTimerRef.current = window.setTimeout(() => {
      clearTimerRef.current = null
      if (offsetRef.current === 0 && contentRef.current) {
        contentRef.current.style.transition = ""
        contentRef.current.style.transform = ""
        contentRef.current.style.willChange = "auto"
      }
    }, delayMs)
  }, [])

  React.useEffect(() => {
    return () => {
      if (clearTimerRef.current !== null) {
        window.clearTimeout(clearTimerRef.current)
      }
    }
  }, [])

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (isRefreshingRef.current) return
    if (isIgnoredTouchTarget(e.target)) {
      startYRef.current = null
      return
    }
    if (clearTimerRef.current !== null) {
      window.clearTimeout(clearTimerRef.current)
      clearTimerRef.current = null
    }
    const touch = e.touches[0]
    if (!touch) return
    startXRef.current = touch.clientX
    startYRef.current = touch.clientY
    bounceModeRef.current = "none"
    axisLockedRef.current = "none"
  }

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (startYRef.current === null || startXRef.current === null || isRefreshingRef.current) {
      return
    }
    const touch = e.touches[0]
    if (!touch) return

    const dx = touch.clientX - startXRef.current
    const dy = touch.clientY - startYRef.current

    if (axisLockedRef.current === "none") {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
      axisLockedRef.current = Math.abs(dx) > Math.abs(dy) ? "horizontal" : "vertical"
    }

    if (axisLockedRef.current === "horizontal") return

    const { atTop, atBottom } = getViewportScrollMetrics()

    if (bounceModeRef.current === "none") {
      if (dy > 0 && atTop) {
        bounceModeRef.current = "top"
        startYRef.current = touch.clientY
        return
      }
      if (dy < 0 && atBottom) {
        bounceModeRef.current = "bottom"
        startYRef.current = touch.clientY
        return
      }
      return
    }

    if (bounceModeRef.current === "top") {
      if (dy <= 0 || !atTop) {
        bounceModeRef.current = "none"
        applyTransform(0, "")
        if (readyRef.current) {
          readyRef.current = false
          setReadyToRefresh(false)
        }
        return
      }
      const offset = applyBounceResistance(dy, MAX_TOP_BOUNCE)
      applyTransform(offset, "")
      if (enableRefresh && onRefresh) {
        const nextReady = offset >= PULL_THRESHOLD
        if (nextReady !== readyRef.current) {
          readyRef.current = nextReady
          setReadyToRefresh(nextReady)
        }
      }
      return
    }

    if (bounceModeRef.current === "bottom") {
      if (dy >= 0 || !atBottom) {
        bounceModeRef.current = "none"
        applyTransform(0, "")
        return
      }
      const offset = applyBounceResistance(dy, MAX_BOTTOM_BOUNCE)
      applyTransform(offset, "")
    }
  }

  const handleTouchEnd = () => {
    const mode = bounceModeRef.current
    const currentOffset = offsetRef.current
    startXRef.current = null
    startYRef.current = null
    bounceModeRef.current = "none"
    axisLockedRef.current = "none"

    if (mode === "none" && currentOffset === 0) return

    const shouldRefresh =
      Boolean(enableRefresh && onRefresh) &&
      mode === "top" &&
      currentOffset >= PULL_THRESHOLD &&
      !isRefreshingRef.current

    readyRef.current = false
    setReadyToRefresh(false)

    if (shouldRefresh && onRefresh) {
      isRefreshingRef.current = true
      setIsRefreshing(true)
      applyTransform(58, SETTLE_TRANSITION)
      void onRefresh().finally(() => {
        isRefreshingRef.current = false
        setIsRefreshing(false)
        applyTransform(0, SPRING_BACK_TRANSITION)
        scheduleCleanup(450)
      })
      return
    }

    applyTransform(0, SPRING_BACK_TRANSITION)
    scheduleCleanup(450)
  }

  return (
    <div
      className={cn("relative flex flex-1 flex-col overflow-x-clip", className)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      {enableRefresh && onRefresh && (
        <div
          ref={pillWrapRef}
          aria-live="polite"
          style={{
            opacity: 0,
            transform: "translate3d(-50%, -48px, 0)",
          }}
          className="pointer-events-none fixed top-[calc(0.5rem+env(safe-area-inset-top))] left-1/2 z-40"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-neutral-100 bg-white px-3.5 py-1.5 text-[12px] font-semibold text-neutral-700 shadow-sm dark:border-border dark:bg-card dark:text-foreground">
            {isRefreshing ? (
              <Loader2Icon className="size-3.5 animate-spin text-[#7AC700]" />
            ) : (
              <ArrowDownIcon
                className={cn(
                  "size-3.5 text-[#7AC700] transition-transform duration-200",
                  readyToRefresh && "rotate-180"
                )}
              />
            )}
            <span className="whitespace-nowrap">
              {isRefreshing
                ? t("Menyegarkan data...", "Refreshing data...")
                : readyToRefresh
                  ? t("Lepaskan untuk menyegarkan", "Release to refresh")
                  : t("Tarik untuk menyegarkan", "Pull to refresh")}
            </span>
          </div>
        </div>
      )}

      <div ref={contentRef} className="flex flex-1 flex-col">
        {children}
      </div>
    </div>
  )
}
