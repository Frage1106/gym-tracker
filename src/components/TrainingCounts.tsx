import type { Session } from '../db/schema'
import { countByName } from '../logic/calendar'
import { formatDuration, plural } from '../logic/format'

/** Summe eines Zeitraums: wie viele Trainings, wie lange und welche wie oft. */
export function TrainingCounts({ sessions, empty }: { sessions: Session[]; empty: string }) {
  if (sessions.length === 0) return <p className="mt-5 text-muted">{empty}</p>
  const totalSec = sessions.reduce((sum, s) => sum + (s.durationSec ?? 0), 0)
  return (
    <section className="figures mt-5">
      <h2 className="flex justify-between gap-4 text-lg font-bold">
        <span>{plural(sessions.length, 'Training', 'Trainings')}</span>
        {totalSec > 0 && <span className="text-right">{formatDuration(totalSec)}{sessions.some((s) => s.durationSec === null) && ' erfasst'}</span>}
      </h2>
      <p className="mt-1 flex flex-wrap gap-x-4 text-muted">
        {countByName(sessions.map((s) => s.planName)).map(({ name, count }) => <span key={name} className="break-words">{name} {count}</span>)}
      </p>
    </section>
  )
}
