import { newId } from '../logic/id'
import type { DateKey } from '../logic/date'
import { groupBy } from '../logic/group'
import { sortSets } from '../logic/sets'
import { isRunning } from '../logic/week'
import { db, type Exercise, type PlanDay, type PlanExercise, type Session, type SetEntry, type SetType } from './schema'

/** Fehler, dessen Text direkt angezeigt werden darf. */
export class UserError extends Error {}

// ---------- Plan ----------

export async function createPlanDay(name: string, weekday: number | null = null): Promise<string> {
  const id = newId()
  await db.transaction('rw', db.planDays, async () => {
    const last = await db.planDays.orderBy('order').last()
    await db.planDays.add({ id, name: name.trim(), weekdays: [], order: (last?.order ?? -1) + 1 })
    if (weekday !== null) await assignWeekday(weekday, id)
  })
  return id
}

export async function renamePlanDay(id: string, name: string): Promise<void> {
  await db.planDays.update(id, { name: name.trim() })
}

/** Legt ein Training auf einen Wochentag und löst ein bisheriges ab. null = Ruhetag. */
export async function assignWeekday(weekday: number, planDayId: string | null): Promise<void> {
  await db.transaction('rw', db.planDays, async () => {
    for (const day of await db.planDays.toArray()) {
      const without = day.weekdays.filter((w) => w !== weekday)
      const weekdays = day.id === planDayId ? [...without, weekday].sort((a, b) => a - b) : without
      if (weekdays.length !== day.weekdays.length) await db.planDays.update(day.id, { weekdays })
    }
  })
}

export async function deletePlanDay(id: string): Promise<void> {
  await db.transaction('rw', db.planDays, db.planExercises, db.sessions, async () => {
    const running = await findRunning()
    if (running?.planDayId === id) throw new UserError('Dieses Training läuft gerade. Beende es zuerst.')
    await db.planExercises.where('planDayId').equals(id).delete()
    await db.planDays.delete(id)
  })
}

function reordered<T extends { id: string; order: number }>(items: T[], id: string, step: -1 | 1): T[] {
  const list = [...items].sort((a, b) => a.order - b.order)
  const from = list.findIndex((x) => x.id === id)
  const to = from + step
  if (from >= 0 && to >= 0 && to < list.length) [list[from], list[to]] = [list[to]!, list[from]!]
  return list.map((x, order) => ({ ...x, order }))
}

export async function movePlanDay(id: string, step: -1 | 1): Promise<void> {
  await db.transaction('rw', db.planDays, async () => {
    const days = (await planDaysSorted()).map((p, order) => ({ ...p, order }))
    const from = days.findIndex((p) => p.id === id)
    // Favoriten bleiben oben: getauscht wird nur innerhalb der eigenen Gruppe.
    if (!days[from + step] || isFavorite(days[from + step]!) !== isFavorite(days[from]!)) return
    await db.planDays.bulkPut(reordered(days, id, step))
  })
}

export async function togglePlanDayFavorite(id: string): Promise<void> {
  await db.planDays.where('id').equals(id).modify((p) => { p.favorite = !p.favorite })
}

export async function movePlanExercise(id: string, step: -1 | 1): Promise<void> {
  await db.transaction('rw', db.planExercises, async () => {
    const item = await db.planExercises.get(id)
    if (!item) return
    const all = await db.planExercises.where('planDayId').equals(item.planDayId).toArray()
    await db.planExercises.bulkPut(reordered(all, id, step))
  })
}

export async function createExercise(name: string, muscleGroup: string): Promise<string> {
  const clean = name.trim()
  return db.transaction('rw', db.exercises, async () => {
    const same = await db.exercises.filter((e) => e.name.toLowerCase() === clean.toLowerCase()).first()
    if (same) throw new UserError(`„${same.name}“ gibt es schon.`)
    const id = newId()
    await db.exercises.add({ id, name: clean, muscleGroup })
    return id
  })
}

export async function updateExercise(id: string, changes: Pick<Exercise, 'name' | 'muscleGroup'>): Promise<void> {
  const name = changes.name.trim()
  await db.transaction('rw', db.exercises, async () => {
    const same = await db.exercises.filter((e) => e.id !== id && e.name.toLowerCase() === name.toLowerCase()).first()
    if (same) throw new UserError(`„${same.name}“ gibt es schon.`)
    await db.exercises.update(id, { name, muscleGroup: changes.muscleGroup })
  })
}

export type Target = Pick<PlanExercise, 'warmupSets' | 'sets' | 'restSec'>
export const DEFAULT_TARGET: Target = { warmupSets: 0, sets: 3, restSec: 120 }

export async function addPlanExercise(planDayId: string, exerciseId: string, target: Target): Promise<void> {
  await db.transaction('rw', db.planExercises, async () => {
    const all = await db.planExercises.where('planDayId').equals(planDayId).toArray()
    if (all.some((x) => x.exerciseId === exerciseId)) throw new UserError('Die Übung ist schon in diesem Training.')
    const order = Math.max(-1, ...all.map((x) => x.order)) + 1
    await db.planExercises.add({ id: newId(), planDayId, exerciseId, order, ...target })
  })
}

