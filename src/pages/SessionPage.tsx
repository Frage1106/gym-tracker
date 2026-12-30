import { useLiveQuery } from 'dexie-react-hooks'
import { Navigate, useParams } from 'react-router-dom'
import { useToday } from '../components/hooks'
import { SessionView } from '../components/SessionView'
import { BackHeader, Page } from '../components/ui'
import { db } from '../db/schema'
import { groupByExercise } from '../logic/sets'
import { isRunning, isTimerPending } from '../logic/week'

async function load(id: string) {
  const session = (await db.sessions.get(id)) ?? null
  const sets = await db.setEntries.where('sessionId').equals(id).toArray()
  return {
    session,
    items: groupByExercise(sets).map((g) => ({ exercise: { id: g.exerciseId, name: g.name }, target: null, logged: g.sets, previous: [] })),
    planExists: session ? (await db.planDays.get(session.planDayId)) !== undefined : false,
  }
}

/** Frühere Einheit ansehen und korrigieren. */
export function SessionPage() {
  const { id = '' } = useParams()
  const today = useToday()
  const data = useLiveQuery(() => load(id), [id])
  if (!data) return <Page>{null}</Page>
  const { session } = data
  if (!session) {
    return (
      <Page>
        <BackHeader title="Einheit nicht gefunden" fallback="/kalender" />
        <p className="text-muted">Sie wurde wahrscheinlich gelöscht.</p>
      </Page>
    )
  }
  const { date, planDayId, planName } = session
  if (isRunning(session) || isTimerPending(session, today)) return <Navigate to={`/training/${date}/${planDayId}`} replace />
  return <SessionView key={id} {...data} name={planName} at={{ date, planDayId, sessionId: id }} past />
}
