import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  addPlanExercise, assignWeekday, createExercise, createPlanDay, DEFAULT_TARGET, deletePlanDay, deleteSession,
  endTraining, findRunning, findSession, logSet, movePlanDay, movePlanExercise, plannedExercises, planDaysSorted,
  previousSets, renamePlanDay, startTraining, togglePlanDayFavorite, updateExercise, updateSet, unlogSet, removeRow,
  updateSession, resumeTraining, setTimes,
} from './actions'
import { createBackup, importBackup, parseBackup } from './backup'
import Dexie from 'dexie'
import { db, GymDB } from './schema'

const MON = '2026-12-28'
const TUE = '2026-12-29'

async function setup() {
  const push = await createPlanDay('Push', 1)
  const pull = await createPlanDay('Pull', 2)
  const bench = await createExercise('Bankdrücken', 'Brust')
  await addPlanExercise(push, bench, DEFAULT_TARGET)
  return { push, pull, bench }
}
const work = (date: string, planDayId: string, exerciseId: string, weight = 80, reps = 8) =>
  ({ date, planDayId, exerciseId, type: 'work' as const, weight, reps })

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('Wochenplan', () => {
  it('ein Tag hat höchstens ein Training, ein Training darf an mehreren Tagen liegen', async () => {
    const { push, pull } = await setup()
    await assignWeekday(4, push)
    await assignWeekday(1, pull)
    const [a, b] = await planDaysSorted()
    expect(a!.weekdays).toEqual([4])
    expect(b!.weekdays).toEqual([1, 2])
    await assignWeekday(1, null)
    expect((await db.planDays.get(pull))!.weekdays).toEqual([2])
  })
  it('sortiert Trainings und Übungen', async () => {
    const { push, pull } = await setup()
    await movePlanDay(pull, -1)
    expect((await planDaysSorted()).map((p) => p.name)).toEqual(['Pull', 'Push'])
    await movePlanDay(pull, -1)
    expect((await planDaysSorted()).map((p) => p.name)).toEqual(['Pull', 'Push'])
    await addPlanExercise(push, await createExercise('Dips', 'Trizeps'), DEFAULT_TARGET)
    await movePlanExercise((await plannedExercises(push))[0]!.id, 1)
    expect((await plannedExercises(push)).map((x) => x.exercise.name)).toEqual(['Dips', 'Bankdrücken'])
  })
  it('Favoriten stehen oben, auch nach dem Verschieben und im Backup', async () => {
    const { push, pull } = await setup()
    const legs = await createPlanDay('Beine')
    const names = async () => (await planDaysSorted()).map((p) => p.name)
    await togglePlanDayFavorite(legs)
    expect(await names()).toEqual(['Beine', 'Push', 'Pull'])
    await movePlanDay(legs, 1) // über die Grenze der Favoriten geht es nicht
    await movePlanDay(push, -1)
    expect(await names()).toEqual(['Beine', 'Push', 'Pull'])
    await movePlanDay(pull, -1)
    expect(await names()).toEqual(['Beine', 'Pull', 'Push'])
    await togglePlanDayFavorite(push)
    expect(await names()).toEqual(['Beine', 'Push', 'Pull'])
    const backup = parseBackup(JSON.stringify(await createBackup()))
    await db.planDays.clear()
    await importBackup(backup)
    expect(await names()).toEqual(['Beine', 'Push', 'Pull'])
    await togglePlanDayFavorite(legs)
    await togglePlanDayFavorite(push)
    expect(await names()).toEqual(['Beine', 'Pull', 'Push'])
  })
  it('verhindert doppelte Übungen', async () => {
    const { push, bench } = await setup()
    await expect(createExercise(' bankdrücken ', 'Brust')).rejects.toThrow('gibt es schon')
    await expect(addPlanExercise(push, bench, DEFAULT_TARGET)).rejects.toThrow('schon in diesem Training')
  })
})

