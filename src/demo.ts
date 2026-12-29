import { newId } from './logic/id'
import { addDays, toDateKey, weekdayOf } from './logic/date'
import { db, type PlanExercise, type Session, type SetEntry, type SetType } from './db/schema'

/** Beispieldaten für /?demo in der Entwicklung. Liegen in einer eigenen Datenbank und kommen nicht in den Build. */
const PLAN: [name: string, weekdays: number[], exercises: [name: string, muscle: string, sets: number, min: number, max: number, rest: number, start: number, step: number][]][] = [
  ['Push', [1], [
    ['Bankdrücken', 'Brust', 4, 6, 10, 150, 75, 1.25],
    ['Schrägbankdrücken Kurzhantel', 'Brust', 3, 8, 12, 120, 26, 0.5],
    ['Schulterdrücken', 'Schultern', 3, 8, 12, 120, 40, 1],
    ['Seitheben', 'Schultern', 4, 12, 15, 60, 10, 0.25],
    ['Trizepsdrücken am Kabel', 'Trizeps', 3, 10, 12, 90, 27.5, 0.5],
  ]],
  ['Pull', [2], [
    ['Klimmzüge', 'Rücken', 4, 6, 10, 150, 0, 0],
    ['Rudern am Kabel', 'Rücken', 3, 8, 12, 120, 60, 1.25],
    ['Reverse Butterfly', 'Schultern', 3, 12, 15, 60, 35, 0.5],
    ['Bizepscurls SZ-Stange', 'Bizeps', 3, 8, 12, 90, 27.5, 0.5],
  ]],
  ['Beine', [4], [
    ['Kniebeugen', 'Quadrizeps', 4, 6, 8, 180, 95, 2.5],
    ['Rumänisches Kreuzheben', 'Beinbeuger', 3, 8, 10, 150, 80, 2.5],
    ['Beinpresse', 'Quadrizeps', 3, 10, 12, 120, 160, 5],
    ['Wadenheben', 'Waden', 4, 12, 15, 60, 70, 1.25],
  ]],
]

export async function seedDemo() {
  if ((await db.planDays.count()) > 0) return
  const today = toDateKey(new Date())
  const round = (n: number) => Math.round(n / 2.5) * 2.5
  await db.transaction('rw', db.tables, async () => {
    for (const [order, [name, weekdays, list]] of PLAN.entries()) {
      const planDayId = newId()
      await db.planDays.add({ id: planDayId, name, weekdays, order })
      const items: (PlanExercise & { name: string; muscle: string; repMin: number; repMax: number; start: number; step: number })[] = []
      for (const [i, [exName, muscle, sets, repMin, repMax, restSec, start, step]] of list.entries()) {
        const exerciseId = newId()
        await db.exercises.add({ id: exerciseId, name: exName, muscleGroup: muscle })
        const item: PlanExercise = { id: newId(), planDayId, exerciseId, warmupSets: i < 2 && start > 0 ? 1 : 0, sets, restSec, order: i }
        await db.planExercises.add(item)
        items.push({ ...item, name: exName, muscle, repMin, repMax, start, step })
      }
      for (let ago = 42; ago >= 1; ago--) {
        const date = addDays(today, -ago)
        if (!weekdays.includes(weekdayOf(date))) continue
        const week = 6 - Math.floor(ago / 7)
        const start = new Date(`${date}T17:40:00`).getTime()
        const durationSec = 3300 + ((ago * 137 + order * 411) % 1500)
        const session: Session = { id: newId(), date, planDayId, planName: name, start, end: start + durationSec * 1000, durationSec, note: '' }
        await db.sessions.add(session)
        let t = start
        for (const x of items) {
          const top = round(x.start + week * x.step * 1.6)
          const values: [SetType, number, number][] = [
            ...Array.from({ length: x.warmupSets }, (): [SetType, number, number] => ['warmup', round(top * 0.5), 12]),
            ...Array.from({ length: x.sets }, (_, i): [SetType, number, number] => ['work', top, Math.max(x.repMin, x.repMax - i - ((ago + i) % 2))]),
          ]
          await db.setEntries.bulkAdd(values.map(([type, weight, reps], i): SetEntry => ({
            id: newId(), sessionId: session.id, exerciseId: x.exerciseId, exerciseName: x.name, muscleGroup: x.muscle,
            setNumber: i + 1, type, weight, reps, createdAt: (t += 180_000),
          })))
        }
      }
    }
  })
}
