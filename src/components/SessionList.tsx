import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Session, SetEntry } from '../db/schema'
import { formatRelative, type DateKey } from '../logic/date'
import { formatDuration, plural } from '../logic/format'
import { workSetCount } from '../logic/sets'
import { isRunning } from '../logic/week'
import { List } from './ui'

export function sessionSummary(session: Session, sets: SetEntry[]): string {
  const time = isRunning(session) ? 'läuft gerade' : session.durationSec !== null ? formatDuration(session.durationSec) : 'ohne Zeit'
  return `${time}, ${plural(workSetCount(sets), 'Arbeitssatz', 'Arbeitssätze')}`
}

export function SessionList({ today, sessions, sets }: { today: DateKey; sessions: Session[]; sets: SetEntry[] }) {
  return (
    <List>
      {sessions.map((s) => (
        <li key={s.id}>
          <Link to={`/einheit/${s.id}`} className="press flex min-h-16 items-center gap-3 px-4 py-3">
            <span className="min-w-0 flex-1">
              <span className="block text-muted">{formatRelative(s.date, today)}</span>
              <span className="block text-lg font-bold break-words">{s.planName}</span>
              <span className="block">{sessionSummary(s, sets.filter((x) => x.sessionId === s.id))}</span>
            </span>
            <ChevronRight aria-hidden size={22} className="shrink-0 text-muted" />
          </Link>
        </li>
      ))}
    </List>
  )
}