describe('Timer', () => {
  it('läuft ab Start und speichert die Dauer beim Beenden', async () => {
    const { push } = await setup()
    await startTraining(TUE, push, 1_000_000)
    const running = await findRunning()
    expect(running).toMatchObject({ planName: 'Push', start: 1_000_000, end: null })
    await endTraining(running!.id, 1_000_000 + 3_840_000)
    expect(await db.sessions.get(running!.id)).toMatchObject({ durationSec: 3840 })
    expect(await findRunning()).toBeUndefined()
  })
  it('zweiter Start setzt den Timer nicht zurück, zweites Beenden ändert nichts', async () => {
    const { push } = await setup()
    await startTraining(TUE, push, 1000)
    await startTraining(TUE, push, 9000)
    const s = (await findRunning())!
    expect(s.start).toBe(1000)
    await endTraining(s.id, 61_000)
    await endTraining(s.id, 999_000)
    expect((await db.sessions.get(s.id))!.durationSec).toBe(60)
    await expect(startTraining(TUE, push)).rejects.toThrow('schon beendet')
  })
  it('zu früh beendet: läuft ab dem alten Start weiter, aber nicht neben einem anderen', async () => {
    const { push, pull } = await setup()
    await startTraining(TUE, push, 1000)
    const { id } = (await findRunning())!
    await endTraining(id, 61_000)
    await resumeTraining(id)
    expect(await findRunning()).toMatchObject({ id, start: 1000, end: null, durationSec: null })
    await endTraining(id, 121_000)
    expect(await db.sessions.get(id)).toMatchObject({ durationSec: 120 })
    await startTraining(TUE, pull)
    await expect(resumeTraining(id)).rejects.toThrow('„Pull“ läuft noch')
  })
  it('Uhrzeiten von Hand bestimmen die Dauer', async () => {
    const { push } = await setup()
    await setTimes({ date: MON, planDayId: push }, 0, 3_600_000)
    expect(await findSession(MON, push)).toMatchObject({ start: 0, end: 3_600_000, durationSec: 3600 })
  })
  it('es läuft immer nur ein Training', async () => {
    const { push, pull } = await setup()
    await startTraining(TUE, push)
    await expect(startTraining(TUE, pull)).rejects.toThrow('„Push“ läuft noch')
    await expect(deletePlanDay(push)).rejects.toThrow('läuft gerade')
  })
  it('Sätze vor dem Start gehören zur selben Einheit', async () => {
    const { push, bench } = await setup()
    await logSet(work(TUE, push, bench))
    await startTraining(TUE, push)
    expect(await db.sessions.count()).toBe(1)
    expect(await db.setEntries.count()).toBe(1)
  })
})

describe('Sätze', () => {
  it('speichert Art, Gewicht und Nummer', async () => {
    const { push, bench } = await setup()
    await logSet({ ...work(TUE, push, bench, 40, 12), type: 'warmup' }, 1)
    await logSet(work(TUE, push, bench, 82.5), 2)
    const sets = await db.setEntries.orderBy('id').toArray()
    expect(sets.sort((a, b) => a.setNumber - b.setNumber)).toMatchObject([
      { setNumber: 1, type: 'warmup', weight: 40, reps: 12 },
      { setNumber: 2, type: 'work', weight: 82.5, reps: 8 },
    ])
  })
  it('gleichzeitiges Speichern legt nur eine Einheit an', async () => {
    const { push, bench } = await setup()
    await Promise.all([logSet(work(TUE, push, bench)), logSet(work(TUE, push, bench))])
    expect(await db.sessions.count()).toBe(1)
    expect((await db.setEntries.toArray()).map((s) => s.setNumber).sort()).toEqual([1, 2])
  })
  it('Abhaken an einem Platz: ohne Haken bleibt der Platz frei, beim Entfernen rückt der Rest auf', async () => {
    const { push, bench } = await setup()
    const at = (position: number, weight = 80) => logSet({ ...work(TUE, push, bench, weight), position }, position)
    const numbers = async () => (await db.setEntries.toArray()).sort((a, b) => a.setNumber - b.setNumber).map((s) => [s.setNumber, s.weight])
    await at(3, 90)
    const first = await at(1, 70)
    expect(await numbers()).toEqual([[1, 70], [3, 90]])
    expect(await at(1, 72.5)).toBe(first) // Doppeltipp
    expect(await numbers()).toEqual([[1, 72.5], [3, 90]])
    await unlogSet(first)
    expect(await numbers()).toEqual([[3, 90]])
    const session = (await findSession(TUE, push))!
    await removeRow(session.id, bench, 1)
    expect(await numbers()).toEqual([[2, 90]])
    await logSet(work(TUE, push, bench, 95), 9)
    expect(await numbers()).toEqual([[2, 90], [3, 95]])
    await removeRow(session.id, bench, 2)
    await removeRow(session.id, bench, 2)
    expect(await db.sessions.count()).toBe(0)
  })
  it('eine Einheit mit laufendem Timer, Notiz oder Körpergewicht bleibt auch ohne Sätze', async () => {
    const { push, pull, bench } = await setup()
    await startTraining(TUE, push)
    await unlogSet(await logSet(work(TUE, push, bench)))
    expect(await findRunning()).toBeDefined()
    const id = await logSet(work(MON, pull, bench))
    await updateSession({ date: MON, planDayId: pull }, { bodyweight: 81.5 })
    await unlogSet(id)
    expect(await findSession(MON, pull)).toMatchObject({ bodyweight: 81.5 })
  })
  it('ohne Angaben verschwindet eine Einheit ohne Sätze wieder, außer sie ist als frühere geöffnet', async () => {
    const { push } = await setup()
    const at = { date: MON, planDayId: push }
    await updateSession(at, { bodyweight: 80 })
    const { id } = (await findSession(MON, push))!
    await updateSession({ ...at, sessionId: id }, { bodyweight: null })
    expect(await db.sessions.count()).toBe(1)
    await updateSession(at, { note: '' })
    expect(await db.sessions.count()).toBe(0)
  })
  it('Notizen zu Satz und Einheit überstehen das Backup', async () => {
    const { push, bench } = await setup()
    await logSet({ ...work(TUE, push, bench), note: 'Griff eng' })
    await updateSession({ date: TUE, planDayId: push }, { note: 'müde', bodyweight: 80 })
    const backup = parseBackup(JSON.stringify(await createBackup()))
    await db.setEntries.clear()
    await db.sessions.clear()
    await importBackup(backup)
    expect(await db.setEntries.toArray()).toMatchObject([{ note: 'Griff eng' }])
    expect(await findSession(TUE, push)).toMatchObject({ note: 'müde', bodyweight: 80 })
  })
  it('mit sessionId wird genau diese Einheit geändert, auch ohne Trainingsplan', async () => {
    const { bench } = await setup()
    const base = { date: MON, planDayId: 'import-alt', planName: 'Alt', start: null, end: null, durationSec: 60, note: '' }
    await db.sessions.bulkAdd([{ ...base, id: 'a' }, { ...base, id: 'b' }])
    await logSet({ date: MON, planDayId: 'import-alt', sessionId: 'b', exerciseId: bench, type: 'work', weight: 50, reps: 5 })
    await updateSession({ date: MON, planDayId: 'import-alt', sessionId: 'b' }, { note: 'x' })
    expect((await db.setEntries.toArray()).map((s) => s.sessionId)).toEqual(['b'])
    expect(await db.sessions.get('a')).toMatchObject({ note: '' })
    await expect(updateSession({ date: MON, planDayId: 'import-alt', sessionId: 'weg' }, { note: 'x' })).rejects.toThrow('gibt es nicht mehr')
  })
  it('Ändern und Einheit löschen', async () => {
    const { push, bench } = await setup()
    const id = await logSet(work(TUE, push, bench))
    await updateSet(id, { type: 'warmup', weight: 42.5, reps: 10 })
    expect(await db.setEntries.get(id)).toMatchObject({ type: 'warmup', weight: 42.5, reps: 10 })
    await deleteSession((await findSession(TUE, push))!.id)
    expect(await db.setEntries.count()).toBe(0)
  })
})

