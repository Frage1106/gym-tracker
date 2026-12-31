import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { planDaysSorted } from '../db/actions'
import { db, type PlanDay, type Session, type SetEntry } from '../db/schema'
import { monthStart, monthWeeks } from '../logic/calendar'
import { addDays, formatLong, formatMonth, mondayOf, WEEKDAYS_SHORT, type DateKey } from '../logic/date'
import { sessionSummary } from '../logic/summary'
import { dayStatus, isRunning, isTimerPending, plannedFor } from '../logic/week'
import { DayCircle, STATUS_TEXT } from './DayCircle'
import { PeriodHeader } from './PeriodHeader'
import { TrainingCounts } from './TrainingCounts'
import { Stage } from './ui'
import { useDayOpener } from './useDayOpener'

async function load(first: DateKey) {
  const sessions = await db.sessions.where('date').between(first, monthStart(first, 1), true, false).toArray()
  const sets = await db.setEntries.where('sessionId').anyOf(sessions.map((s) => s.id)).toArray()
  return { sessions, sets, planDays: await planDaysSorted() }
}

const GRID = '-mx-4 grid grid-cols-[1.875rem_repeat(7,minmax(0,1fr))]'

export function MonthView({ today, date: selected, onDate, tabs }: { today: DateKey; date: DateKey; onDate: (date: DateKey) => void; tabs: ReactNode }) {
  const first = monthStart(selected)
  const data = useLiveQuery(() => load(first), [first])
  const { openDay, chooser } = useDayOpener(today, data?.sessions ?? [], data?.planDays ?? [])
  const lastPlanned = addDays(mondayOf(today), 6)
  const own = (date: DateKey) => data?.sessions.filter((s) => s.date === date) ?? []

  return (
    <>
      <PeriodHeader
        page="Kalender"
        title={formatMonth(first)}
        tabs={tabs}
        paging={{
          previousLabel: 'Vorheriger Monat',
          onPrevious: () => onDate(monthStart(first, -1)),
          nextLabel: 'Nächster Monat',
          onNext: first >= monthStart(today) ? null : () => onDate(monthStart(first, 1)),
        }}
      />
      <div aria-hidden className={`${GRID} mb-1 text-center text-sm text-muted`}>
        <span>KW</span>
        {WEEKDAYS_SHORT.map((d) => <span key={d}>{d}</span>)}
      </div>
      {monthWeeks(first).map(({ week, days }) => (
        <Fragment key={week}>
          <div className={GRID}>
            <span className="figures pt-3.5 text-center text-[0.8125rem] text-muted"><span className="sr-only">Kalenderwoche </span>{week}</span>
            {days.map((date, i) => {
              if (!date) return <span key={i} />
              const sessions = own(date)
              const status = date <= lastPlanned ? dayStatus(date, today, sessions, data?.planDays ?? []) : 'rest'
              const names = sessions.length > 0 ? sessions.map((s) => s.planName) : status === 'rest' ? [] : [plannedFor(date, data?.planDays ?? [])!.name]
              const shown = date === selected
              return (
                <button
                  key={date}
                  type="button"
                  disabled={date > lastPlanned}
                  onClick={() => onDate(date)}
                  aria-pressed={shown}
                  aria-current={date === today ? 'date' : undefined}
                  aria-label={`${date === today ? 'Heute, ' : ''}${formatLong(date)}: ${names.length > 0 ? `${names.join(', ')} ${STATUS_TEXT[status]}` : STATUS_TEXT.rest}`}
                  data-edge={i === 6 ? 'last' : undefined}
                  className={`flex h-16 min-w-0 flex-col items-center gap-px pt-1.5 [--curve:0.625rem] ${shown ? 'stage stage-tab' : status === 'rest' ? 'text-muted' : ''}`}
                >
                  <DayCircle date={date} status={status} />
                  {names[0] && (
                    <span className={`max-w-full overflow-hidden px-px text-[0.8125rem] leading-tight font-medium whitespace-nowrap ${names[0].length > 6 || names.length > 1 ? 'tight-label' : ''}`}>
                      {names[0]}{names.length > 1 && ` +${names.length - 1}`}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
          {data && days.includes(selected) && (
            <Stage className={`-mt-px mb-2 px-4 ${days[6] === selected ? 'rounded-tr-none' : ''}`}>
              <DayDetail date={selected} today={today} sessions={own(selected)} sets={data.sets} planDays={data.planDays} onOpen={openDay} />
            </Stage>
          )}
        </Fragment>
      ))}
      {data && <TrainingCounts sessions={data.sessions} empty={addDays(monthStart(first, 1), -1) < today ? 'In diesem Monat gibt es keine Trainings.' : 'In diesem Monat gibt es noch keine Trainings.'} />}
      {chooser}
    </>
  )
}

const DETAIL = 'press-row flex min-h-18 w-full items-center justify-between gap-3 py-3 text-left'

/** Der gewählte Tag direkt unter seiner Woche: was war oder was geplant ist, ein Tipp führt hinein. */
function DayDetail({ date, today, sessions, sets, planDays, onOpen }: {
  date: DateKey
  today: DateKey
  sessions: Session[]
  sets: SetEntry[]
  planDays: PlanDay[]
  onOpen: (date: DateKey, usePlan?: boolean) => void
}) {
  const inside = (name: string, fact: string, action?: string) => (
    <>
      <span className="min-w-0">
        <span className="block text-[1.3125rem] leading-tight font-bold break-words">{name}</span>
        <span className="figures mt-0.5 block text-muted">{fact}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1">{action}<ChevronRight aria-hidden size={20} className="-mr-1.5" /></span>
    </>
  )
  if (sessions.length > 0) {
    return sessions.map((s) => (
      <Link key={s.id} to={isRunning(s) || isTimerPending(s, today) ? `/training/${date}/${s.planDayId}` : `/einheit/${s.id}`} className={DETAIL}>
        {inside(s.planName, sessionSummary(s, sets.filter((x) => x.sessionId === s.id)))}
      </Link>
    ))
  }
  const status = dayStatus(date, today, [], planDays)
  if (status !== 'rest') {
    return <button type="button" onClick={() => onOpen(date)} className={DETAIL}>{inside(plannedFor(date, planDays)!.name, formatLong(date), status === 'missed' ? 'Nachtragen' : 'Geplant')}</button>
  }
  return <button type="button" onClick={() => onOpen(date, false)} className={DETAIL}>{inside('Ruhetag', formatLong(date), date > today ? 'Plan ändern' : date === today ? 'Trainieren' : 'Nachtragen')}</button>
}
