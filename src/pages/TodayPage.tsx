import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useElapsed, useShownDay } from '../components/hooks'
import { Plate, STATUS_TEXT } from '../components/Plate'
import { SessionList } from '../components/SessionList'
import { attempt } from '../components/Toast'
import { NewTraining } from '../components/TrainingChoice'
import { Button, Empty, Page, PageTitle, SectionTitle } from '../components/ui'
import { useDayOpener } from '../components/useDayOpener'
import { plannedExercises, planDaysSorted, startTraining } from '../db/actions'
import { db, type Session } from '../db/schema'
import { formatLong, WEEKDAYS_SHORT, weekDates, type DateKey } from '../logic/date'
import { formatClock, formatDuration, plural } from '../logic/format'
import { groupByExercise, workSetCount } from '../logic/sets'
import { dayStatus, isRunning, isTimerPending, plannedFor } from '../logic/week'

interface CardData {
  /** null = geplant, noch nichts eingetragen */
  session: Session | null
  planDayId: string
  name: string
  /** Laut Plan oder, wenn die Einheit fertig ist, was gemacht wurde */
  exercises: { id: string; name: string; sets: number }[]
  workSets: number
}

async function load(day: DateKey, today: DateKey) {
  const planDays = await planDaysSorted()
  const dates = weekDates(day)
  const week = await db.sessions.where('date').between(dates[0]!, dates[6]!, true, true).toArray()
  const isOpen = (s: Session) => isRunning(s) || isTimerPending(s, today)
  const planned = async (id: string) => (await plannedExercises(id)).map((e) => ({ id: e.id, name: e.exercise.name, sets: e.sets }))

  // Was gerade läuft, steht oben.
  const own = week.filter((s) => s.date === day).sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)))
  const cards: CardData[] = await Promise.all(own.map(async (session) => {
    const sets = await db.setEntries.where('sessionId').equals(session.id).toArray()
    return {
      session,
      planDayId: session.planDayId,
      name: session.planName,
      exercises: isOpen(session)
        ? await planned(session.planDayId)
        : groupByExercise(sets).map((g) => ({ id: g.exerciseId, name: g.name, sets: workSetCount(g.sets) })),
      workSets: workSetCount(sets),
    }
  }))
  const status = dayStatus(day, today, week, planDays)
  const plan = status === 'planned' || status === 'missed' ? plannedFor(day, planDays) : null
  if (plan) cards.push({ session: null, planDayId: plan.id, name: plan.name, exercises: await planned(plan.id), workSets: 0 })

  const last = (await db.sessions.where('date').below(day).last()) ?? null
  return { planDays, week, cards, last, lastSets: last ? await db.setEntries.where('sessionId').equals(last.id).toArray() : [] }
}

/** Ein Tag der Woche: anfangs heute, über die Tage oben auch jeder andere. */
export function TodayPage() {
  const { day, today, show } = useShownDay()
  const data = useLiveQuery(async () => ({ day, ...(await load(day, today)) }), [day, today])
  if (!data) return <Page>{null}</Page>
  return <Day today={today} show={show} {...data} />
}

function Day({ day, today, show, planDays, week, cards, last, lastSets }: {
  day: DateKey
  today: DateKey
  show: (day: DateKey) => void
} & Awaited<ReturnType<typeof load>>) {
  const { openDay, chooser } = useDayOpener(today, week, planDays)
  const started = cards.some((c) => c.session !== null)
  return (
    <Page>
      <PageTitle>{formatLong(day)}</PageTitle>

      <div className="mb-6 grid grid-cols-7">
        {weekDates(day).map((date, i) => {
          const status = dayStatus(date, today, week, planDays)
          return (
            <button
              key={date}
              type="button"
              onClick={() => show(date)}
              aria-label={`${date === today ? 'Heute, ' : ''}${formatLong(date)}: ${STATUS_TEXT[status]}`}
              aria-pressed={date === day}
              className={`press flex flex-col items-center gap-1.5 rounded-xl py-2 text-sm font-semibold aria-pressed:bg-mat aria-pressed:text-chalk ${date === today ? 'text-accent' : 'text-muted'}`}
            >
              {WEEKDAYS_SHORT[i]}
              <Plate status={status} size={36} />
            </button>
          )
        })}
      </div>

      {cards.length > 0 ? (
        <div className="space-y-3">
          {cards.map((c) => <TrainingCard key={c.session?.id ?? c.planDayId} day={day} today={today} {...c} />)}
        </div>
      ) : planDays.length === 0 ? (
        <Empty title="Leg deinen ersten Trainingsplan an">
          <p className="mb-4">Gib ihm einen Namen, füge Übungen hinzu und leg fest, an welchen Tagen du ihn machst.</p>
          <NewTraining startOpen />
        </Empty>
      ) : (
        <Empty title={day === today ? 'Heute ist Ruhetag' : 'Ruhetag'}>
          <p>{day < today ? 'Für diesen Tag ist kein Training eingetragen.' : `Im Wochenplan liegt ${day === today ? 'heute' : 'an diesem Tag'} kein Training.`}</p>
        </Empty>
      )}

      {planDays.length > 0 && !started && (
        <Button variant="quiet" className="mt-2 w-full" onClick={() => openDay(day, false)}>
          {day > today ? 'Wochentage im Plan ändern' : day < today ? `${cards.length > 0 ? 'Anderes Training' : 'Training'} nachtragen` : cards.length > 0 ? 'Anderes Training machen' : 'Trotzdem trainieren'}
        </Button>
      )}

      {last && (
        <>
          <SectionTitle>{day >= today ? 'Letztes Training' : 'Training davor'}</SectionTitle>
          <SessionList today={today} sessions={[last]} sets={lastSets} />
        </>
      )}
      {chooser}
    </Page>
  )
}

