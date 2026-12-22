import { createHash, randomUUID } from 'node:crypto'
import { Schedules, SchedulesApiError } from '@vercel/schedules'
import type { Reminder } from '../../src/model.js'
import { jsonResponse, readJsonBody } from '../_lib/http.js'
import { reminderOffset, validateReminderSyncBody } from '../_lib/reminders.js'
import { createAdminClient, requireUser } from '../_lib/supabase.js'

const reminderTopic = 'storyflow-push-reminders'

interface DesiredReminder {
  key: string
  eventId: string
  reminderType: Reminder
  eventTitle: string
  clientName: string
  location: string
  planName: string
  startsAt: string
  timeZone: string
  hasContract: boolean
  scheduledAt: string
  scheduleName: string
}

function scheduleNameFor(userId: string, eventId: string, reminder: Reminder): string {
  const hash = createHash('sha256').update(`${userId}:${eventId}:${reminder}`).digest('hex').slice(0, 32)
  return `reminder-${hash}`
}

async function deleteSchedule(name: string, namespace: string): Promise<void> {
  try {
    await Schedules.delete({ name, namespace })
  } catch (error) {
    if (error instanceof SchedulesApiError && error.code === 'not_found') return
    console.error(
      'push_schedule_delete_failed',
      error instanceof SchedulesApiError ? error.code : 'unknown',
    )
    throw new Error('Não foi possível atualizar os horários dos lembretes.')
  }
}

async function createSchedule(rowId: string, name: string, namespace: string, scheduledAt: string): Promise<void> {
  try {
    await Schedules.create({
      name,
      namespace,
      target: { topic: reminderTopic },
      expression: { type: 'single', at: new Date(scheduledAt).toISOString().slice(0, 16) },
      timezone: 'UTC',
      payload: { reminderId: rowId },
    })
  } catch (error) {
    if (error instanceof SchedulesApiError && error.code === 'schedule_already_exists') return
    console.error(
      'push_schedule_create_failed',
      error instanceof SchedulesApiError ? error.code : 'unknown',
    )
    throw new Error('Não foi possível programar os lembretes. Verifique a configuração de Schedules na Vercel.')
  }
}

export async function POST(request: Request): Promise<Response> {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const parsed = await readJsonBody(request)
  if ('response' in parsed) return parsed.response
  const validated = validateReminderSyncBody(parsed.body)
  if ('response' in validated) return validated.response

  const admin = createAdminClient()
  const { data: existingRows, error: readError } = await admin
    .from('push_reminders')
    .select('*')
    .eq('user_id', auth.user.id)
    .range(0, 4999)
  if (readError) {
    console.error('push_reminders_read_failed', readError.code)
    return jsonResponse({ error: 'Não foi possível carregar os lembretes salvos.' }, 500)
  }

  const now = Date.now()
  const desired = new Map<string, DesiredReminder>()
  for (const event of validated.body.events) {
    const startsAt = Date.parse(event.startsAt)
    for (const reminder of event.reminders) {
      const scheduledAt = new Date(startsAt - reminderOffset(reminder)).toISOString()
      if (Date.parse(scheduledAt) <= now) continue
      const key = `${event.id}:${reminder}`
      desired.set(key, {
        key,
        eventId: event.id,
        reminderType: reminder,
        eventTitle: event.title,
        clientName: event.clientName,
        location: event.location,
        planName: event.planName,
        startsAt: new Date(startsAt).toISOString(),
        timeZone: validated.body.timeZone,
        hasContract: event.hasContract,
        scheduledAt,
        scheduleName: scheduleNameFor(auth.user.id, event.id, reminder),
      })
    }
  }

  const existingByKey = new Map(
    existingRows.map((row) => [`${row.event_id}:${row.reminder_type}`, row]),
  )
  for (const row of existingRows) {
    if (desired.has(`${row.event_id}:${row.reminder_type}`) || row.status === 'sent' || row.status === 'cancelled') continue
    if (row.schedule_created) await deleteSchedule(row.schedule_name, auth.user.id)
    const { error } = await admin
      .from('push_reminders')
      .update({
        status: 'cancelled',
        schedule_created: false,
        sending_started_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', row.id)
      .eq('user_id', auth.user.id)
    if (error) {
      console.error('push_reminder_cancel_failed', error.code)
      return jsonResponse({ error: 'Não foi possível cancelar um lembrete removido.' }, 500)
    }
  }

  for (const item of desired.values()) {
    const previous = existingByKey.get(item.key)
    if (previous?.status === 'sent') continue

    const eventFields = {
      event_title: item.eventTitle,
      client_name: item.clientName,
      location: item.location,
      plan_name: item.planName,
      starts_at: item.startsAt,
      time_zone: item.timeZone,
      has_contract: item.hasContract,
      scheduled_at: item.scheduledAt,
      schedule_name: item.scheduleName,
      updated_at: new Date().toISOString(),
    }
    const sameScheduleTime = previous && Date.parse(previous.scheduled_at) === Date.parse(item.scheduledAt)
    if (previous?.schedule_created && sameScheduleTime) {
      const { error } = await admin
        .from('push_reminders')
        .update(eventFields)
        .eq('id', previous.id)
        .eq('user_id', auth.user.id)
      if (error) {
        console.error('push_reminder_update_failed', error.code)
        return jsonResponse({ error: 'Não foi possível atualizar os dados de um lembrete.' }, 500)
      }
      continue
    }

    if (previous?.schedule_created) {
      await deleteSchedule(previous.schedule_name, auth.user.id)
    }

    const rowId = previous?.id ?? randomUUID()
    const rowFields = {
      ...eventFields,
      status: 'pending' as const,
      schedule_created: false,
      sending_started_at: null,
    }
    const writeResult = previous
      ? await admin.from('push_reminders').update(rowFields).eq('id', rowId).eq('user_id', auth.user.id)
      : await admin.from('push_reminders').insert({
        id: rowId,
        user_id: auth.user.id,
        event_id: item.eventId,
        reminder_type: item.reminderType,
        ...rowFields,
      })
    if (writeResult.error) {
      console.error('push_reminder_save_failed', writeResult.error.code)
      return jsonResponse({ error: 'Não foi possível salvar um lembrete no servidor.' }, 500)
    }

    await createSchedule(rowId, item.scheduleName, auth.user.id, item.scheduledAt)
    const { error: markScheduledError } = await admin
      .from('push_reminders')
      .update({ schedule_created: true, updated_at: new Date().toISOString() })
      .eq('id', rowId)
      .eq('user_id', auth.user.id)
    if (markScheduledError) {
      console.error('push_reminder_schedule_state_failed', markScheduledError.code)
      return jsonResponse({ error: 'O lembrete foi programado, mas não foi possível confirmar seu estado.' }, 500)
    }
  }

  return jsonResponse({ synchronized: desired.size })
}