describe('Werte vom letzten Mal', () => {
  it('nimmt die letzte Einheit vor dem Datum, dasselbe Training zuerst', async () => {
    const { push, pull, bench } = await setup()
    expect(await previousSets(bench, push, TUE)).toBeNull()
    await logSet(work('2026-12-14', push, bench, 75))
    await logSet(work('2026-12-21', push, bench, 77.5))
    await logSet(work('2026-12-22', pull, bench, 60))
    await logSet(work(MON, push, bench, 80))
    expect(await previousSets(bench, push, MON)).toMatchObject({ date: '2026-12-21', sets: [{ weight: 77.5 }] })
    expect(await previousSets(bench, push, TUE)).toMatchObject({ date: MON, sets: [{ weight: 80 }] })
    expect(await previousSets(bench, 'anderes', TUE)).toMatchObject({ date: MON })
  })
})

describe('Alte Einheiten bleiben unverändert', () => {
  it('bei Umbenennen und Löschen im Plan', async () => {
    const { push, bench } = await setup()
    await logSet(work(MON, push, bench))
    await updateSession({ date: MON, planDayId: push }, { durationSec: 3900 })
    await renamePlanDay(push, 'Oberkörper')
    await updateExercise(bench, { name: 'Bankdrücken KH', muscleGroup: 'Schultern' })
    await deletePlanDay(push)
    expect(await db.sessions.toArray()).toMatchObject([{ planName: 'Push', durationSec: 3900 }])
    expect(await db.setEntries.toArray()).toMatchObject([{ exerciseName: 'Bankdrücken', muscleGroup: 'Brust' }])
  })
})

