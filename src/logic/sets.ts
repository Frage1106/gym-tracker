import type { PlanExercise, SetEntry, SetType } from '../db/schema'

export type SetValues = Pick<SetEntry, 'type' | 'weight' | 'reps'>

export interface SetRow {
  type: SetType
  /** Nummer innerhalb der Satzart, ab 1 */
  number: number
  logged: SetEntry | null
  previous: SetValues | null
}

const ofType = <T extends SetValues>(sets: T[], type: SetType) => sets.filter((s) => s.type === type)

/** Aufwärm- und Arbeitssätze laut Plan */
export type PlannedSets = Pick<PlanExercise, 'warmupSets' | 'sets'>

/**
 * Alle Zeilen einer Übung: eingetragene Sätze plus die noch offenen, jeweils mit dem Wert vom letzten Mal.
 * Offene Aufwärmsätze entfallen, sobald der erste Arbeitssatz steht.
 */
export function buildRows(logged: SetEntry[], previous: SetValues[], planned: PlannedSets): SetRow[] {
  const rows = (type: SetType, openCount: number): SetRow[] => {
    const done = ofType(logged, type)
    const prev = ofType(previous, type)
    return Array.from({ length: Math.max(done.length, openCount) }, (_, i) => ({
      type,
      number: i + 1,
      logged: done[i] ?? null,
      previous: prev[i] ?? null,
    }))
  }
  const workStarted = logged.some((s) => s.type === 'work')
  return [
    ...rows('warmup', workStarted ? 0 : planned.warmupSets),
    ...rows('work', planned.sets),
  ]
}

/** Welche Satzart als Nächstes dran ist: erst die Aufwärmsätze aus dem Plan, dann Arbeitssätze. */
export function nextType(logged: SetEntry[], planned: PlannedSets): SetType {
  if (logged.some((s) => s.type === 'work')) return 'work'
  return ofType(logged, 'warmup').length < planned.warmupSets ? 'warmup' : 'work'
}

export interface Suggestion {
  number: number
  weight: number | null
  reps: number | null
  previous: SetValues | null
}

/** Vorausgefüllte Werte: derselbe Satz vom letzten Mal, sonst der letzte bekannte Satz dieser Art. */
export function suggest(type: SetType, logged: SetEntry[], previous: SetValues[]): Suggestion {
  const done = ofType(logged, type)
  const prev = ofType(previous, type)
  const same = prev[done.length] ?? null
  const base = same ?? done.at(-1) ?? prev.at(-1) ?? null
  return { number: done.length + 1, weight: base?.weight ?? null, reps: base?.reps ?? null, previous: same }
}

export function workSetCount(sets: SetValues[]): number {
  return ofType(sets, 'work').length
}

/** Bewegtes Gewicht in kg, nur Arbeitssätze. */
export function volume(sets: SetValues[]): number {
  return ofType(sets, 'work').reduce((sum, s) => sum + s.weight * s.reps, 0)
}

/** Schwerster Arbeitssatz, bei gleichem Gewicht der mit mehr Wiederholungen. */
export function topSet<T extends SetValues>(sets: T[]): T | null {
  return ofType(sets, 'work').reduce<T | null>(
    (best, s) => (!best || s.weight > best.weight || (s.weight === best.weight && s.reps > best.reps) ? s : best),
    null,
  )
}

/** Arbeitssätze je Muskelgruppe, meiste zuerst. */
export function setsPerMuscle(sets: Pick<SetEntry, 'type' | 'muscleGroup'>[]): { muscle: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const s of sets) if (s.type === 'work') counts.set(s.muscleGroup, (counts.get(s.muscleGroup) ?? 0) + 1)
  return [...counts]
    .map(([muscle, count]) => ({ muscle, count }))
    .sort((a, b) => b.count - a.count || a.muscle.localeCompare(b.muscle, 'de'))
}

/** Sätze einer Einheit nach Übung gruppiert, in der Reihenfolge des ersten Satzes. */
export function groupByExercise(sets: SetEntry[]): { exerciseId: string; name: string; sets: SetEntry[] }[] {
  const groups = new Map<string, { exerciseId: string; name: string; sets: SetEntry[] }>()
  for (const s of sortSets(sets)) {
    const g = groups.get(s.exerciseId)
    if (g) g.sets.push(s)
    else groups.set(s.exerciseId, { exerciseId: s.exerciseId, name: s.exerciseName, sets: [s] })
  }
  return [...groups.values()]
}

export function sortSets(sets: SetEntry[]): SetEntry[] {
  return [...sets].sort((a, b) => a.createdAt - b.createdAt || a.setNumber - b.setNumber)
}
