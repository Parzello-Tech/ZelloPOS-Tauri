/**
 * Helper upload gambar ke Supabase Storage (`product-images` & `store-assets`).
 * Fallback aman ke Data URL apabila sedang offline atau gagal upload.
 */

import { generateUuid } from "@/lib/local-db"
import { getSupabaseClient } from "@/lib/supabase-client"

export type StorageBucketName = "product-images" | "store-assets"

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result)
      else reject(new Error("Gagal membaca file gambar"))
    }
    reader.onerror = () => reject(new Error("Gagal membaca file gambar"))
    reader.readAsDataURL(file)
  })
}

/**
 * Kompres gambar (File atau Blob) menjadi Data URL JPEG terkompresi
 * agar hemat penyimpanan SQLite lokal dan bucket Supabase Storage.
 */
export async function compressImageToDataUrl(
  file: Blob,
  options?: { maxDim?: number; quality?: number }
): Promise<string> {
  const maxDim = options?.maxDim ?? 1024
  const quality = options?.quality ?? 0.62
  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error("Gagal memuat gambar untuk kompresi"))
      el.src = objectUrl
    })

    let w = img.naturalWidth || img.width || maxDim
    let h = img.naturalHeight || img.height || maxDim
    if (w > maxDim || h > maxDim) {
      const ratio = Math.min(maxDim / w, maxDim / h)
      w = Math.max(1, Math.round(w * ratio))
      h = Math.max(1, Math.round(h * ratio))
    }

    const canvas = document.createElement("canvas")
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext("2d")
    if (!ctx) {
      throw new Error("Canvas tidak tersedia untuk kompresi gambar")
    }
    // Isi latar putih agar PNG transparan tidak berubah menjadi hitam di JPEG
    ctx.fillStyle = "#FFFFFF"
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(img, 0, 0, w, h)
    return canvas.toDataURL("image/jpeg", quality)
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export async function uploadImageAsset(params: {
  bucket: StorageBucketName
  file: File
  folder?: string
  fileName?: string
  upsert?: boolean
}): Promise<{ url: string; uploadedToCloud: boolean; error?: string }> {
  const { bucket, file, folder, fileName, upsert = false } = params
  const supabase = getSupabaseClient()
  const online = typeof navigator === "undefined" || navigator.onLine

  if (supabase && online) {
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg"
      const safeExt = ["png", "jpg", "jpeg", "webp", "svg", "gif"].includes(ext)
        ? ext
        : "jpg"
      const finalName = fileName || `${generateUuid()}.${safeExt}`
      const objectPath = `${folder ? `${folder}/` : ""}${finalName}`

      const { error } = await supabase.storage
        .from(bucket)
        .upload(objectPath, file, {
          cacheControl: "31536000",
          upsert,
          contentType: file.type || undefined,
        })

      if (!error) {
        const { data } = supabase.storage.from(bucket).getPublicUrl(objectPath)
        if (data?.publicUrl) {
          return { url: data.publicUrl, uploadedToCloud: true }
        }
      } else {
        const dataUrl = await fileToDataUrl(file)
        return { url: dataUrl, uploadedToCloud: false, error: error.message }
      }
    } catch (err) {
      const dataUrl = await fileToDataUrl(file)
      return {
        url: dataUrl,
        uploadedToCloud: false,
        error: err instanceof Error ? err.message : String(err),
      }
    }
  }

  const dataUrl = await fileToDataUrl(file)
  return { url: dataUrl, uploadedToCloud: false }
}

/**
 * Hapus file di Supabase Storage berdasarkan Public URL-nya
 * (mis. saat user menghapus atau mengganti foto bukti transfer).
 */
export async function deleteImageAssetByUrl(
  publicUrl: string | null | undefined,
  bucket: StorageBucketName = "store-assets"
): Promise<{ deleted: boolean; error?: string }> {
  if (!publicUrl || !publicUrl.startsWith("http")) {
    return { deleted: false }
  }
  const marker = `/storage/v1/object/public/${bucket}/`
  const idx = publicUrl.indexOf(marker)
  if (idx === -1) {
    return { deleted: false }
  }
  const rawPath = publicUrl.slice(idx + marker.length).split("?")[0]
  const objectPath = decodeURIComponent(rawPath)
  if (!objectPath) {
    return { deleted: false }
  }

  const supabase = getSupabaseClient()
  const online = typeof navigator === "undefined" || navigator.onLine
  if (!supabase || !online) {
    return { deleted: false }
  }

  try {
    const { error } = await supabase.storage.from(bucket).remove([objectPath])
    if (error) {
      return { deleted: false, error: error.message }
    }
    return { deleted: true }
  } catch (err) {
    return {
      deleted: false,
      error: err instanceof Error ? err.message : String(err),
    }
  }
}
