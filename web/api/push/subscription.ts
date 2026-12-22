import { jsonResponse, readJsonBody } from '../_lib/http.js'
import { createAdminClient, requireUser } from '../_lib/supabase.js'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function validateEndpoint(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 2048) return false
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

export async function POST(request: Request): Promise<Response> {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const parsed = await readJsonBody(request)
  if ('response' in parsed) return parsed.response
  if (!isRecord(parsed.body) || !isRecord(parsed.body.keys)) {
    return jsonResponse({ error: 'A assinatura de notificações está incompleta.' }, 400)
  }
  const endpoint = parsed.body.endpoint
  const p256dh = parsed.body.keys.p256dh
  const authKey = parsed.body.keys.auth
  if (
    !validateEndpoint(endpoint)
    || typeof p256dh !== 'string'
    || p256dh.length > 256
    || typeof authKey !== 'string'
    || authKey.length > 256
  ) {
    return jsonResponse({ error: 'A assinatura de notificações é inválida.' }, 400)
  }

  const admin = createAdminClient()
  const { error } = await admin.from('push_subscriptions').upsert({
    user_id: auth.user.id,
    endpoint,
    p256dh,
    auth_key: authKey,
    last_seen_at: new Date().toISOString(),
  }, { onConflict: 'endpoint' })
  if (error) {
    console.error('push_subscription_upsert_failed', error.code)
    return jsonResponse({ error: 'Não foi possível salvar a assinatura neste momento.' }, 500)
  }
  return jsonResponse({ saved: true })
}

export async function DELETE(request: Request): Promise<Response> {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const parsed = await readJsonBody(request)
  if ('response' in parsed) return parsed.response
  if (!isRecord(parsed.body) || !validateEndpoint(parsed.body.endpoint)) {
    return jsonResponse({ error: 'O endereço da assinatura é inválido.' }, 400)
  }

  const admin = createAdminClient()
  const { error } = await admin
    .from('push_subscriptions')
    .delete()
    .eq('user_id', auth.user.id)
    .eq('endpoint', parsed.body.endpoint)
  if (error) {
    console.error('push_subscription_delete_failed', error.code)
    return jsonResponse({ error: 'Não foi possível remover a assinatura neste momento.' }, 500)
  }
  return jsonResponse({ removed: true })
}
