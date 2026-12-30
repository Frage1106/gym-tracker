import { useLiveQuery } from 'dexie-react-hooks'
import type { ReactNode } from 'react'
import { db } from '../db/schema'
import { monthWeeks, yearMonths } from '../logic/calendar'
import { MONTHS, type DateKey } from '../logic/date'
import { plural } from '../logic/format'
import { PeriodHeader } from './PeriodHeader'
import { TrainingCounts } from './TrainingCounts'

export function YearView({ today, date: shown, onDate, onMonth, tabs }: {
  today: DateKey
  date: DateKey
  onDate: (date: DateKey) => void
  onMonth: (month: DateKey) => void
  tabs: ReactNode
}) {
  const year = Number(shown.slice(0, 4))
  const sessions = useLiveQuery(() => db.sessions.where('date').between(`${year}-01-01`, `${year}-12-31`, true, true).toArray(), [year])
  const trained = new Set(sessions?.map((s) => s.date))

  return (
    <>
      <PeriodHeader
        page="Kalender"
        title={String(year)}
        tabs={tabs}
        paging={{
          previousLabel: 'Vorheriges Jahr',
          onPrevious: () => onDate(`${year - 1}-01-01`),
          nextLabel: 'Nächstes Jahr',
          onNext: String(year) >= today.slice(0, 4) ? null : () => onDate(`${year + 1}-01-01`),
        }}
      />
      <div className="-mx-4 grid grid-cols-3 gap-y-1">
        {yearMonths(shown).map((month, i) => {
          const count = sessions?.filter((s) => s.date.startsWith(month.slice(0, 7))).length ?? 0
          return (
            <button
              key={month}
              type="button"
              disabled={month > today}
              onClick={() => onMonth(month)}
              aria-label={`${MONTHS[i]}: ${plural(count, 'Training', 'Trainings')}`}
              className={`press flex flex-col rounded-[1.125rem] px-3 pt-2 pb-3 text-left disabled:opacity-45 min-[380px]:px-4 ${month.slice(0, 7) === today.slice(0, 7) ? 'stage' : ''}`}
            >
              <span className="mb-1.5 flex items-baseline justify-between text-[1.0625rem] font-bold">
                {MONTHS[i]!.slice(0, 3)}
                {count > 0 && <span className="figures font-medium text-muted">{count}</span>}
              </span>
              <span aria-hidden className="space-y-0.5">
                {monthWeeks(month).map(({ week, days }) => (
                  <span key={week} className="grid grid-cols-7 gap-0.5">
                    {days.map((d, j) => (
                      <span
                        key={j}
                        className={`aspect-square rounded-full ${!d ? '' : trained.has(d) ? 'bg-green' : 'scale-50 bg-line'} ${d === today ? 'outline-2 outline-offset-1 outline-chalk' : ''}`}
                      />
                    ))}
                  </span>
                ))}
              </span>
            </button>
          )
        })}
      </div>
      {sessions && <TrainingCounts sessions={sessions} empty={`${year} gibt es keine Trainings.`} />}
    </>
  )
}
