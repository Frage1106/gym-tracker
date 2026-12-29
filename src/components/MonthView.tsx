import { useLiveQuery } from 'dexie-react-hooks'
import { planDaysSorted } from '../db/actions'
import { db } from '../db/schema'
import { monthStart, monthWeeks } from '../logic/calendar'
import { addDays, formatLong, formatMonth, fromDateKey, mondayOf, WEEKDAYS_SHORT, type DateKey } from '../logic/date'
import { dayStatus } from '../logic/week'
import { PeriodHeader } from './PeriodHeader'
import { TrainingCounts } from './TrainingCounts'
import { useDayOpener } from './useDayOpener'

async function load(first: DateKey) {
  const sessions = await db.sessions.where('date').between(first, monthStart(first, 1), true, false).toArray()
  return { sessions, planDays: await planDaysSorted() }
}

const GRID = 'grid grid-cols-[1.75rem_repeat(7,minmax(0,1fr))] gap-1'

export function MonthView({ today, date: shown, onDate }: { today: DateKey; date: DateKey; onDate: (date: DateKey) => void }) {
  const first = monthStart(shown)
  const data = useLiveQuery(() => load(first), [first])
  const { openDay, chooser } = useDayOpener(today, data?.sessions ?? [], data?.planDays ?? [])

  return (
    <>
      <PeriodHeader
        title={formatMonth(first)}
        previousLabel="Vorheriger Monat"
        onPrevious={() => onDate(monthStart(first, -1))}
        nextLabel="Nächster Monat"
        onNext={first === monthStart(today) ? null : () => onDate(monthStart(first, 1))}
      />
      <div aria-hidden className={`${GRID} mb-1 text-center text-sm font-semibold text-muted`}>
        <span>KW</span>
        {WEEKDAYS_SHORT.map((d) => <span key={d}>{d}</span>)}
      </div>
      <div className="space-y-1">
        {monthWeeks(first).map(({ week, days }) => (
          <div key={week} className={GRID}>
            <span className="figures grid place-items-center text-sm text-muted"><span className="sr-only">Kalenderwoche </span>{week}</span>
            {days.map((date, i) => {
              if (!date) return <span key={i} />
              const own = data?.sessions.filter((s) => s.date === date) ?? []
              const status = own.length > 0 ? dayStatus(date, today, own, []) : 'rest'
              const color = { done: 'bg-green text-on-green', running: 'bg-yellow text-ink', started: 'bg-yellow text-ink' }[status as string] ?? 'bg-mat text-muted'
              return (
                <button
                  key={date}
                  type="button"
                  disabled={date > today}
                  onClick={() => openDay(date, date >= mondayOf(today))}
                  aria-current={date === today ? 'date' : undefined}
                  aria-label={`${formatLong(date)}: ${own.map((s) => s.planName).join(', ') || 'kein Training'}`}
                  className={`press flex h-15 flex-col items-stretch overflow-hidden rounded-lg px-0.5 pt-1 text-center disabled:opacity-45 aria-[current=date]:outline-2 aria-[current=date]:outline-offset-1 aria-[current=date]:outline-chalk ${color}`}
                >
                  <span className="figures text-[0.9375rem] leading-tight font-bold">{fromDateKey(date).getDate()}</span>
                  {own.length === 1 && <span className="tight-label line-clamp-2 text-xs leading-[1.1] font-semibold break-words">{own[0]!.planName}</span>}
                  {own.length > 1 && own.slice(0, 2).map((s) => (
                    <span key={s.id} className="tight-label overflow-hidden text-xs leading-[1.1] font-semibold whitespace-nowrap">{s.planName}</span>
                  ))}
                </button>
              )
            })}
          </div>
        ))}
      </div>
      {data && <TrainingCounts sessions={data.sessions} empty={addDays(monthStart(first, 1), -1) < today ? 'In diesem Monat gibt es keine Trainings.' : 'In diesem Monat gibt es noch keine Trainings.'} />}
      {chooser}
    </>
  )
}
