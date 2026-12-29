import type { Session } from '../db/schema'
import { countByName } from '../logic/calendar'
import { formatDuration, plural } from '../logic/format'
import { List } from './ui'

/** Summe eines Zeitraums: wie viele Trainings, wie lange und welche wie oft. */
export function TrainingCounts({ sessions, empty }: { sessions: Session[]; empty: string }) {
  if (sessions.length === 0) return <p className="mt-6 text-muted">{empty}</p>
  const totalSec = sessions.reduce((sum, s) => sum + (s.durationSec ?? 0), 0)
  const allTimed = sessions.every((s) => s.durationSec !== null)
  return (
    <section className="mt-7">
      <h2 className="mb-3 text-lg font-bold">
        {plural(sessions.length, 'Training', 'Trainings')}{totalSec > 0 && (allTimed ? `, zusammen ${formatDuration(totalSec)}` : `, ${formatDuration(totalSec)} erfasst`)}
      </h2>
      <List>
        {countByName(sessions.map((s) => s.planName)).map(({ name, count }) => (
          <li key={name} className="flex min-h-12 items-center justify-between gap-4 px-4 py-2">
            <span className="min-w-0 break-words">{name}</span>
            <span className="figures shrink-0 text-lg font-bold">{count}×</span>
          </li>
        ))}
      </List>
    </section>
  )
}
