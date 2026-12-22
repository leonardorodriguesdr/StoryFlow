import { createClient, type User } from '@supabase/supabase-js'
import type { Database } from '../../src/database.types.js'
import { jsonResponse } from './http.js'

export type UserAuthResult = { user: User } | { response: Response }

function publicConfiguration(): { url: string; key: string } {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_PUBLISHABLE_KEY
    ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ?? process.env.SUPABASE_ANON_KEY
  if (!url || !key) throw new Error('Supabase public credentials are not configured.')
  return { url, key }
}

export async function requireUser(request: Request): Promise<UserAuthResult> {
  const authorization = request.headers.get('authorization')
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
  if (!token) {
    return { response: jsonResponse({ error: 'Entre na sua conta para continuar.' }, 401) }
  }

  const { url, key } = publicConfiguration()
  const authClient = createClient<Database>(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data, error } = await authClient.auth.getUser(token)
  if (error || !data.user) {
    return { response: jsonResponse({ error: 'Sua sessão expirou. Entre novamente.' }, 401) }
  }
  return { user: data.user }
}

export function createAdminClient() {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Supabase server credentials are not configured.')
  return createClient<Database>(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}
