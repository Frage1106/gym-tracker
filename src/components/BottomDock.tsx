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
  // „Heute“ zeigt die Uhr des Trainings schon groß an.
  const shownOnPage = useLocation().pathname === '/' && running?.date === day
  return (
    <div className="bottom-dock fixed inset-x-0 bottom-0 z-10 glass">
      <div className="mx-auto max-w-[30rem]">
        {running && !shownOnPage && (
          <Link
            to={`/training/${running.date}/${running.planDayId}`}
            className="press-row flex min-h-13 items-center gap-3 overflow-hidden bg-key px-6 text-[1.0625rem] font-bold text-on-key"
          >
            <span className="min-w-0 flex-1 truncate">{running.planName} läuft</span>
            <span className="figures text-xl">{formatClock(elapsed)}</span>
            <ChevronRight aria-hidden size={22} className="-mr-1.5" />
          </Link>
        )}
        <nav aria-label="Bereiche" className="pb-safe flex px-1.5 pt-1.5">
          {TABS.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className="press flex min-h-13 min-w-13 flex-auto flex-col items-center justify-center gap-1 rounded-full text-[0.8125rem] leading-tight font-medium text-muted aria-[current=page]:font-bold aria-[current=page]:text-chalk"
            >
              <Icon aria-hidden size={23} />
              {/* Die fette Schrift hat ihren Platz schon, damit beim Wechseln nichts rückt. */}
              <span data-label={label} className="grid justify-items-center after:invisible after:h-0 after:overflow-hidden after:font-bold after:content-[attr(data-label)/'']">{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  )
}
