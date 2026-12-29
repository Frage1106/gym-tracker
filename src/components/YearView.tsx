import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/schema'
import { monthWeeks, yearMonths } from '../logic/calendar'
import { MONTHS, type DateKey } from '../logic/date'
import { plural } from '../logic/format'
import { PeriodHeader } from './PeriodHeader'
import { TrainingCounts } from './TrainingCounts'

export function YearView({ today, date: shown, onDate, onMonth }: {
  today: DateKey
  date: DateKey
  onDate: (date: DateKey) => void
  onMonth: (month: DateKey) => void
}) {
  const year = Number(shown.slice(0, 4))
  const sessions = useLiveQuery(() => db.sessions.where('date').between(`${year}-01-01`, `${year}-12-31`, true, true).toArray(), [year])
  const trained = new Set(sessions?.map((s) => s.date))

  return (
    <>
      <PeriodHeader
        title={String(year)}
        previousLabel="Vorheriges Jahr"
        onPrevious={() => onDate(`${year - 1}-01-01`)}
        nextLabel="Nächstes Jahr"
        onNext={String(year) >= today.slice(0, 4) ? null : () => onDate(`${year + 1}-01-01`)}
      />
      <div className="grid grid-cols-3 gap-2">
        {yearMonths(shown).map((month, i) => {
          const count = sessions?.filter((s) => s.date.startsWith(month.slice(0, 7))).length ?? 0
          return (
            <button
              key={month}
              type="button"
              disabled={month > today}
              onClick={() => onMonth(month)}
              aria-label={`${MONTHS[i]}: ${plural(count, 'Training', 'Trainings')}`}
              className="press flex flex-col rounded-xl bg-mat p-2.5 text-left disabled:opacity-45"
            >
              <span className="mb-2 flex items-baseline justify-between font-bold">
                {MONTHS[i]!.slice(0, 3)}
                {count > 0 && <span className="figures text-muted">{count}</span>}
              </span>
              <span aria-hidden className="space-y-0.5">
                {monthWeeks(month).map(({ week, days }) => (
                  <span key={week} className="grid grid-cols-7 gap-0.5">
                    {days.map((d, j) => (
                      <span
                        key={j}
                        className={`aspect-square rounded-[3px] ${!d ? '' : trained.has(d) ? 'bg-green' : 'bg-raised'} ${d === today ? 'outline-2 outline-chalk' : ''}`}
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
