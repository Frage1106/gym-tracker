import { isDateKey } from '../logic/date'
import { isRunning } from '../logic/week'
import { UserError } from './actions'
import { db, fillWarmupSets, type Exercise, type PlanDay, type PlanExercise, type Session, type SetEntry } from './schema'

export interface Backup {
  app: 'gym-tracker'
  version: 1
  exportedAt: string
  data: {
    exercises: Exercise[]
    planDays: PlanDay[]
    planExercises: PlanExercise[]
    sessions: Session[]
    setEntries: SetEntry[]
  }
}

export async function createBackup(now = new Date()): Promise<Backup> {
  return db.transaction('r', db.tables, async () => ({
    app: 'gym-tracker' as const,
    version: 1 as const,
    exportedAt: now.toISOString(),
    data: {
      exercises: await db.exercises.toArray(),
      planDays: await db.planDays.toArray(),
      planExercises: await db.planExercises.toArray(),
      sessions: await db.sessions.toArray(),
      setEntries: await db.setEntries.toArray(),
    },
  }))
}

type Check = (v: unknown) => boolean
const text: Check = (v) => typeof v === 'string'
const id: Check = (v) => typeof v === 'string' && v.length > 0
const num: Check = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0
/** Ältere Backups können Minusgewichte enthalten, das Vorzeichen fällt beim Einlesen weg. */
const weight: Check = (v) => typeof v === 'number' && Number.isFinite(v)
const numOrNull: Check = (v) => v === null || num(v)

const SHAPE: { [K in keyof Backup['data']]: Record<keyof Backup['data'][K][number], Check> } = {
  exercises: { id, name: text, muscleGroup: text },
  planDays: {
    id, name: text, order: num,
    favorite: (v) => v === undefined || typeof v === 'boolean',
    weekdays: (v) => Array.isArray(v) && v.every((w) => Number.isInteger(w) && w >= 1 && w <= 7),
  },
  planExercises: {
    id, planDayId: id, exerciseId: id, sets: num, restSec: num, order: num,
    warmupSets: (v) => v === undefined || num(v), // fehlt in älteren Backups
  },
  sessions: {
    id, date: isDateKey, planDayId: id, planName: text, start: numOrNull, end: numOrNull, durationSec: numOrNull, note: text,
    bodyweight: (v) => v === undefined || numOrNull(v),
  },
  setEntries: {
    id, sessionId: id, exerciseId: id, exerciseName: text, muscleGroup: text, setNumber: num,
    type: (v) => v === 'warmup' || v === 'work', weight, reps: num, createdAt: num,
    note: (v) => v === undefined || text(v),
  },
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Prüft die Datei vollständig, bevor irgendetwas geschrieben wird. */
export function parseBackup(json: string): Backup {
  let raw: unknown
  try {
    raw = JSON.parse(json)
  } catch {
    throw new UserError('Die Datei ist kein gültiges Backup.')
  }
  if (!isObject(raw) || raw.app !== 'gym-tracker' || !isObject(raw.data)) {
    throw new UserError('Die Datei ist kein Backup von Gym Tracker.')
  }
  if (raw.version !== 1) throw new UserError('Das Backup stammt aus einer neueren Version der App.')
  for (const [table, shape] of Object.entries(SHAPE)) {
    const rows = raw.data[table]
    const ok = Array.isArray(rows) && rows.every((r) => isObject(r) && Object.entries(shape).every(([k, check]) => check(r[k])))
    if (!ok) throw new UserError('Das Backup ist beschädigt. Es wurde nichts übernommen.')
  }
  const backup = raw as unknown as Backup
  const sessionIds = new Set(backup.data.sessions.map((s) => s.id))
  if (backup.data.setEntries.some((s) => !sessionIds.has(s.sessionId))) {
    throw new UserError('Das Backup ist unvollständig. Es wurde nichts übernommen.')
  }
  return backup
}

/** Ergänzt die vorhandenen Daten. Gleiche Einträge werden durch das Backup ersetzt, gelöscht wird nichts. */
export async function importBackup({ data }: Backup): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    // Ein im Backup laufender Timer darf nicht wieder anlaufen.
    const sessions: Session[] = []
    for (const s of data.sessions) {
      if (!isRunning(s)) sessions.push(s)
      else if (!(await db.sessions.get(s.id))) sessions.push({ ...s, start: null })
    }
    // Jeder Wochentag behält höchstens ein Training, das aus dem Backup geht vor.
    const imported = new Set(data.planDays.map((p) => p.id))
    const taken = new Set(data.planDays.flatMap((p) => p.weekdays))
    for (const p of await db.planDays.toArray()) {
      if (!imported.has(p.id)) await db.planDays.update(p.id, { weekdays: p.weekdays.filter((w) => !taken.has(w)) })
    }
    await db.exercises.bulkPut(data.exercises)
    await db.planDays.bulkPut(data.planDays)
    await db.planExercises.bulkPut(data.planExercises)
    await db.sessions.bulkPut(sessions)
    await db.setEntries.bulkPut(data.setEntries.map((s) => ({ ...s, weight: Math.abs(s.weight) })))
    await fillWarmupSets(db.planExercises, db.sessions, db.setEntries)
  })
}
