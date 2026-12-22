import { jsonResponse } from '../_lib/http.js'

export function GET(): Response {
  const publicKey = process.env.VAPID_PUBLIC_KEY
  if (!publicKey) {
    return jsonResponse({ error: 'As notificações push ainda não foram configuradas no servidor.' }, 503)
  }
  return jsonResponse({ publicKey })
}
