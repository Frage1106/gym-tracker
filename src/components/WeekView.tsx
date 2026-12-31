import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { planDaysSorted } from '../db/actions'
import { db } from '../db/schema'
import { addDays, formatWeek, mondayOf, WEEKDAYS, weekDates, weekdayOf, type DateKey } from '../logic/date'
import { formatDuration, plural } from '../logic/format'
import { setsPerMuscle } from '../logic/sets'
import { sessionSummary } from '../logic/summary'
import { dayStatus, plannedFor } from '../logic/week'
import { BarRows } from './BarRows'
import { DayCircle, STATUS_TEXT } from './DayCircle'
import { PeriodHeader } from './PeriodHeader'
import { SectionTitle } from './ui'
import { useDayOpener } from './useDayOpener'

async function load(monday: DateKey) {
  const sessions = await db.sessions.where('date').between(monday, addDays(monday, 6), true, true).toArray()
  const sets = await db.setEntries.where('sessionId').anyOf(sessions.map((s) => s.id)).toArray()
  return { sessions, sets, planDays: await planDaysSorted() }
}

export function WeekView({ today, date: shown, onDate, tabs }: { today: DateKey; date: DateKey; onDate: (date: DateKey) => void; tabs: ReactNode }) {
  const monday = mondayOf(shown)
  const isCurrent = monday === mondayOf(today)
  const data = useLiveQuery(() => load(monday), [monday])
  const { openDay, chooser } = useDayOpener(today, data?.sessions ?? [], data?.planDays ?? [])

  const totalSec = data?.sessions.reduce((sum, s) => sum + (s.durationSec ?? 0), 0) ?? 0
  const muscles = setsPerMuscle(data?.sets ?? [])

  return (
    <>
      <PeriodHeader
        page="Kalender"
        title={formatWeek(monday, today)}
        tabs={tabs}
        paging={{
          previousLabel: 'Vorherige Woche',
          onPrevious: () => onDate(addDays(monday, -7)),
          nextLabel: 'Nächste Woche',
          onNext: isCurrent ? null : () => onDate(addDays(monday, 7)),
        }}
      />

      {data && (
        <>
          <ul>
            {weekDates(monday).map((date) => {
              const status = dayStatus(date, today, data.sessions, data.planDays)
              const own = data.sessions.filter((s) => s.date === date)
              // Eine vergangene Woche zeigt nur, was wirklich gemacht wurde.
              const plan = isCurrent ? plannedFor(date, data.planDays) : null
              const names = own.length > 0 ? own.map((s) => s.planName).join(', ') : plan?.name
              const state = own.length > 0
                ? own.map((s) => sessionSummary(s, data.sets.filter((x) => x.sessionId === s.id))).join(' und ')
                : isCurrent && status !== 'rest' ? STATUS_TEXT[status] : ''
              return (
                <li key={date} className={date === today ? 'stage -mx-4 my-1 rounded-[1.125rem] px-4' : ''}>
                  <button type="button" onClick={() => openDay(date, isCurrent)} className="press-row flex min-h-17 w-full items-center gap-3.5 py-2 text-left">
                    <DayCircle date={date} status={status} />
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[1.1875rem] leading-snug break-words ${names ? 'font-semibold' : 'text-muted'}`}>{names ?? 'Ruhetag'}</span>
                      <span className="block text-muted">{date === today ? 'Heute' : WEEKDAYS[weekdayOf(date) - 1]}{state && `, ${state}`}</span>
                    </span>
                    <ChevronRight aria-hidden size={22} className="-mr-1.5 shrink-0 text-muted" />
                  </button>
                </li>
              )
            })}
          </ul>

          {data.sessions.length > 0 && (
            <p className="figures mt-4 flex justify-between gap-4 text-lg font-bold">
              <span>{plural(data.sessions.length, 'Training', 'Trainings')}</span>
              {totalSec > 0 && <span>{formatDuration(totalSec)}</span>}
            </p>
          )}
          {muscles.length > 0 && (
            <>
              <SectionTitle>Sätze pro Muskelgruppe</SectionTitle>
              <BarRows rows={muscles.map((m) => ({ label: m.muscle, value: m.count }))} />
            </>
          )}
        </>
      )}
      {chooser}
    </>
  )
}