export async function updatePlanExercise(id: string, target: Target): Promise<void> {
  await db.planExercises.update(id, { ...target })
}

export async function removePlanExercise(id: string): Promise<void> {
  await db.planExercises.delete(id)
}

// ---------- Einheiten ----------

export async function findRunning(): Promise<Session | undefined> {
  return db.sessions.orderBy('date').reverse().filter(isRunning).first()
}

export async function findSession(date: DateKey, planDayId: string): Promise<Session | undefined> {
  return db.sessions.where('date').equals(date).filter((s) => s.planDayId === planDayId).first()
}

/** Welche Einheit gemeint ist. Ohne sessionId die des Tages, die dann bei Bedarf erst entsteht. */
export interface SessionRef {
  date: DateKey
  planDayId: string
  sessionId?: string
}

/** Muss in einer Transaktion mit planDays und sessions laufen. */
async function getOrCreateSession({ date, planDayId, sessionId }: SessionRef): Promise<Session> {
  const existing = sessionId ? await db.sessions.get(sessionId) : await findSession(date, planDayId)
  if (existing) return existing
  if (sessionId) throw new UserError('Diese Einheit gibt es nicht mehr.')
  const plan = await db.planDays.get(planDayId)
  if (!plan) throw new UserError('Dieses Training gibt es nicht mehr.')
  const session: Session = {
    id: newId(), date, planDayId, planName: plan.name, start: null, end: null, durationSec: null, note: '',
  }
  await db.sessions.add(session)
  return session
}

/** Startet den Timer. Schon eingetragene Sätze von heute bleiben in derselben Einheit. */
export async function startTraining(date: DateKey, planDayId: string, now = Date.now()): Promise<void> {
  await db.transaction('rw', db.planDays, db.sessions, async () => {
    const running = await findRunning()
    if (running) {
      if (running.date === date && running.planDayId === planDayId) return
      throw new UserError(`„${running.planName}“ läuft noch. Beende es zuerst.`)
    }
    const session = await getOrCreateSession({ date, planDayId })
    if (session.end !== null) throw new UserError('Dieses Training ist schon beendet.')
    await db.sessions.update(session.id, { start: now, durationSec: null })
  })
}

export async function endTraining(sessionId: string, now = Date.now()): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const s = await db.sessions.get(sessionId)
    if (!s || s.start === null || s.end !== null) return
    await db.sessions.update(sessionId, { end: now, durationSec: Math.max(0, Math.round((now - s.start) / 1000)) })
  })
}

/** Zu früh beendet: der Timer läuft vom ursprünglichen Start an weiter. */
export async function resumeTraining(id: string): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const running = await findRunning()
    if (running && running.id !== id) throw new UserError(`„${running.planName}“ läuft noch. Beende es zuerst.`)
    await db.sessions.where('id').equals(id).filter((s) => s.start !== null).modify({ end: null, durationSec: null })
  })
}

/** Angaben zur ganzen Einheit. Legt sie an, falls noch kein Satz eingetragen ist. */
export async function updateSession(at: SessionRef, changes: Partial<Pick<Session, 'note' | 'bodyweight' | 'durationSec'>>): Promise<void> {
  await db.transaction('rw', db.planDays, db.sessions, db.setEntries, async () => {
    const session = await getOrCreateSession(at)
    await db.sessions.update(session.id, changes)
    // Eine frühere Einheit ist gerade geöffnet und darf beim Leeren eines Feldes nicht verschwinden.
    if (!at.sessionId) await deleteIfEmpty(session.id)
  })
}

/** Uhrzeiten von Hand. end = null lässt das Training weiterlaufen. Die Dauer ergibt sich daraus. */
export async function setTimes(at: SessionRef, start: number, end: number | null): Promise<void> {
  await db.transaction('rw', db.planDays, db.sessions, async () => {
    const session = await getOrCreateSession(at)
    await db.sessions.update(session.id, { start, end, durationSec: end === null ? null : Math.round((end - start) / 1000) })
  })
}

export async function deleteSession(id: string): Promise<void> {
  await db.transaction('rw', db.sessions, db.setEntries, async () => {
    await db.setEntries.where('sessionId').equals(id).delete()
    await db.sessions.delete(id)
  })
}

// ---------- Sätze ----------

export interface NewSet extends SessionRef {
  exerciseId: string
  type: SetType
  weight: number
  reps: number
  note?: string
  /** Platz innerhalb der Übung. Ohne Angabe kommt der Satz ans Ende. */
  position?: number
}

