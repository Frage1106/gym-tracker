import { useLiveQuery } from 'dexie-react-hooks'
import { useParams } from 'react-router-dom'
import { SessionView, type SessionItem } from '../components/SessionView'
import { BackHeader, Page } from '../components/ui'
import { findSession, plannedExercises, previousSets } from '../db/actions'
import { db } from '../db/schema'
import { isDateKey, type DateKey } from '../logic/date'
import { groupByExercise } from '../logic/sets'

async function load(date: DateKey, planDayId: string) {
  const plan = await db.planDays.get(planDayId)
  const session = (await findSession(date, planDayId)) ?? null
  const groups = groupByExercise(session ? await db.setEntries.where('sessionId').equals(session.id).toArray() : [])
  const planned = await plannedExercises(planDayId)
  const base: Omit<SessionItem, 'previous'>[] = [
    ...planned.map((p) => ({ exercise: p.exercise, target: p, logged: groups.find((g) => g.exerciseId === p.exerciseId)?.sets ?? [] })),
    ...groups
      .filter((g) => !planned.some((p) => p.exerciseId === g.exerciseId))
      .map((g) => ({ exercise: { id: g.exerciseId, name: g.name }, target: null, logged: g.sets })),
  ]
  const items: SessionItem[] = await Promise.all(
    base.map(async (b) => ({ ...b, previous: (await previousSets(b.exercise.id, planDayId, date))?.sets ?? [] })),
  )
  return { name: session?.planName ?? plan?.name ?? null, session, items, planExists: plan !== undefined }
}

/** Training starten, Sätze eintragen oder einen vergangenen Tag nachtragen. */
export function WorkoutPage() {
  const { date = '', planDayId = '' } = useParams()
  const data = useLiveQuery(async () => (isDateKey(date) ? load(date, planDayId) : null), [date, planDayId])
  if (data === undefined) return <Page>{null}</Page>
  if (!data?.name) {
    return (
      <Page>
        <BackHeader title="Training nicht gefunden" fallback="/" />
        <p className="text-muted">Dieses Training wurde aus dem Plan gelöscht. Frühere Einheiten findest du im Kalender.</p>
      </Page>
    )
  }
  return <SessionView key={`${date}/${planDayId}`} {...data} name={data.name} at={{ date, planDayId }} past={false} />
}
