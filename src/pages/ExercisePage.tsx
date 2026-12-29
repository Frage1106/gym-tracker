import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useParams } from 'react-router-dom'
import { SetList } from '../components/SetList'
import { WeightChart } from '../components/WeightChart'
import { BackHeader, Page, SectionTitle } from '../components/ui'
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
  if (!data.exercise) return <Page><BackHeader title="Übung nicht gefunden" fallback="/verlauf" /></Page>
  const points = data.units.flatMap(({ session, sets }) => {
    const best = topSet(sets)
    return best ? [{ date: session.date, weight: best.weight, reps: best.reps }] : []
  })
  return (
    <Page>
      <BackHeader title={data.exercise.name} subtitle={data.exercise.muscleGroup} fallback="/verlauf?ansicht=uebungen" />
      {points.length > 0 && <WeightChart key={points.length} points={points} />}
      {data.units.length === 0 ? (
        <p className="text-muted">Zu dieser Übung gibt es noch keine Sätze.</p>
      ) : (
        <>
          <SectionTitle>Alle Einheiten</SectionTitle>
          <ul className="space-y-3">
            {data.units.toReversed().map(({ session, sets }) => (
              <li key={session.id}>
                <Link to={`/einheit/${session.id}`} className="press block rounded-2xl bg-mat px-4 py-3">
                  <span className="block font-bold">{formatLong(session.date)} {fromDateKey(session.date).getFullYear()}</span>
                  <span className="block text-muted">{session.planName}</span>
                  <SetList sets={sets} />
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-3 flex items-center gap-2 px-1 text-muted">
            <span aria-hidden className="size-2 rounded-full bg-blue" /> Aufwärmsatz
          </p>
        </>
      )}
    </Page>
  )
}
