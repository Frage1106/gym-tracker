import { fromDateKey } from '../logic/date'
import { newId } from '../logic/id'
import type { ImportSession } from '../logic/importTable'
import { guessMuscle } from '../logic/muscle'
import { UserError } from './actions'
import { db, MUSCLE_GROUPS, type Exercise } from './schema'

export interface ImportPreview {
  /** Einheiten, die es noch nicht gibt */
  sessions: ImportSession[]
  /** Am selben Tag schon mit demselben Namen eingetragen */
  existing: number
  newExercises: { name: string; muscleGroup: string | null }[]
}

const same = (s: string) => s.trim().toLowerCase()
const sessionKey = (date: string, name: string) => `${date}|${same(name)}`

async function onlyNew(sessions: ImportSession[]): Promise<ImportSession[]> {
  const known = new Set((await db.sessions.toArray()).map((s) => sessionKey(s.date, s.planName)))
  return sessions.filter((s) => !known.has(sessionKey(s.date, s.training)))
}

export async function previewImport(all: ImportSession[]): Promise<ImportPreview> {
  const sessions = await onlyNew(all)
  const known = new Set((await db.exercises.toArray()).map((e) => same(e.name)))
  const found = new Map<string, ImportPreview['newExercises'][number]>()
  for (const set of sessions.flatMap((s) => s.sets)) {
    const key = same(set.exercise)
    if (known.has(key)) continue
    const given = MUSCLE_GROUPS.find((g) => same(g) === same(set.muscleGroup ?? '')) ?? null
    const entry = found.get(key) ?? { name: set.exercise, muscleGroup: guessMuscle(set.exercise) }
    found.set(key, given ? { ...entry, muscleGroup: given } : entry)
  }
  // Was noch zugeordnet werden muss, steht oben.
  const newExercises = [...found.values()].sort((a, b) => Number(a.muscleGroup !== null) - Number(b.muscleGroup !== null))
  return { sessions, existing: all.length - sessions.length, newExercises }
}

/** Legt fehlende Übungen und Einheiten an. Vorhandene Einheiten und der Trainingsplan bleiben unverändert. */
export async function importSessions(all: ImportSession[], newExercises: ImportPreview['newExercises']): Promise<number> {
  return db.transaction('rw', db.planDays, db.exercises, db.sessions, db.setEntries, async () => {
    const exercises = new Map<string, Exercise>((await db.exercises.toArray()).map((e) => [same(e.name), e]))
    for (const { name, muscleGroup } of newExercises) {
      if (muscleGroup === null) throw new UserError(`Wähl noch eine Muskelgruppe für „${name}“.`)
      if (exercises.has(same(name))) continue
      const exercise: Exercise = { id: newId(), name, muscleGroup }
      exercises.set(same(name), exercise)
      await db.exercises.add(exercise)
    }
    const plans = new Map((await db.planDays.toArray()).map((p) => [same(p.name), p.id]))
    const sessions = await onlyNew(all)
    for (const s of sessions) {
      const sessionId = newId()
      await db.sessions.add({
        id: sessionId,
        date: s.date,
        // Ohne passenden Trainingsplan gehören gleichnamige Einheiten trotzdem zusammen.
        planDayId: plans.get(same(s.training)) ?? `import-${same(s.training)}`,
        planName: s.training,
        start: null,
        end: null,
        durationSec: s.durationSec,
        note: s.note,
      })
      const noon = fromDateKey(s.date).getTime() + 12 * 3_600_000
      const counts = new Map<string, number>()
      await db.setEntries.bulkAdd(s.sets.map((set, i) => {
        const exercise = exercises.get(same(set.exercise))
        if (!exercise) throw new UserError(`Die Übung „${set.exercise}“ fehlt.`)
        const setNumber = (counts.get(exercise.id) ?? 0) + 1
        counts.set(exercise.id, setNumber)
        return {
          id: newId(), sessionId, exerciseId: exercise.id, exerciseName: exercise.name, muscleGroup: exercise.muscleGroup,
          setNumber, type: set.type, weight: set.weight, reps: set.reps, createdAt: noon + i,
        }
      }))
    }
    return sessions.length
  })
}