export async function logSet(input: NewSet, now = Date.now()): Promise<string> {
  return db.transaction('rw', db.planDays, db.sessions, db.exercises, db.setEntries, async () => {
    const session = await getOrCreateSession(input)
    const exercise = await db.exercises.get(input.exerciseId)
    if (!exercise) throw new UserError('Diese Übung gibt es nicht mehr.')
    const own = await setsOf(session.id, input.exerciseId)
    const { weight, reps, type, note } = input
    // Ein Doppeltipp darf denselben Satz nicht zweimal anlegen.
    const existing = own.find((s) => s.setNumber === input.position)
    if (existing) {
      await db.setEntries.update(existing.id, { weight, reps, type, ...(note !== undefined && { note }) })
      return existing.id
    }
    const id = newId()
    await db.setEntries.add({
      id,
      sessionId: session.id,
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      muscleGroup: exercise.muscleGroup,
      setNumber: input.position ?? (own.at(-1)?.setNumber ?? 0) + 1,
      type,
      weight,
      reps,
      ...(note && { note }),
      createdAt: now,
    })
    return id
  })
}

export async function updateSet(id: string, changes: Partial<Pick<SetEntry, 'type' | 'weight' | 'reps' | 'note'>>): Promise<void> {
  await db.setEntries.update(id, changes)
}

/** Nimmt den Haken zurück. Der Platz bleibt frei, die Sätze danach behalten ihre Nummer. */
export async function unlogSet(id: string): Promise<void> {
  await db.transaction('rw', db.sessions, db.setEntries, async () => {
    const entry = await db.setEntries.get(id)
    if (!entry) return
    await db.setEntries.delete(id)
    await deleteIfEmpty(entry.sessionId)
  })
}

/** Entfernt eine Satzreihe samt gespeichertem Satz, alles danach rückt einen Platz auf. */
export async function removeRow(sessionId: string, exerciseId: string, position: number): Promise<void> {
  await db.transaction('rw', db.sessions, db.setEntries, async () => {
    const own = await setsOf(sessionId, exerciseId)
    await db.setEntries.bulkDelete(own.filter((s) => s.setNumber === position).map((s) => s.id))
    await db.setEntries.bulkPut(own.filter((s) => s.setNumber > position).map((s) => ({ ...s, setNumber: s.setNumber - 1 })))
    await deleteIfEmpty(sessionId)
  })
}

/** Eine Einheit ohne Sätze, Zeit und Angaben verschwindet wieder. */
async function deleteIfEmpty(sessionId: string): Promise<void> {
  const session = await db.sessions.get(sessionId)
  const left = await db.setEntries.where('sessionId').equals(sessionId).count()
  if (session && left === 0 && session.start === null && session.durationSec === null && !session.note && !session.bodyweight) {
    await db.sessions.delete(sessionId)
  }
}

async function setsOf(sessionId: string, exerciseId: string): Promise<SetEntry[]> {
  return sortSets(await db.setEntries.where('sessionId').equals(sessionId).filter((s) => s.exerciseId === exerciseId).toArray())
}

// ---------- Abfragen ----------

export interface PreviousSets {
  date: DateKey
  sets: SetEntry[]
}

/**
 * Sätze der letzten Einheit mit dieser Übung vor dem Datum.
 * Dasselbe Training geht vor, sonst zählt die letzte Einheit, in der die Übung vorkam.
 */
export async function previousSets(exerciseId: string, planDayId: string, date: DateKey): Promise<PreviousSets | null> {
  const all = await db.setEntries.where('exerciseId').equals(exerciseId).toArray()
  const ids = [...new Set(all.map((s) => s.sessionId))]
  const sessions = (await db.sessions.bulkGet(ids))
    .filter((s): s is Session => s !== undefined && s.date < date)
    .sort((a, b) => b.date.localeCompare(a.date))
  const session = sessions.find((s) => s.planDayId === planDayId) ?? sessions[0]
  if (!session) return null
  return { date: session.date, sets: sortSets(all.filter((s) => s.sessionId === session.id)) }
}

/** Alle Einheiten mit dieser Übung, älteste zuerst. */
export async function exerciseHistory(exerciseId: string): Promise<{ session: Session; sets: SetEntry[] }[]> {
  const bySession = groupBy(await db.setEntries.where('exerciseId').equals(exerciseId).toArray(), (s) => s.sessionId)
  const sessions = (await db.sessions.bulkGet([...bySession.keys()])).filter((s): s is Session => s !== undefined)
  return sessions
    .map((session) => ({ session, sets: sortSets(bySession.get(session.id)!) }))
    .sort((a, b) => a.session.date.localeCompare(b.session.date))
}

export interface PlannedExercise extends PlanExercise {
  exercise: Exercise
}

export async function plannedExercises(planDayId: string): Promise<PlannedExercise[]> {
  const items = await db.planExercises.where('planDayId').equals(planDayId).sortBy('order')
  const exercises = await db.exercises.bulkGet(items.map((i) => i.exerciseId))
  return items.flatMap((item, i) => (exercises[i] ? [{ ...item, exercise: exercises[i] }] : []))
}

export const isFavorite = (p: PlanDay) => p.favorite === true

/** Favoriten zuerst, sonst in der selbst gewählten Reihenfolge. */
export async function planDaysSorted(): Promise<PlanDay[]> {
  const days = await db.planDays.orderBy('order').toArray()
  return days.sort((a, b) => Number(isFavorite(b)) - Number(isFavorite(a)))
}
