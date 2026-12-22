import type { EventRecord, Plan, Reminder } from './model.js'

export interface PushReminderEvent {
  id: string
  title: string
  clientName: string
  startsAt: string
  location: string
  planName: string
  hasContract: boolean
  reminders: Reminder[]
}

export function toPushReminderEvents(
  events: EventRecord[],
  plans: Plan[],
): PushReminderEvent[] {
  return events.map((event) => ({
    id: event.id,
    title: event.title,
    clientName: event.clientName,
    startsAt: event.startsAt,
    location: event.location,
    planName: plans.find((plan) => plan.id === event.planId)?.name ?? 'Permuta de parceiro',
    hasContract: Boolean(event.contract),
    reminders: event.reminders,
  }))
}

async function requestApi(
  path: string,
  accessToken: string,
  method: 'POST' | 'DELETE',
  body: unknown,
): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(path, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    })
  } catch {
    throw new Error('Não foi possível conectar ao servidor de notificações.')
  }

  let responseBody: unknown
  try {
    responseBody = await response.json()
  } catch {
    responseBody = null
  }

  if (!response.ok) {
    const message = typeof responseBody === 'object'
      && responseBody !== null
      && 'error' in responseBody
      && typeof responseBody.error === 'string'
      ? responseBody.error
      : `Falha na comunicação com o servidor (HTTP ${response.status}).`
    throw new Error(message)
  }

  return responseBody
}

export async function getVapidPublicKey(): Promise<string> {
  let response: Response
  try {
    response = await fetch('/api/push/config', { cache: 'no-store' })
  } catch {
    throw new Error('Não foi possível carregar a configuração de notificações.')
  }
  let body: unknown
  try {
    body = await response.json()
  } catch {
    body = null
  }
  if (!response.ok) {
    const message = typeof body === 'object'
      && body !== null
      && 'error' in body
      && typeof body.error === 'string'
      ? body.error
      : 'A configuração de notificações push não está disponível.'
    throw new Error(message)
  }
  if (typeof body !== 'object' || body === null || !('publicKey' in body) || typeof body.publicKey !== 'string') {
    throw new Error('O servidor retornou uma chave pública de notificações inválida.')
  }
  return body.publicKey
}

export function applicationServerKey(publicKey: string): ArrayBuffer {
  const normalized = publicKey.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=')
  const binary = window.atob(padded)
  const buffer = new ArrayBuffer(binary.length)
  const key = new Uint8Array(buffer)
  for (let index = 0; index < binary.length; index += 1) {
    key[index] = binary.charCodeAt(index)
  }
  return buffer
}

export async function savePushSubscription(
  accessToken: string,
  subscription: PushSubscriptionJSON,
): Promise<void> {
  if (!subscription.endpoint || !subscription.keys?.p256dh || !subscription.keys.auth) {
    throw new Error('O navegador retornou uma assinatura push incompleta.')
  }
  await requestApi('/api/push/subscription', accessToken, 'POST', {
    endpoint: subscription.endpoint,
    keys: subscription.keys,
  })
}

export async function removePushSubscription(
  accessToken: string,
  endpoint: string,
): Promise<void> {
  await requestApi('/api/push/subscription', accessToken, 'DELETE', { endpoint })
}

export async function syncPushReminders(
  accessToken: string,
  events: PushReminderEvent[],
): Promise<void> {
  await requestApi('/api/push/reminders', accessToken, 'POST', {
    events,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  })
}
