import { useLiveQuery } from 'dexie-react-hooks'
import { exerciseHistory } from '../db/actions'
import { formatDate, formatLong, type DateKey } from '../logic/date'
import { formatNumber } from '../logic/format'
import { topSet, volume } from '../logic/sets'
import type { InfoKind } from './ExerciseCard'
import { SetList } from './SetList'
import { ButtonRouterLink, Sheet } from './ui'
import { WeightChart } from './WeightChart'

const TITLE: Record<InfoKind, string> = { last: 'Letzte Einheiten', chart: 'Gewichtsverlauf', best: 'Bestwerte' }

/** Blick zurück während des Trainings, ohne die Einheit zu verlassen. */
export function ExerciseInfoSheet({ info, date, onClose }: { info: { id: string; name: string; kind: InfoKind } | null; date: DateKey; onClose: () => void }) {
  return (
    <Sheet open={info !== null} onClose={onClose} title={info ? TITLE[info.kind] : ''}>
      {info && <Content key={info.id + info.kind} {...info} date={date} />}
    </Sheet>
  )
}

function Content({ id, name, kind, date }: { id: string; name: string; kind: InfoKind; date: DateKey }) {
  const units = useLiveQuery(() => exerciseHistory(id), [id])
  if (!units) return <p className="min-h-40 text-muted">{name}</p>
  const tops = units.flatMap(({ session, sets }) => {
    const best = topSet(sets)
    return best ? [{ date: session.date, weight: best.weight, reps: best.reps, volume: volume(sets) }] : []
  })
  const heaviest = tops.reduce<(typeof tops)[number] | null>((a, b) => (a && (a.weight > b.weight || (a.weight === b.weight && a.reps >= b.reps)) ? a : b), null)
  const most = tops.reduce<(typeof tops)[number] | null>((a, b) => (a && a.volume >= b.volume ? a : b), null)
  const earlier = units.filter((u) => u.session.date < date).slice(-4).reverse()

  return (
    <>
      <p className="-mt-2 mb-4 text-lg font-semibold break-words">{name}</p>
      {kind === 'last' && (earlier.length === 0 ? <None /> : (
        <ul className="divide-y divide-line/70">
          {earlier.map(({ session, sets }) => (
            <li key={session.id} className="py-3 first:pt-0">
              <span className="block font-bold">{formatLong(session.date)} {session.date.slice(0, 4)}</span>
              <span className="block text-muted">{session.planName}</span>
              <SetList sets={sets} />
            </li>
          ))}
        </ul>
      ))}
      {kind === 'chart' && (tops.length === 0 ? <None /> : <WeightChart points={tops} />)}
      {kind === 'best' && (!heaviest || !most ? <None /> : (
        <dl className="space-y-4">
          <Best label="Schwerster Arbeitssatz" value={`${formatNumber(heaviest.weight)} kg × ${heaviest.reps}`} date={heaviest.date} />
          <Best label="Meistes Volumen in einer Einheit" value={`${formatNumber(Math.round(most.volume))} kg`} date={most.date} />
        </dl>
      ))}
      <ButtonRouterLink to={`/uebung/${id}`} className="mt-5 w-full">Alle Einheiten ansehen</ButtonRouterLink>
    </>
  )
}

const None = () => <p className="text-muted">Zu dieser Übung gibt es noch keine früheren Sätze.</p>

function Best({ label, value, date }: { label: string; value: string; date: DateKey }) {
  return (
    <div>
      <dt className="text-muted">{label} am {formatDate(date)}</dt>
      <dd className="figures text-[2rem] leading-tight font-bold">{value}</dd>
    </div>
  )
}
