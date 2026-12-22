import { handleCallback } from '@vercel/queue'
import type { ScheduleQueueMessage } from '@vercel/schedules'
import {
  sendNotification,
  setVapidDetails,
  type PushSubscription as WebPushSubscription,
} from 'web-push'
import { createAdminClient } from '../_lib/supabase.js'
import type { Database } from '../../src/database.types.js'

type ReminderRow = Database['public']['Tables']['push_reminders']['Row']
type DeliveryMessage = ScheduleQueueMessage<{ reminderId: string }>

function pushStatusCode(error: unknown): number | undefined {
  if (typeof error === 'object' && error !== null && 'statusCode' in error) {
    return typeof error.statusCode === 'number' ? error.statusCode : undefined
  }
  return undefined
}

function notificationTime(startsAt: string, timeZone: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(new Date(startsAt)).replace(':00', 'h').replace(':', 'h')
}

function notificationBody(reminder: ReminderRow): { title: string; body: string } {
  const when = reminder.reminder_type === 'atEvent'
    ? 'Hoje'
    : reminder.reminder_type === 'oneDayBefore'
      ? 'Amanhã'
      : 'Em uma semana'
  const contract = reminder.has_contract ? ' Contrato anexado.' : ''
  return {
    title: `${when} às ${notificationTime(reminder.starts_at, reminder.time_zone)} · ${reminder.event_title}`,
    body: `${reminder.location || reminder.client_name} · ${reminder.plan_name}.${contract}`,
  }
}

async function setReminderStatus(
  reminderId: string,
  values: Database['public']['Tables']['push_reminders']['Update'],
): Promise<void> {
  const admin = createAdminClient()
  const { error } = await admin.from('push_reminders').update(values).eq('id', reminderId)
  if (error) throw new Error(`Falha ao atualizar o lembrete (${error.code ?? 'database_error'}).`)
}

async function deliver(message: DeliveryMessage): Promise<void> {
  const reminderId = message.payload?.reminderId
  if (!reminderId) throw new Error('A mensagem da fila não contém um identificador de lembrete.')

  const admin = createAdminClient()
  const { data: reminder, error: reminderError } = await admin
    .from('push_reminders')
    .select('*')
    .eq('id', reminderId)
    .maybeSingle()
  if (reminderError) throw new Error(`Falha ao carregar o lembrete (${reminderError.code ?? 'database_error'}).`)
  if (!reminder || reminder.status === 'sent' || reminder.status === 'cancelled') return

  const leaseExpired = reminder.sending_started_at
    && Date.parse(reminder.sending_started_at) < Date.now() - 5 * 60_000
  if (reminder.status === 'sending' && !leaseExpired) return
  if (leaseExpired) {
    await setReminderStatus(reminder.id, { status: 'pending', sending_started_at: null })
  }

  const { data: claimed, error: claimError } = await admin
    .from('push_reminders')
    .update({ status: 'sending', sending_started_at: new Date().toISOString() })
    .eq('id', reminder.id)
    .eq('status', 'pending')
    .select('*')
    .maybeSingle()
  if (claimError) throw new Error(`Falha ao reservar o lembrete (${claimError.code ?? 'database_error'}).`)
  if (!claimed) return

  try {
    const { data: subscriptions, error: subscriptionsError } = await admin
      .from('push_subscriptions')
      .select('*')
      .eq('user_id', claimed.user_id)
    if (subscriptionsError) {
      throw new Error(`Falha ao carregar assinaturas (${subscriptionsError.code ?? 'database_error'}).`)
    }
    if (subscriptions.length === 0) throw new Error('A conta não possui uma assinatura push ativa.')

    const publicKey = process.env.VAPID_PUBLIC_KEY
    const privateKey = process.env.VAPID_PRIVATE_KEY
    const subject = process.env.VAPID_SUBJECT
    if (!publicKey || !privateKey || !subject) {
      throw new Error('As chaves VAPID não estão configuradas no servidor.')
    }
    setVapidDetails(subject, publicKey, privateKey)
    const messageBody = notificationBody(claimed)
    const payload = JSON.stringify({
      ...messageBody,
      reminderId: claimed.id,
      url: '/',
    })

    let deliveredCount = 0
    let transientFailure = false
    for (const subscription of subscriptions) {
      const webPushSubscription: WebPushSubscription = {
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth_key },
      }
      try {
        await sendNotification(webPushSubscription, payload, { TTL: 86_400 })
        deliveredCount += 1
        const { error: touchError } = await admin
          .from('push_subscriptions')
          .update({ last_seen_at: new Date().toISOString() })
          .eq('id', subscription.id)
        if (touchError) console.error('push_subscription_touch_failed', touchError.code)
      } catch (error) {
        const statusCode = pushStatusCode(error)
        if (statusCode === 404 || statusCode === 410) {
          const { error: deleteError } = await admin
            .from('push_subscriptions')
            .delete()
            .eq('id', subscription.id)
          if (deleteError) console.error('expired_push_subscription_delete_failed', deleteError.code)
        } else {
          transientFailure = true
          console.error('push_delivery_failed', statusCode ?? 'unknown')
        }
      }
    }

    if (deliveredCount === 0) {
      throw new Error(transientFailure
        ? 'Não foi possível entregar o lembrete a nenhum dispositivo.'
        : 'Nenhum dispositivo possui uma assinatura push válida.')
    }
    await setReminderStatus(claimed.id, {
      status: 'sent',
      sending_started_at: null,
      sent_at: new Date().toISOString(),
    })
    if (transientFailure) console.error('push_delivery_partially_failed', claimed.id)
  } catch (error) {
    await setReminderStatus(claimed.id, { status: 'pending', sending_started_at: null })
    throw error
  }
}

export const POST = handleCallback<DeliveryMessage>(async (message) => {
  await deliver(message)
})
