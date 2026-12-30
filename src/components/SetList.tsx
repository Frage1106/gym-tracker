import type { SetEntry } from '../db/schema'
import { formatNumber } from '../logic/format'

/** Sätze einer Übung in einer Zeile, die Aufwärmsätze in einer eigenen darüber. */
export function SetList({ sets }: { sets: SetEntry[] }) {
  const line = (own: SetEntry[]) => own.map((s) => <span key={s.id}>{formatNumber(s.weight)} kg × {s.reps}</span>)
  const [warmups, work] = [sets.filter((s) => s.type === 'warmup'), sets.filter((s) => s.type === 'work')]
  return (
    <span className="figures mt-1 block text-[1.0625rem]">
      {warmups.length > 0 && <span className="flex flex-wrap gap-x-4 text-muted"><span>Aufwärmen</span>{line(warmups)}</span>}
      {work.length > 0 && <span className="flex flex-wrap gap-x-4 font-semibold">{line(work)}</span>}
    </span>
  )
}
