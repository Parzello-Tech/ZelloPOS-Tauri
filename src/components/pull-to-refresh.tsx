import * as React from "react"
import { Loader2Icon, ArrowDownIcon } from "lucide-react"
import { cn } from "@/lib/utils"

const PULL_THRESHOLD = 72
const MAX_PULL = 110

export function PullToRefresh({
  onRefresh,
  children,
}: {
  onRefresh: () => Promise<void>
  children: React.ReactNode
}) {
  const [pullDistance, setPullDistance] = React.useState(0)
  const [isRefreshing, setIsRefreshing] = React.useState(false)
  const startYRef = React.useRef<number | null>(null)
  const pullingRef = React.useRef(false)

  const canStartPull = () => {
    if (isRefreshing) return false
    return (window.scrollY || document.documentElement.scrollTop || 0) <= 2
  }

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!canStartPull()) return
    startYRef.current = e.touches[0]?.clientY ?? null
    pullingRef.current = false
  }

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (startYRef.current === null || isRefreshing) return
    const currentY = e.touches[0]?.clientY ?? 0
    const delta = currentY - startYRef.current

    if (delta > 0 && canStartPull()) {
      pullingRef.current = true
      const dampened = Math.min(MAX_PULL, delta * 0.5)
      setPullDistance(dampened)
    } else if (pullingRef.current) {
      setPullDistance(0)
      pullingRef.current = false
    }
  }

  const handleTouchEnd = () => {
    const shouldRefresh = pullingRef.current && pullDistance >= PULL_THRESHOLD
    startYRef.current = null
    pullingRef.current = false

    if (shouldRefresh) {
      setIsRefreshing(true)
      setPullDistance(52)
      void onRefresh().finally(() => {
        setIsRefreshing(false)
        setPullDistance(0)
      })
    } else {
      setPullDistance(0)
    }
  }

  const ready = pullDistance >= PULL_THRESHOLD
  const showIndicator = pullDistance > 8 || isRefreshing

  return (
    <div
      className="relative flex flex-1 flex-col"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      {/* Indicator Pill */}
      <div
        aria-live="polite"
        style={{
          height: showIndicator ? `${Math.max(pullDistance, isRefreshing ? 48 : 0)}px` : "0px",
        }}
        className={cn(
          "flex w-full items-center justify-center overflow-hidden transition-[height] duration-200 ease-out",
          !showIndicator && "pointer-events-none"
        )}
      >
        <div className="inline-flex items-center gap-2 rounded-full border border-neutral-100 bg-white px-3.5 py-1.5 text-[12px] font-semibold text-neutral-700 shadow-sm dark:border-border dark:bg-card dark:text-foreground">
          {isRefreshing ? (
            <Loader2Icon className="size-3.5 animate-spin text-[#7AC700]" />
          ) : (
            <ArrowDownIcon
              className={cn(
                "size-3.5 text-[#7AC700] transition-transform duration-200",
                ready && "rotate-180"
              )}
            />
          )}
          <span>
            {isRefreshing
              ? "Menyegarkan data..."
              : ready
                ? "Lepaskan untuk menyegarkan"
                : "Tarik untuk menyegarkan"}
          </span>
        </div>
      </div>

      {children}
    </div>
  )
}
