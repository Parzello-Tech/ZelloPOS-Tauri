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

export async function uploadImageAsset(params: {
  bucket: StorageBucketName
  file: File
  folder?: string
}): Promise<{ url: string; uploadedToCloud: boolean; error?: string }> {
  const { bucket, file, folder } = params
  const supabase = getSupabaseClient()
  const online = typeof navigator === "undefined" || navigator.onLine

  if (supabase && online) {
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg"
      const safeExt = ["png", "jpg", "jpeg", "webp", "svg", "gif"].includes(ext)
        ? ext
        : "jpg"
      const objectPath = `${folder ? `${folder}/` : ""}${generateUuid()}.${safeExt}`

      const { error } = await supabase.storage
        .from(bucket)
        .upload(objectPath, file, {
          cacheControl: "31536000",
          upsert: false,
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