function TrainingCard({ day, today, session, planDayId, name, exercises, workSets }: { day: DateKey; today: DateKey } & CardData) {
  const navigate = useNavigate()
  const running = session !== null && isRunning(session)
  const done = session !== null && !running && !isTimerPending(session, today)
  const elapsed = useElapsed(running ? session.start : null)
  const workout = `/training/${day}/${planDayId}`
  const plannedSets = exercises.reduce((sum, e) => sum + e.sets, 0)

  return (
    <section className="overflow-hidden rounded-2xl bg-mat">
      <Link to={done ? `/einheit/${session.id}` : workout} className="press block p-5 pb-4">
        <div className="flex items-start justify-between gap-3">
          <h2 className="title text-[2.25rem] break-words">{name}</h2>
          <ChevronRight aria-hidden size={26} className="mt-2 shrink-0 text-muted" />
        </div>
        {running && <p className="figures mt-2 text-[2.75rem] leading-none font-bold text-accent">{formatClock(elapsed)}</p>}
        <p className="mt-2 text-muted">
          {done
            ? `${day === today ? 'Fertig für heute' : 'Erledigt'}${session.durationSec !== null ? `, ${formatDuration(session.durationSec)}` : ''}, ${plural(workSets, 'Arbeitssatz', 'Arbeitssätze')}`
            : session
              ? `${workSets} von ${plural(plannedSets, 'Arbeitssatz', 'Arbeitssätzen')} eingetragen`
              : exercises.length > 0
                ? `${day < today ? 'Nicht eingetragen, ' : ''}${plural(exercises.length, 'Übung', 'Übungen')}, ${plural(plannedSets, 'Arbeitssatz', 'Arbeitssätze')}`
                : 'Noch keine Übungen eingetragen'}
        </p>
        {exercises.length > 0 && (
          <ul className="mt-4 space-y-1.5">
            {exercises.map((e) => (
              <li key={e.id} className="flex justify-between gap-4">
                <span className="min-w-0 break-words">{e.name}</span>
                <span className="figures shrink-0 text-muted">{plural(e.sets, 'Satz', 'Sätze')}</span>
              </li>
            ))}
          </ul>
        )}
      </Link>
      {!done && (
        <div className="p-4 pt-1">
          {running ? (
            <Button variant="primary" className="w-full" onClick={() => navigate(workout)}>Weiter eintragen</Button>
          ) : exercises.length === 0 ? (
            <Button variant="primary" className="w-full" onClick={() => navigate(`/plan/${planDayId}`)}>Übungen hinzufügen</Button>
          ) : day < today ? (
            <Button className="w-full" onClick={() => navigate(workout)}>Training nachtragen</Button>
          ) : day > today ? (
            <Button className="w-full" onClick={() => navigate(`/training/${today}/${planDayId}`)}>Heute vorziehen</Button>
          ) : (
            <Button
              variant="primary"
              className="w-full"
              onClick={async () => {
                if (await attempt(() => startTraining(today, planDayId))) navigate(workout)
              }}
            >
              Training beginnen
            </Button>
          )}
        </div>
      )}
    </section>
  )
}
