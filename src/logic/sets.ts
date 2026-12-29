import type { SetEntry, SetType } from '../db/schema'

export type SetValues = Pick<SetEntry, 'type' | 'weight' | 'reps' | 'note'>

const ofType = <T extends SetValues>(sets: T[], type: SetType) => sets.filter((s) => s.type === type)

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
  for (const s of [...sets].sort((a, b) => a.createdAt - b.createdAt)) {
    const g = groups.get(s.exerciseId)
    if (g) g.sets.push(s)
    else groups.set(s.exerciseId, { exerciseId: s.exerciseId, name: s.exerciseName, sets: [s] })
  }
  return [...groups.values()].map((g) => ({ ...g, sets: sortSets(g.sets) }))
}

/** Sätze einer Übung in ihrer Reihenfolge, egal in welcher sie abgehakt wurden. */
export function sortSets(sets: SetEntry[]): SetEntry[] {
  return [...sets].sort((a, b) => a.setNumber - b.setNumber || a.createdAt - b.createdAt)
}
