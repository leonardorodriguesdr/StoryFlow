import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

let client: Promise<SupabaseClient<Database>> | undefined

export function isSupabaseConfigured(): boolean {
  return Boolean(
    import.meta.env.NEXT_PUBLIC_SUPABASE_URL
      && import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  )
}

export function getSupabaseClient(): Promise<SupabaseClient<Database>> {
  if (client) return client

  const url = import.meta.env.NEXT_PUBLIC_SUPABASE_URL
  const publishableKey = import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !publishableKey) {
    throw new Error('Configure a URL e a chave pública do Supabase para usar notificações push.')
  }

  client = import('@supabase/supabase-js').then(({ createClient }) =>
    createClient<Database>(url, publishableKey),
  )
  return client
}
