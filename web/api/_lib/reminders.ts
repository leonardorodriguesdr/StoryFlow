import type { PushReminderEvent } from '../../src/push.js'
import type { Reminder } from '../../src/model.js'
import { jsonResponse } from './http.js'

const reminderTypes: Reminder[] = ['atEvent', 'oneDayBefore', 'oneWeekBefore']
const maxEventsPerSync = 500

export interface ReminderSyncBody {
  events: PushReminderEvent[]
  timeZone: string
}

export function validateReminderSyncBody(value: unknown):
  | { body: ReminderSyncBody }
  | { response: Response } {
  if (typeof value !== 'object' || value === null || !('events' in value) || !('timeZone' in value)) {
    return { response: jsonResponse({ error: 'Os dados dos lembretes estão incompletos.' }, 400) }
  }

  const candidate = value as { events: unknown; timeZone: unknown }
  if (!Array.isArray(candidate.events) || candidate.events.length > maxEventsPerSync) {
    return { response: jsonResponse({ error: `Envie até ${maxEventsPerSync} eventos por sincronização.` }, 400) }
  }
  if (typeof candidate.timeZone !== 'string' || candidate.timeZone.length > 100) {
    return { response: jsonResponse({ error: 'O fuso horário informado é inválido.' }, 400) }
  }
  try {
    new Intl.DateTimeFormat('pt-BR', { timeZone: candidate.timeZone }).format()
  } catch {
    return { response: jsonResponse({ error: 'O fuso horário informado é inválido.' }, 400) }
  }

  const events: PushReminderEvent[] = []
  const seenIds = new Set<string>()
  for (const value of candidate.events) {
    if (typeof value !== 'object' || value === null) {
      return { response: jsonResponse({ error: 'Um dos eventos enviados é inválido.' }, 400) }
    }
    const event = value as Record<string, unknown>
    const stringFields = [
      ['id', 100],
      ['title', 240],
      ['clientName', 240],
      ['startsAt', 40],
      ['location', 300],
      ['planName', 120],
    ] as const
    for (const [field, maxLength] of stringFields) {
      if (typeof event[field] !== 'string' || event[field].length > maxLength) {
        return { response: jsonResponse({ error: 'Um dos campos do evento é inválido.' }, 400) }
      }
    }
    if (
      !event.id
      || !event.title
      || !event.clientName
      || !Number.isFinite(Date.parse(event.startsAt as string))
      || typeof event.hasContract !== 'boolean'
      || !Array.isArray(event.reminders)
      || event.reminders.length > reminderTypes.length
      || event.reminders.some((reminder) => !reminderTypes.includes(reminder as Reminder))
    ) {
      return { response: jsonResponse({ error: 'Um dos eventos enviados é inválido.' }, 400) }
    }
    if (seenIds.has(event.id as string)) {
      return { response: jsonResponse({ error: 'A lista contém eventos repetidos.' }, 400) }
    }
    seenIds.add(event.id as string)
    events.push({
      id: event.id as string,
      title: event.title as string,
      clientName: event.clientName as string,
      startsAt: event.startsAt as string,
      location: event.location as string,
      planName: event.planName as string,
      hasContract: event.hasContract,
      reminders: [...new Set(event.reminders as Reminder[])],
    })
  }

  return { body: { events, timeZone: candidate.timeZone } }
}

export function reminderOffset(reminder: Reminder): number {
  if (reminder === 'oneDayBefore') return 86_400_000
  if (reminder === 'oneWeekBefore') return 604_800_000
  return 0
}
