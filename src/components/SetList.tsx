import type { SetEntry } from '../db/schema'
import { formatNumber } from '../logic/format'

/** Sätze einer Übung in einer Zeile, Aufwärmsätze mit blauem Punkt. */
export function SetList({ sets }: { sets: SetEntry[] }) {
  return (
    <span className="figures mt-2 flex flex-wrap gap-x-4 gap-y-1">
      {sets.map((s) => (
        <span key={s.id} className={s.type === 'warmup' ? 'text-muted' : 'font-bold'}>
          {s.type === 'warmup' && <><span aria-hidden className="mr-1.5 inline-block size-2 rounded-full bg-blue" /><span className="sr-only">Aufwärmsatz </span></>}
          {formatNumber(s.weight)} kg × {s.reps}
        </span>
      ))}
    </span>
  )
}
