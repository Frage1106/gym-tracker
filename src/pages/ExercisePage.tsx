import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useParams } from 'react-router-dom'
import { WeightChart } from '../components/WeightChart'
import { BackHeader, Page, SectionTitle } from '../components/ui'
import { db, type Session } from '../db/schema'
import { formatLong, fromDateKey } from '../logic/date'
import { formatNumber } from '../logic/format'
import { groupBy } from '../logic/group'
import { sortSets, topSet } from '../logic/sets'

async function load(id: string) {
  const exercise = (await db.exercises.get(id)) ?? null
  const sets = await db.setEntries.where('exerciseId').equals(id).toArray()
  const bySession = groupBy(sets, (s) => s.sessionId)
  const sessions = (await db.sessions.bulkGet([...bySession.keys()])).filter((s): s is Session => s !== undefined)
  return {
    exercise,
    units: sessions
      .map((session) => ({ session, sets: sortSets(bySession.get(session.id)!) }))
      .sort((a, b) => a.session.date.localeCompare(b.session.date)),
  }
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
                  <span className="figures mt-2 flex flex-wrap gap-x-4 gap-y-1">
                    {sets.map((s) => (
                      <span key={s.id} className={s.type === 'warmup' ? 'text-muted' : 'font-bold'}>
                        {s.type === 'warmup' && <><span aria-hidden className="mr-1.5 inline-block size-2 rounded-full bg-blue" /><span className="sr-only">Aufwärmsatz </span></>}
                        {formatNumber(s.weight)} kg × {s.reps}
                      </span>
                    ))}
                  </span>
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
