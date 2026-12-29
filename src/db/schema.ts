import Dexie, { type Table } from 'dexie'
import type { DateKey } from '../logic/date'

export type SetType = 'warmup' | 'work'

export const MUSCLE_GROUPS = [
  'Brust', 'Rücken', 'Schultern', 'Bizeps', 'Trizeps', 'Quadrizeps', 'Beinbeuger', 'Adduktor', 'Gesäß', 'Waden', 'Bauch',
] as const

export interface Exercise {
  id: string
  name: string
  muscleGroup: string
}

export interface PlanDay {
  id: string
  name: string
  /** 1 = Montag … 7 = Sonntag. Ein Training kann an mehreren Tagen liegen, ein Tag hat höchstens ein Training. */
  weekdays: number[]
  order: number
  /** Favoriten stehen in jeder Liste oben. Fehlt bei älteren Einträgen. */
  favorite?: boolean
}

export interface PlanExercise {
  id: string
  planDayId: string
  exerciseId: string
  warmupSets: number
  /** Arbeitssätze */
  sets: number
  restSec: number
  order: number
}

export interface Session {
  id: string
  date: DateKey
  planDayId: string
  /** Kopie beim Anlegen, damit Planänderungen alte Einheiten nicht verändern */
  planName: string
  start: number | null
  end: number | null
  /** Beim Beenden aus Start und Ende berechnet, danach von Hand korrigierbar */
  durationSec: number | null
  note: string
  /** Körpergewicht in kg. Fehlt bei älteren Einträgen. */
  bodyweight?: number | null
}

export interface SetEntry {
  id: string
  sessionId: string
  exerciseId: string
  /** Kopien beim Eintragen, aus demselben Grund wie planName */
  exerciseName: string
  muscleGroup: string
  /** Platz innerhalb der Übung, ab 1 */
  setNumber: number
  type: SetType
  weight: number
  reps: number
  /** Fehlt bei älteren Einträgen. */
  note?: string
  createdAt: number
}

/**
 * Ergänzt Übungen im Plan, die noch keine Aufwärmsätze festlegen: so viele wie beim letzten Mal.
 * Der frühere Wdh.-Bereich bleibt in alten Einträgen stehen, wird aber nicht mehr benutzt.
 */
export async function fillWarmupSets(
  planExercises: Table<PlanExercise, string>, sessions: Table<Session, string>, setEntries: Table<SetEntry, string>,
): Promise<void> {
  for (const item of await planExercises.filter((p) => p.warmupSets === undefined).toArray()) {
    const sets = await setEntries.where('exerciseId').equals(item.exerciseId).toArray()
    const samePlan = (s: Session) => Number(s.planDayId === item.planDayId)
    const [last] = (await sessions.bulkGet([...new Set(sets.map((s) => s.sessionId))]))
      .filter((s) => s !== undefined)
      .sort((a, b) => samePlan(b) - samePlan(a) || b.date.localeCompare(a.date))
    const warmupSets = sets.filter((s) => s.sessionId === last?.id && s.type === 'warmup').length
    await planExercises.update(item.id, { warmupSets })
  }
}

export class GymDB extends Dexie {
  exercises!: Table<Exercise, string>
  planDays!: Table<PlanDay, string>
  planExercises!: Table<PlanExercise, string>
  sessions!: Table<Session, string>
  setEntries!: Table<SetEntry, string>

  constructor(name: string) {
    super(name)
    // Schema nie nachträglich ändern: neue Version mit .upgrade() darunter ergänzen.
    this.version(1).stores({
      exercises: 'id, name',
      planDays: 'id, order',
      planExercises: 'id, planDayId, exerciseId',
      sessions: 'id, date, planDayId',
      setEntries: 'id, sessionId, exerciseId',
    })
    // Es gibt keine Minusgewichte. Kurz ließen sie sich importieren: Vorzeichen entfernen, Betrag behalten.
    this.version(2).upgrade((tx) =>
      tx.table<SetEntry>('setEntries').filter((s) => s.weight < 0).modify((s) => { s.weight = Math.abs(s.weight) }),
    )
    this.version(3).upgrade((tx) => fillWarmupSets(tx.table('planExercises'), tx.table('sessions'), tx.table('setEntries')))
  }
}

/** Nur in der Entwicklung: /?demo öffnet eine getrennte Datenbank mit Beispieldaten. */
export const isDemo =
  import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('demo')

export const db = new GymDB(isDemo ? 'gym-tracker-demo' : 'gym-tracker')
