import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarDays, ChartColumn, ChevronRight, ClipboardList, Dumbbell, Settings } from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { findRunning } from '../db/actions'
import { formatClock } from '../logic/format'
import { useElapsed, useShownDay } from './hooks'

const TABS = [
  { to: '/', label: 'Heute', Icon: Dumbbell },
  { to: '/plan', label: 'Plan', Icon: ClipboardList },
  { to: '/kalender', label: 'Kalender', Icon: CalendarDays },
  { to: '/statistiken', label: 'Statistiken', Icon: ChartColumn },
  { to: '/einstellungen', label: 'Einstellungen', Icon: Settings },
]

export function BottomDock() {
  const running = useLiveQuery(findRunning)
  const elapsed = useElapsed(running?.start ?? null)
  const { day } = useShownDay()
  // Auf „Heute“ zeigt die Karte des Trainings die Uhr schon groß an.
  const shownOnPage = useLocation().pathname === '/' && running?.date === day
  return (
    <div className="bottom-dock fixed inset-x-0 bottom-0 z-10 border-t border-line/70 bg-floor">
      <div className="mx-auto max-w-[30rem]">
        {running && !shownOnPage && (
          <Link
            to={`/training/${running.date}/${running.planDayId}`}
            className="press flex min-h-13 items-center gap-3 bg-yellow px-4 font-bold text-ink"
          >
            <span className="min-w-0 flex-1 truncate">{running.planName} läuft</span>
            <span className="figures text-xl">{formatClock(elapsed)}</span>
            <ChevronRight aria-hidden size={22} />
          </Link>
        )}
        <nav aria-label="Bereiche" className="pb-safe flex pt-1">
          {TABS.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className="press flex min-h-14 min-w-12 flex-auto flex-col items-center justify-center gap-1 rounded-xl text-[0.8125rem] font-semibold [font-stretch:88%] text-muted aria-[current=page]:text-accent"
            >
              <Icon aria-hidden size={24} />
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  )
}
