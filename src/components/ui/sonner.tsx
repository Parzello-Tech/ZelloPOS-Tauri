"use client"

import * as React from "react"
import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { useIsMobile } from "@/hooks/use-mobile"
import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react"

const MOBILE_SWIPE_DIRECTIONS: ToasterProps["swipeDirections"] = [
  "top",
  "left",
  "right",
]

const DESKTOP_SWIPE_DIRECTIONS: ToasterProps["swipeDirections"] = [
  "bottom",
  "left",
  "right",
]

function ToastIconTile({
  toneClassName,
  children,
}: {
  toneClassName: string
  children: React.ReactNode
}) {
  return (
    <span
      className={`flex size-8 shrink-0 items-center justify-center rounded-[11px] ${toneClassName}`}
    >
      {children}
    </span>
  )
}

export const APP_TOAST_ICONS: ToasterProps["icons"] = {
  success: (
    <ToastIconTile toneClassName="bg-[#F2FBE0] text-[#5B8A00] dark:bg-lime-500/20 dark:text-lime-300">
      <CircleCheckIcon className="size-4.5 stroke-[2.2]" />
    </ToastIconTile>
  ),
  info: (
    <ToastIconTile toneClassName="bg-sky-50 text-sky-600 dark:bg-sky-500/20 dark:text-sky-300">
      <InfoIcon className="size-4.5 stroke-[2.2]" />
    </ToastIconTile>
  ),
  warning: (
    <ToastIconTile toneClassName="bg-amber-50 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300">
      <TriangleAlertIcon className="size-4.5 stroke-[2.2]" />
    </ToastIconTile>
  ),
  error: (
    <ToastIconTile toneClassName="bg-rose-50 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300">
      <OctagonXIcon className="size-4.5 stroke-[2.2]" />
    </ToastIconTile>
  ),
  loading: (
    <ToastIconTile toneClassName="bg-neutral-100 text-neutral-600 dark:bg-muted dark:text-muted-foreground">
      <Loader2Icon className="size-4.5 animate-spin stroke-[2.2]" />
    </ToastIconTile>
  ),
}

export const APP_TOAST_CLASSNAMES: NonNullable<
  ToasterProps["toastOptions"]
>["classNames"] = {
  toast:
    "group toast w-full !items-center !gap-3 !rounded-[18px] !border !border-neutral-200/90 !bg-white/98 !px-3.5 !py-3 !text-neutral-950 !shadow-[0_12px_32px_rgba(14,20,27,0.14)] backdrop-blur-md touch-pan-x dark:!border-border dark:!bg-card/98 dark:!text-foreground dark:!shadow-[0_12px_32px_rgba(0,0,0,0.45)]",
  content: "flex-1 min-w-0 gap-0.5",
  title: "!text-[13.5px] !font-bold !leading-snug",
  description:
    "!text-[12px] !font-medium !leading-snug !text-neutral-500 dark:!text-muted-foreground break-words",
  icon: "!m-0 !size-8 !w-8 !h-8 shrink-0",
  actionButton:
    "!h-8 !shrink-0 !rounded-[10px] !bg-[#9DE100] !px-3 !text-[12px] !font-bold !text-[#0E141B] hover:!bg-[#93D300] active:scale-95 transition-transform",
  cancelButton:
    "!h-8 !shrink-0 !rounded-[10px] !bg-neutral-100 !px-3 !text-[12px] !font-semibold !text-neutral-700 hover:!bg-neutral-200 dark:!bg-muted dark:!text-foreground",
  closeButton:
    "!static !order-last !m-0 !ml-1 !size-7 !shrink-0 !transform-none !rounded-full !border-0 !bg-transparent !text-neutral-400 hover:!bg-neutral-100 hover:!text-neutral-700 dark:hover:!bg-muted dark:hover:!text-foreground",
  success:
    "!border-[#C6EE68] dark:!border-lime-500/40",
  error:
    "!border-rose-200 dark:!border-rose-500/40",
  warning:
    "!border-amber-200 dark:!border-amber-500/40",
  info:
    "!border-sky-200 dark:!border-sky-500/40",
}

const Toaster = ({
  position,
  swipeDirections,
  duration = 3500,
  gap = 10,
  visibleToasts = 3,
  closeButton = true,
  offset = {
    bottom: 24,
    top: "calc(env(safe-area-inset-top) + 14px)",
    left: 16,
    right: 16,
  },
  mobileOffset = {
    top: "calc(env(safe-area-inset-top) + 12px)",
    left: 12,
    right: 12,
  },
  toastOptions,
  icons,
  ...props
}: ToasterProps) => {
  const { theme = "system" } = useTheme()
  const isMobile = useIsMobile()
  const resolvedPosition = position ?? (isMobile ? "top-center" : "bottom-center")
  const resolvedSwipeDirections =
    swipeDirections ??
    (isMobile ? MOBILE_SWIPE_DIRECTIONS : DESKTOP_SWIPE_DIRECTIONS)

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      position={resolvedPosition}
      swipeDirections={resolvedSwipeDirections}
      duration={duration}
      gap={gap}
      visibleToasts={visibleToasts}
      closeButton={closeButton}
      offset={offset}
      mobileOffset={mobileOffset}
      icons={{ ...APP_TOAST_ICONS, ...icons }}
      toastOptions={{
        ...toastOptions,
        classNames: {
          ...APP_TOAST_CLASSNAMES,
          ...toastOptions?.classNames,
        },
      }}
      {...props}
    />
  )
}

export { Toaster, Toaster as AppToaster }
