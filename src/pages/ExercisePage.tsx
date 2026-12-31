import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useParams } from 'react-router-dom'
import { SetList } from '../components/SetList'
import { WeightChart } from '../components/WeightChart'
import { BackHeader, Page, SectionTitle, Stage } from '../components/ui'
import { exerciseHistory } from '../db/actions'
import { db } from '../db/schema'
import { formatLong, fromDateKey } from '../logic/date'
import { topSet } from '../logic/sets'

async function load(id: string) {
  return { exercise: (await db.exercises.get(id)) ?? null, units: await exerciseHistory(id) }
}

export function ExercisePage() {
  const { id = '' } = useParams()
  const data = useLiveQuery(() => load(id), [id])
  if (!data) return <Page>{null}</Page>
  if (!data.exercise) return <Page><BackHeader title="Übung nicht gefunden" fallback="/statistiken" /></Page>
  const points = data.units.flatMap(({ session, sets }) => {
    const best = topSet(sets)
    return best ? [{ date: session.date, weight: best.weight, reps: best.reps }] : []
  })
  return (
    <Page>
      <BackHeader title={data.exercise.name} subtitle={data.exercise.muscleGroup} fallback="/statistiken" />
      {points.length > 0 && <Stage className="px-4 pt-3.5 pb-3"><WeightChart key={points.length} points={points} /></Stage>}
      {data.units.length === 0 ? (
        <p className="text-muted">Zu dieser Übung gibt es noch keine Sätze.</p>
      ) : (
        <>
          <SectionTitle>Alle Einheiten</SectionTitle>
          <ul>
            {data.units.toReversed().map(({ session, sets }) => (
              <li key={session.id}>
                <Link to={`/einheit/${session.id}`} className="press-row block py-2.5">
                  <span className="text-muted">{formatLong(session.date)} {fromDateKey(session.date).getFullYear()}, {session.planName}</span>
                  <SetList sets={sets} />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Page>
  )
}
