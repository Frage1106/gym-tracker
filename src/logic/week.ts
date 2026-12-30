import type { PlanDay, Session } from '../db/schema'
import { addDays, mondayOf, weekdayOf, type DateKey } from './date'

export const isRunning = (s: Session) => s.start !== null && s.end === null

/** Heute wurden schon Sätze eingetragen, aber der Timer lief noch nicht. */
export const isTimerPending = (s: Session, today: DateKey) =>
  s.date === today && s.start === null && s.durationSec === null

/** Training, das laut Wochenplan auf dem Tag liegt. */
export function plannedFor(date: DateKey, planDays: PlanDay[]): PlanDay | null {
  return planDays.find((p) => p.weekdays.includes(weekdayOf(date))) ?? null
}

/** Das nächste Training nach dem Tag, spätestens eine Woche später. */
export function nextPlanned(date: DateKey, planDays: PlanDay[]): { date: DateKey; plan: PlanDay } | null {
  for (let i = 1; i <= 7; i++) {
    const plan = plannedFor(addDays(date, i), planDays)
    if (plan) return { date: addDays(date, i), plan }
  }
  return null
}

export type DayStatus = 'done' | 'running' | 'started' | 'planned' | 'missed' | 'rest'

/**
 * Status eines Tages. Der Wochenplan zählt nur ab der laufenden Woche:
 * frühere Wochen zeigen, was wirklich war, auch wenn der Plan sich seitdem geändert hat.
 */
export function dayStatus(date: DateKey, today: DateKey, sessions: Session[], planDays: PlanDay[]): DayStatus {
  const own = sessions.filter((s) => s.date === date)
  if (own.some(isRunning)) return 'running'
  if (own.some((s) => !isTimerPending(s, today))) return 'done'
  if (own.length > 0) return 'started'
  if (date < mondayOf(today) || !plannedFor(date, planDays)) return 'rest'
  return date < today ? 'missed' : 'planned'
}
