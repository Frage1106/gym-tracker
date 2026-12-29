import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { parseImport } from '../logic/importTable'
import { addPlanExercise, createExercise, createPlanDay, DEFAULT_TARGET, logSet, previousSets } from './actions'
import { createBackup, importBackup, parseBackup } from './backup'
import { importSessions, previewImport } from './importSessions'
import { db, GymDB } from './schema'

const TODAY = '2026-12-29'
const TABLE = `Datum;Training;Übung;Gewicht;Wdh;Satzart;Muskelgruppe
3.11.2025;Push;bankdrücken;40;12;Aufwärmsatz;
3.11.2025;Push;bankdrücken;80;8;;
3.11.2025;Push;Zirkel;0;20;;Bauch
10.11.2025;Beine;Kniebeugen;100;5;;`

beforeEach(async () => {
  await db.delete()
  await db.open()
})

const run = async (table: string) => {
  const preview = await previewImport(parseImport(table, TODAY).sessions)
  return { preview, count: await importSessions(preview.sessions, preview.newExercises) }
}

describe('Import alter Einheiten', () => {
  it('nutzt vorhandene Übungen und Pläne, der Plan bleibt unverändert', async () => {
    const push = await createPlanDay('Push', 1)
    const bench = await createExercise('Bankdrücken', 'Brust')
    await addPlanExercise(push, bench, DEFAULT_TARGET)
    const { preview, count } = await run(TABLE)
    expect(count).toBe(2)
    expect(preview.newExercises).toEqual([{ name: 'Zirkel', muscleGroup: 'Bauch' }, { name: 'Kniebeugen', muscleGroup: 'Quadrizeps' }])
    expect(await db.planDays.count()).toBe(1)
    expect(await db.planExercises.count()).toBe(1)
    const session = (await db.sessions.where('date').equals('2025-11-03').first())!
    expect(session).toMatchObject({ planDayId: push, planName: 'Push', start: null, durationSec: null })
    // Die Werte erscheinen beim nächsten Training als „letztes Mal“.
    const previous = await previousSets(bench, push, TODAY)
    expect(previous!.sets.map((s) => [s.type, s.setNumber, s.weight, s.exerciseName])).toEqual([['warmup', 1, 40, 'Bankdrücken'], ['work', 2, 80, 'Bankdrücken']])
  })
  it('zweimal importieren verdoppelt nichts und überschreibt nichts', async () => {
    await run(TABLE)
    await db.sessions.toCollection().modify({ note: 'eigene Notiz' })
    const { preview, count } = await run(`${TABLE}\n12.11.2025;Pull;Rudern;60;10;;`)
    expect([preview.existing, count]).toEqual([2, 1])
    expect(await db.sessions.count()).toBe(3)
    expect(await db.setEntries.count()).toBe(5)
    expect((await db.sessions.where('date').equals('2025-11-03').first())!.note).toBe('eigene Notiz')
  })
  it('schreibt nichts, solange eine Muskelgruppe fehlt', async () => {
    await expect(run('3.11.2025;Push;Geheimübung;10;8')).rejects.toThrow('Muskelgruppe')
    expect(await db.sessions.count()).toBe(0)
    expect(await db.exercises.count()).toBe(0)
  })
  it('lässt sich sichern und neben normalen Einheiten nutzen', async () => {
    await run(TABLE)
    const push = await createPlanDay('Push')
    const bench = (await db.exercises.toArray()).find((e) => e.name === 'bankdrücken')!
    await logSet({ date: TODAY, planDayId: push, exerciseId: bench.id, type: 'work', weight: 85, reps: 5 })
    expect((await previousSets(bench.id, push, TODAY))!.date).toBe('2025-11-03')
    expect(parseBackup(JSON.stringify(await createBackup())).data.sessions).toHaveLength(3)
  })
})

describe('Keine Minusgewichte', () => {
  const entry = (id: string, weight: number) => ({
    id, sessionId: 's', exerciseId: 'e', exerciseName: 'Unterstützte Dips', muscleGroup: 'Trizeps', setNumber: 1, type: 'work' as const, weight, reps: 6, createdAt: 1,
  })
  it('entfernt das Vorzeichen aus schon gespeicherten Sätzen und lässt den Rest unverändert', async () => {
    await Dexie.delete('gym-alt')
    const old = new Dexie('gym-alt')
    old.version(1).stores({
      exercises: 'id, name', planDays: 'id, order', planExercises: 'id, planDayId, exerciseId', sessions: 'id, date, planDayId', setEntries: 'id, sessionId, exerciseId',
    })
    await old.table('setEntries').bulkAdd([entry('a', -17.5), entry('b', 80), entry('c', 0)])
    old.close()
    const current = new GymDB('gym-alt')
    expect(await current.setEntries.toArray()).toEqual([entry('a', 17.5), entry('b', 80), entry('c', 0)])
    current.close()
  })
  it('liest ältere Backups ohne Vorzeichen ein', async () => {
    await run(TABLE)
    const backup = await createBackup()
    backup.data.setEntries[0]!.weight = -35
    await importBackup(parseBackup(JSON.stringify(backup)))
    expect((await db.setEntries.get(backup.data.setEntries[0]!.id))!.weight).toBe(35)
    expect(await db.setEntries.filter((s) => s.weight < 0).count()).toBe(0)
  })
})
