import type { Session, SetEntry } from '../db/schema'
import { formatLong, mondayOf, type DateKey } from './date'
import { formatDuration, formatNumber, plural } from './format'
import { groupByExercise, topSet, volume, workSetCount, type SetValues } from './sets'
import { isRunning } from './week'

/** Eine Einheit in Kurzform: „57 Min, 17 Sätze“ */
export function sessionSummary(session: Session, sets: SetEntry[]): string {
  const time = isRunning(session) ? 'läuft gerade' : session.durationSec !== null ? formatDuration(session.durationSec) : null
  return [time, plural(workSetCount(sets), 'Satz', 'Sätze')].filter(Boolean).join(', ')
}

/** Wievieltes Training es insgesamt und in seiner Woche war. */
export function trainingCount(session: Session, sessions: Session[]): { total: number; week: number } {
  const order = (a: Session, b: Session) => a.date.localeCompare(b.date) || (a.start ?? 0) - (b.start ?? 0) || a.id.localeCompare(b.id)
  const until = sessions.filter((s) => order(s, session) <= 0)
  const monday = mondayOf(session.date)
  return { total: until.length, week: until.filter((s) => s.date >= monday).length }
}

export interface Summary {
  volume: number
  sets: number
  reps: number
  /** null, wenn die Übung nur Aufwärmsätze hat */
  exercises: { id: string; name: string; best: SetValues | null }[]
}

/** Wie überall zählen nur die Arbeitssätze. */
export function summarize(sets: SetEntry[]): Summary {
  return {
    volume: volume(sets),
    sets: workSetCount(sets),
    reps: sets.reduce((sum, s) => sum + (s.type === 'work' ? s.reps : 0), 0),
    exercises: groupByExercise(sets).map((g) => ({ id: g.exerciseId, name: g.name, best: topSet(g.sets) })),
  }
}

export const formatSet = (s: SetValues) => `${formatNumber(s.weight)} kg × ${s.reps}`

export function summaryText(session: { planName: string; date: DateKey; durationSec: number | null }, s: Summary): string {
  const time = session.durationSec === null ? '' : ` · ${formatDuration(session.durationSec)}`
  return [
    `${session.planName}, ${formatLong(session.date)}${time}`,
    `${formatNumber(Math.round(s.volume))} kg Volumen, ${plural(s.sets, 'Satz', 'Sätze')}, ${formatNumber(s.reps)} Wdh.`,
    '',
    ...s.exercises.map((e) => `${e.name}: ${e.best ? formatSet(e.best) : 'nur aufgewärmt'}`),
  ].join('\n')
}
