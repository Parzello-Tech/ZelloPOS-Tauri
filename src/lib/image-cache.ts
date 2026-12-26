/**
 * Persistent Image Cache menggunakan Web Cache API (`tauri-pos-image-cache-v1`).
 *
 * - Menghindari download berulang avatar toko, avatar user, dan gambar produk dari Supabase Storage.
 * - Deduplikasi request paralel untuk URL yang sama.
 * - Bekerja offline & di Tauri Desktop (WebView2), Android WebView, serta browser dev.
 */

import * as React from "react"

const IMAGE_CACHE_NAME = "tauri-pos-image-cache-v1"
const memoryBlobUrlMap = new Map<string, string>()
const inflightMap = new Map<string, Promise<string | null>>()

function isCacheableRemoteUrl(url: string | null | undefined): url is string {
  if (!url) return false
  const trimmed = url.trim()
  return trimmed.startsWith("https://") || trimmed.startsWith("http://")
}

async function fetchAndCacheImage(url: string): Promise<string | null> {
  if (memoryBlobUrlMap.has(url)) {
    return memoryBlobUrlMap.get(url) ?? null
  }

  const canUseCacheApi =
    typeof window !== "undefined" && "caches" in window && window.caches != null

  try {
    if (canUseCacheApi) {
      const cache = await window.caches.open(IMAGE_CACHE_NAME)
      const cachedRes = await cache.match(url)
      if (cachedRes && cachedRes.ok) {
        const blob = await cachedRes.blob()
        if (blob.size > 0) {
          const objectUrl = URL.createObjectURL(blob)
          memoryBlobUrlMap.set(url, objectUrl)
          return objectUrl
        }
      }

      const netRes = await fetch(url, {
        mode: "cors",
        credentials: "omit",
        referrerPolicy: "no-referrer",
      })
      if (netRes.ok) {
        const contentType = netRes.headers.get("content-type") ?? ""
        if (contentType && !contentType.startsWith("image/")) {
          return null
        }
        const blob = await netRes.clone().blob()
        if (blob.size > 0) {
          await cache.put(url, netRes.clone())
          const objectUrl = URL.createObjectURL(blob)
          memoryBlobUrlMap.set(url, objectUrl)
          return objectUrl
        }
      }
      return null
    }

    const fallbackRes = await fetch(url, {
      mode: "cors",
      credentials: "omit",
      referrerPolicy: "no-referrer",
    })
    if (!fallbackRes.ok) return null
    const contentType = fallbackRes.headers.get("content-type") ?? ""
    if (contentType && !contentType.startsWith("image/")) {
      return null
    }
    const blob = await fallbackRes.blob()
    if (blob.size === 0) return null
    const objectUrl = URL.createObjectURL(blob)
    memoryBlobUrlMap.set(url, objectUrl)
    return objectUrl
  } catch {
    return null
  }
}

export function getCachedImageUrl(url: string): Promise<string | null> {
  const existing = memoryBlobUrlMap.get(url)
  if (existing) return Promise.resolve(existing)

  const inflight = inflightMap.get(url)
  if (inflight) return inflight

  const promise = fetchAndCacheImage(url).finally(() => {
    inflightMap.delete(url)
  })
  inflightMap.set(url, promise)
  return promise
}

export function useCachedImageSrc(
  url: string | null | undefined
): string | null {
  const [resolved, setResolved] = React.useState<string | null>(() => {
    if (!url) return null
    if (!isCacheableRemoteUrl(url)) return url
    return memoryBlobUrlMap.get(url) ?? url
  })

  React.useEffect(() => {
    if (!url) {
      setResolved(null)
      return
    }
    if (!isCacheableRemoteUrl(url)) {
      setResolved(url)
      return
    }

    const mem = memoryBlobUrlMap.get(url)
    if (mem) {
      setResolved(mem)
      return
    }

    // Tampilkan URL asli langsung jika belum ada di cache memori agar tidak berkedip kosong
    setResolved(url)

    let cancelled = false
    void getCachedImageUrl(url).then((blobUrl) => {
      if (cancelled || !blobUrl) return
      setResolved(blobUrl)
    })

    return () => {
      cancelled = true
    }
  }, [url])

  return resolved
}

export async function clearImageCache(): Promise<void> {
  for (const blobUrl of memoryBlobUrlMap.values()) {
    try {
      URL.revokeObjectURL(blobUrl)
    } catch {
      // Abaikan
    }
  }
  memoryBlobUrlMap.clear()
  inflightMap.clear()
  if (typeof window !== "undefined" && "caches" in window) {
    await window.caches.delete(IMAGE_CACHE_NAME).catch(() => false)
  }
}
