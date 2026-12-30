import { useLiveQuery } from 'dexie-react-hooks'
import { exerciseHistory } from '../db/actions'
import { formatDate, formatLong, type DateKey } from '../logic/date'
import { formatNumber } from '../logic/format'
import { topSet, volume } from '../logic/sets'
import { SetList } from './SetList'
import { ButtonRouterLink, Sheet } from './ui'
import { WeightChart } from './WeightChart'

/** Blick zurück während des Trainings, ohne die Einheit zu verlassen: Gewichtsverlauf, Bestwerte und letzte Einheiten. */
export function ExerciseInfoSheet({ exercise, date, onClose }: { exercise: { id: string; name: string } | null; date: DateKey; onClose: () => void }) {
  return (
    <Sheet open={exercise !== null} onClose={onClose} title={exercise?.name ?? ''}>
      {exercise && <Content key={exercise.id} id={exercise.id} date={date} />}
    </Sheet>
  )
}

function Content({ id, date }: { id: string; date: DateKey }) {
  const units = useLiveQuery(() => exerciseHistory(id), [id])
  if (!units) return <div className="min-h-80" />
  const tops = units.flatMap(({ session, sets }) => {
    const best = topSet(sets)
    return best ? [{ date: session.date, weight: best.weight, reps: best.reps, volume: volume(sets) }] : []
  })
  const heaviest = tops.reduce<(typeof tops)[number] | null>((a, b) => (a && (a.weight > b.weight || (a.weight === b.weight && a.reps >= b.reps)) ? a : b), null)
  const most = tops.reduce<(typeof tops)[number] | null>((a, b) => (a && a.volume >= b.volume ? a : b), null)
  const earlier = units.filter((u) => u.session.date < date).slice(-4).reverse()
  if (tops.length === 0 && earlier.length === 0) return <p className="text-muted">Zu dieser Übung gibt es noch keine früheren Sätze.</p>

  return (
    <>
      {tops.length > 0 && <WeightChart points={tops} />}
      {heaviest && most && (
        <dl className="mt-5 space-y-2">
          <Best label="Schwerster Satz" value={`${formatNumber(heaviest.weight)} kg × ${heaviest.reps}`} date={heaviest.date} />
          <Best label="Meistes Gewicht" value={`${formatNumber(Math.round(most.volume))} kg`} date={most.date} />
        </dl>
      )}
      {earlier.length > 0 && (
        <>
          <h3 className="mt-7 mb-2 text-lg font-bold">Letzte Einheiten</h3>
          <ul className="space-y-4">
            {earlier.map(({ session, sets }) => (
              <li key={session.id}>
                <span className="text-muted">{formatLong(session.date)} {session.date.slice(0, 4)}, {session.planName}</span>
                <SetList sets={sets} />
              </li>
            ))}
          </ul>
        </>
      )}
      <ButtonRouterLink to={`/uebung/${id}`} className="mt-6 w-full">Alle Einheiten ansehen</ButtonRouterLink>
    </>
  )
}

function Best({ label, value, date }: { label: string; value: string; date: DateKey }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="min-w-0">{label} <span className="text-muted">am {formatDate(date)}</span></dt>
      <dd className="figures shrink-0 text-lg font-bold">{value}</dd>
    </div>
  )
}
