import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useToday } from '../components/hooks'
import { Plate, STATUS_TEXT } from '../components/Plate'
import { sessionSummary } from '../components/SessionList'
import { List, Page, PageTitle, SectionTitle } from '../components/ui'
import { useDayOpener } from '../components/useDayOpener'
import { planDaysSorted } from '../db/actions'
import { db } from '../db/schema'
import { addDays, formatDayMonth, isoWeek, mondayOf, WEEKDAYS, weekDates, weekdayOf, type DateKey } from '../logic/date'
import { formatDuration, plural } from '../logic/format'
import { setsPerMuscle } from '../logic/sets'
import { dayStatus, plannedFor } from '../logic/week'

async function load(monday: DateKey) {
  const sessions = await db.sessions.where('date').between(monday, addDays(monday, 6), true, true).toArray()
  const sets = await db.setEntries.where('sessionId').anyOf(sessions.map((s) => s.id)).toArray()
  return { sessions, sets, planDays: await planDaysSorted() }
}

export function WeekPage() {
  const today = useToday()
  const [offset, setOffset] = useState(0)
  const monday = addDays(mondayOf(today), offset * 7)
  const data = useLiveQuery(() => load(monday), [monday])
  const { openDay, chooser } = useDayOpener(today, data?.sessions ?? [], data?.planDays ?? [])
  const dates = weekDates(monday)

  const totalSec = data?.sessions.reduce((sum, s) => sum + (s.durationSec ?? 0), 0) ?? 0
  const muscles = setsPerMuscle(data?.sets ?? [])
  const most = Math.max(1, ...muscles.map((m) => m.count))

  return (
    <Page>
      <PageTitle>Woche</PageTitle>
      <div className="mb-4 flex items-center justify-between gap-2">
        <WeekButton label="Vorherige Woche" onClick={() => setOffset(offset - 1)} Icon={ChevronLeft} />
        <p className="text-center">
          <span className="block text-lg font-bold">{formatDayMonth(dates[0]!)} bis {formatDayMonth(dates[6]!)}</span>
          <span className="text-muted">{offset === 0 ? 'Diese Woche' : `Kalenderwoche ${isoWeek(monday)}`}</span>
        </p>
        <WeekButton label="Nächste Woche" onClick={() => setOffset(offset + 1)} Icon={ChevronRight} disabled={offset >= 0} />
      </div>

      {data && (
        <>
          <List>
            {dates.map((date) => {
              const status = dayStatus(date, today, data.sessions, data.planDays)
              const own = data.sessions.filter((s) => s.date === date)
              // Eine vergangene Woche zeigt nur, was wirklich gemacht wurde.
              const plan = offset === 0 ? plannedFor(date, data.planDays) : null
              const names = own.length > 0 ? own.map((s) => s.planName).join(', ') : plan?.name
              return (
                <li key={date}>
                  <button type="button" onClick={() => openDay(date, offset === 0)} className="press flex min-h-17 w-full items-center gap-4 px-4 py-2.5 text-left">
                    <Plate status={status} />
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm ${date === today ? 'font-bold text-chalk' : 'text-muted'}`}>
                        {WEEKDAYS[weekdayOf(date) - 1]}, {formatDayMonth(date)}{date === today && ' (heute)'}
                      </span>
                      {names && <span className="block text-lg leading-snug font-bold break-words">{names}</span>}
                      <span className={`block ${names ? '' : 'text-muted'}`}>
                        {own.length > 0
                          ? own.map((s) => sessionSummary(s, data.sets.filter((x) => x.sessionId === s.id))).join(' und ')
                          : offset === 0 ? capitalize(STATUS_TEXT[status]) : 'Kein Training'}
                      </span>
                    </span>
                    <ChevronRight aria-hidden size={22} className="shrink-0 text-muted" />
                  </button>
                </li>
              )
            })}
          </List>

          {data.sessions.length > 0 && (
            <p className="mt-3 px-1 text-muted">
              {plural(data.sessions.length, 'Training', 'Trainings')}{totalSec > 0 && `, zusammen ${formatDuration(totalSec)}`}
            </p>
          )}

          <SectionTitle>Arbeitssätze pro Muskelgruppe</SectionTitle>
          {muscles.length === 0 ? (
            <p className="text-muted">Sobald du Arbeitssätze einträgst, siehst du hier die Verteilung.</p>
          ) : (
            <ul className="space-y-2.5 rounded-2xl bg-mat p-4">
              {muscles.map((m) => (
                <li key={m.muscle} className="grid grid-cols-[6.25rem_1fr_2rem] items-center gap-2">
                  <span className="truncate">{m.muscle}</span>
                  <span aria-hidden className="h-4 rounded-r bg-green" style={{ width: `${(m.count / most) * 100}%` }} />
                  <span className="figures text-right text-lg font-bold">{m.count}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {chooser}
    </Page>
  )
}

const capitalize = (s: string) => s[0]!.toUpperCase() + s.slice(1)

function WeekButton({ label, onClick, Icon, disabled }: { label: string; onClick: () => void; Icon: typeof ChevronLeft; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} disabled={disabled} className="press grid size-13 place-items-center rounded-xl bg-mat disabled:opacity-35">
      <Icon aria-hidden size={26} />
    </button>
  )
}
