import * as React from "react"
import { useCachedImageSrc } from "@/lib/image-cache"

export function CachedImage({
  src,
  alt,
  className,
  onError,
  loading = "lazy",
}: {
  src: string | null | undefined
  alt: string
  className?: string
  onError?: React.ReactEventHandler<HTMLImageElement>
  loading?: "lazy" | "eager"
}) {
  const cachedSrc = useCachedImageSrc(src)
  if (!cachedSrc) return null
  return (
    <img
      src={cachedSrc}
      alt={alt}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={onError}
      className={className}
    />
  )
}
