/**
 * Persistent Image Cache:
 * - Di Tauri Native (Desktop & Android): disimpan langsung di Disk Cache native via Rust
 *   (`get_cached_image_path` / `write_cached_image` / `clear_image_disk_cache`) dan
 *   ditampilkan lewat protokol `asset://` (`convertFileSrc`) agar hemat RAM WebView.
 * - Di Web Browser dev: fallback ke Web Cache API (`tauri-pos-image-cache-v1`).
 */

import * as React from "react"
import { convertFileSrc, invoke, isTauri } from "@tauri-apps/api/core"

const IMAGE_CACHE_NAME = "tauri-pos-image-cache-v1"
const memoryResolvedMap = new Map<string, string>()
const inflightMap = new Map<string, Promise<string | null>>()

function isCacheableRemoteUrl(url: string | null | undefined): url is string {
  if (!url) return false
  const trimmed = url.trim()
  return trimmed.startsWith("https://") || trimmed.startsWith("http://")
}

function guessExtFromContentType(contentType: string, url: string): string {
  const ct = contentType.toLowerCase()
  if (ct.includes("webp")) return "webp"
  if (ct.includes("png")) return "png"
  if (ct.includes("jpeg") || ct.includes("jpg")) return "jpg"
  if (ct.includes("gif")) return "gif"
  if (ct.includes("svg")) return "svg"
  const cleanUrl = url.split("?")[0].split("#")[0].toLowerCase()
  for (const ext of ["webp", "png", "jpg", "jpeg", "gif", "svg"]) {
    if (cleanUrl.endsWith(`.${ext}`)) return ext === "jpeg" ? "jpg" : ext
  }
  return "png"
}

async function fetchAndCacheImage(url: string): Promise<string | null> {
  if (memoryResolvedMap.has(url)) {
    return memoryResolvedMap.get(url) ?? null
  }

  // Jalur utama Tauri Native: Disk Cache Rust + asset:// protocol (hemat RAM WebView)
  if (isTauri()) {
    try {
      const existingPath = await invoke<string | null>("get_cached_image_path", {
        url,
      })
      if (existingPath) {
        const assetUrl = convertFileSrc(existingPath)
        memoryResolvedMap.set(url, assetUrl)
        return assetUrl
      }

      const netRes = await fetch(url, {
        mode: "cors",
        credentials: "omit",
        referrerPolicy: "no-referrer",
      })
      if (!netRes.ok) return null
      const contentType = netRes.headers.get("content-type") ?? ""
      if (contentType && !contentType.startsWith("image/")) {
        return null
      }
      const buffer = await netRes.arrayBuffer()
      if (buffer.byteLength === 0) return null

      const ext = guessExtFromContentType(contentType, url)
      const savedPath = await invoke<string>("write_cached_image", {
        url,
        bytes: Array.from(new Uint8Array(buffer)),
        ext,
      })
      const assetUrl = convertFileSrc(savedPath)
      memoryResolvedMap.set(url, assetUrl)
      return assetUrl
    } catch {
      // Fallback ke Cache API browser bila native gagal
    }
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
          memoryResolvedMap.set(url, objectUrl)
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
          memoryResolvedMap.set(url, objectUrl)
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
    memoryResolvedMap.set(url, objectUrl)
    return objectUrl
  } catch {
    return null
  }
}

export function getCachedImageUrl(url: string): Promise<string | null> {
  const existing = memoryResolvedMap.get(url)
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
    return memoryResolvedMap.get(url) ?? url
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

    const mem = memoryResolvedMap.get(url)
    if (mem) {
      setResolved(mem)
      return
    }

    // Tampilkan URL asli langsung jika belum ada di cache memori agar tidak berkedip kosong
    setResolved(url)

    let cancelled = false
    void getCachedImageUrl(url).then((cachedUrl) => {
      if (cancelled || !cachedUrl) return
      setResolved(cachedUrl)
    })

    return () => {
      cancelled = true
    }
  }, [url])

  return resolved
}

export async function clearImageCache(): Promise<void> {
  for (const val of memoryResolvedMap.values()) {
    if (val.startsWith("blob:")) {
      try {
        URL.revokeObjectURL(val)
      } catch {
        // Abaikan
      }
    }
  }
  memoryResolvedMap.clear()
  inflightMap.clear()
  if (isTauri()) {
    await invoke("clear_image_disk_cache").catch(() => undefined)
  }
  if (typeof window !== "undefined" && "caches" in window) {
    await window.caches.delete(IMAGE_CACHE_NAME).catch(() => false)
  }
}
