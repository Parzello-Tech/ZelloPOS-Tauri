import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { isTauriRuntime } from "@/lib/local-db"

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
const supabasePublishableKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
)?.trim()

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabasePublishableKey)
}

let cachedClient: SupabaseClient | null = null

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null
  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl!, supabasePublishableKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: !isTauriRuntime(),
        storage:
          typeof window !== "undefined" ? window.localStorage : undefined,
      },
    })
  }
  return cachedClient
}