describe('Backup', () => {
  it('stellt auf einem leeren Gerät alles wieder her', async () => {
    const { push, bench } = await setup()
    await logSet(work(MON, push, bench))
    const before = await createBackup()
    await db.delete()
    await db.open()
    await importBackup(parseBackup(JSON.stringify(before)))
    expect((await createBackup()).data).toEqual(before.data)
  })
  it('löscht nichts Vorhandenes und belegt keinen Wochentag doppelt', async () => {
    await setup()
    const backup = parseBackup(JSON.stringify(await createBackup()))
    await db.delete()
    await db.open()
    const own = await createPlanDay('Eigenes', 1)
    await assignWeekday(5, own)
    await importBackup(backup)
    expect(await db.planDays.count()).toBe(3)
    expect((await db.planDays.get(own))!.weekdays).toEqual([5])
  })
  it('ein laufender Timer im Backup läuft nach dem Import nicht wieder an', async () => {
    const { push, bench } = await setup()
    await startTraining(TUE, push, 1000)
    await logSet(work(TUE, push, bench))
    const backup = await createBackup()
    await endTraining((await findRunning())!.id, 61_000)
    await importBackup(backup)
    expect((await findSession(TUE, push))!.durationSec).toBe(60)
    await db.delete()
    await db.open()
    await importBackup(backup)
    expect(await findRunning()).toBeUndefined()
    expect(await db.setEntries.count()).toBe(1)
  })
  it('lehnt fremde und beschädigte Dateien ab', async () => {
    const { push, bench } = await setup()
    await logSet(work(MON, push, bench))
    const good = await createBackup()
    expect(() => parseBackup('kein json')).toThrow('kein gültiges')
    expect(() => parseBackup('{"a":1}')).toThrow('kein Backup')
    expect(() => parseBackup(JSON.stringify({ ...good, version: 2 }))).toThrow('neueren Version')
    const broken = structuredClone(good)
    broken.data.setEntries[0]!.weight = '80' as unknown as number
    expect(() => parseBackup(JSON.stringify(broken))).toThrow('beschädigt')
    expect(() => parseBackup(JSON.stringify({ ...good, data: { ...good.data, sessions: [] } }))).toThrow('unvollständig')
  })
})

describe('Aufwärmsätze im Plan', () => {
  // So sah eine Übung im Plan bis Version 2 aus
  const oldItem = (id: string, exerciseId: string) =>
    ({ id, planDayId: 'push', exerciseId, sets: 4, repMin: 6, repMax: 10, restSec: 150, order: 0 })
  const session = (id: string, date: string, planDayId: string) =>
    ({ id, date, planDayId, planName: 'Push', start: null, end: null, durationSec: null, note: '' })
  const entry = (id: string, sessionId: string, type: 'warmup' | 'work') =>
    ({ id, sessionId, exerciseId: 'bench', exerciseName: 'Bankdrücken', muscleGroup: 'Brust', setNumber: 1, type, weight: 40, reps: 8, createdAt: 1 })
  const data = {
    exercises: [{ id: 'bench', name: 'Bankdrücken', muscleGroup: 'Brust' }, { id: 'dips', name: 'Dips', muscleGroup: 'Trizeps' }],
    planDays: [{ id: 'push', name: 'Push', weekdays: [1], order: 0 }],
    planExercises: [oldItem('a', 'bench'), oldItem('b', 'dips')],
    sessions: [session('s1', '2026-12-14', 'push'), session('s2', '2026-12-21', 'push'), session('s3', '2026-12-28', 'anderer')],
    setEntries: [
      entry('1', 's1', 'warmup'), entry('2', 's2', 'warmup'), entry('3', 's2', 'warmup'), entry('4', 's2', 'work'), entry('5', 's3', 'work'),
    ],
  }
  const expected = [{ ...oldItem('a', 'bench'), warmupSets: 2 }, { ...oldItem('b', 'dips'), warmupSets: 0 }]

  it('ein vorhandener Plan übernimmt die Zahl vom letzten Mal und behält alles andere', async () => {
    await Dexie.delete('gym-alt')
    const old = new Dexie('gym-alt')
    old.version(2).stores({
      exercises: 'id, name', planDays: 'id, order', planExercises: 'id, planDayId, exerciseId', sessions: 'id, date, planDayId', setEntries: 'id, sessionId, exerciseId',
    })
    for (const [table, rows] of Object.entries(data)) await old.table(table).bulkAdd(rows)
    old.close()
    const current = new GymDB('gym-alt')
    expect(await current.planExercises.toArray()).toEqual(expected)
    expect(await current.sessions.toArray()).toEqual(data.sessions)
    expect(await current.setEntries.toArray()).toEqual(data.setEntries)
    current.close()
  })
  it('ältere Backups lassen sich weiter einlesen', async () => {
    await importBackup(parseBackup(JSON.stringify({ app: 'gym-tracker', version: 1, exportedAt: '', data })))
    expect(await db.planExercises.toArray()).toEqual(expected)
  })
  it('neue Übungen speichern Aufwärm- und Arbeitssätze, auch im Backup', async () => {
    const { push } = await setup()
    await addPlanExercise(push, await createExercise('Dips', 'Trizeps'), { warmupSets: 2, sets: 4, restSec: 90 })
    const backup = parseBackup(JSON.stringify(await createBackup()))
    await db.planExercises.clear()
    await importBackup(backup)
    expect((await plannedExercises(push)).map((x) => [x.warmupSets, x.sets, x.restSec])).toEqual([[0, 3, 120], [2, 4, 90]])
  })
})
