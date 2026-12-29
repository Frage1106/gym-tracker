import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, Settings } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useElapsed, useToday } from '../components/hooks'
import { Plate, STATUS_TEXT } from '../components/Plate'
import { SessionList } from '../components/SessionList'
import { attempt } from '../components/Toast'
import { NewTraining } from '../components/TrainingChoice'
import { Button, Empty, Page, PageTitle, SectionTitle } from '../components/ui'
import { useDayOpener } from '../components/useDayOpener'
import { plannedExercises, planDaysSorted, startTraining, type PlannedExercise } from '../db/actions'
import { db, type PlanDay, type Session } from '../db/schema'
import { formatLong, WEEKDAYS_SHORT, weekDates, type DateKey } from '../logic/date'
import { formatClock, formatDuration, plural } from '../logic/format'
import { workSetCount } from '../logic/sets'
import { dayStatus, isRunning, isTimerPending, plannedFor } from '../logic/week'

async function load(today: DateKey) {
  const planDays = await planDaysSorted()
  const week = await db.sessions.where('date').between(weekDates(today)[0]!, today, true, true).toArray()
  const own = week.filter((s) => s.date === today)
  const session = own.find((s) => isRunning(s) || isTimerPending(s, today)) ?? own[0] ?? null
  const plan = session ? planDays.find((p) => p.id === session.planDayId) ?? null : plannedFor(today, planDays)
  const last = await db.sessions.where('date').below(today).last()
  return {
    planDays,
    week,
    session,
    plan,
    exercises: plan ? await plannedExercises(plan.id) : [],
    sets: session ? await db.setEntries.where('sessionId').equals(session.id).toArray() : [],
    last: last ?? null,
    lastSets: last ? await db.setEntries.where('sessionId').equals(last.id).toArray() : [],
  }
}

export function TodayPage() {
  const today = useToday()
  const data = useLiveQuery(() => load(today), [today])
  if (!data) return <Page>{null}</Page>
  return <Today today={today} {...data} />
}

function Today({ today, planDays, week, session, plan, exercises, sets, last, lastSets }: { today: DateKey } & Awaited<ReturnType<typeof load>>) {
  const { openDay, chooser } = useDayOpener(today, week, planDays)
  return (
    <Page>
      <PageTitle
        action={
          <Link to="/daten" aria-label="Einstellungen" className="press -mr-3 grid size-12 shrink-0 place-items-center rounded-xl text-muted">
            <Settings aria-hidden size={24} />
          </Link>
        }
      >
        {formatLong(today)}
      </PageTitle>

      <div className="mb-6 grid grid-cols-7">
        {weekDates(today).map((date, i) => {
          const status = dayStatus(date, today, week, planDays)
          return (
            <button
              key={date}
              type="button"
              onClick={() => openDay(date)}
              aria-label={`${formatLong(date)}: ${STATUS_TEXT[status]}`}
              aria-current={date === today ? 'date' : undefined}
              className="press flex flex-col items-center gap-1.5 rounded-xl py-2 text-sm font-semibold text-muted aria-[current=date]:bg-mat aria-[current=date]:text-chalk"
            >
              {WEEKDAYS_SHORT[i]}
              <Plate status={status} size={36} />
            </button>
          )
        })}
      </div>

      {planDays.length === 0 && !session ? (
        <Empty title="Leg deinen ersten Trainingsplan an">
          <p className="mb-4">Gib ihm einen Namen, füge Übungen hinzu und leg fest, an welchen Tagen du ihn machst.</p>
          <NewTraining startOpen />
        </Empty>
      ) : session || plan ? (
        <TodayCard today={today} session={session} plan={plan} exercises={exercises} workSets={workSetCount(sets)} />
      ) : (
        <Empty title="Heute ist Ruhetag">
          <p>Im Wochenplan liegt heute kein Training.</p>
        </Empty>
      )}

      {planDays.length > 0 && !session && (
        <Button variant="quiet" className="mt-2 w-full" onClick={() => openDay(today, false)}>
          {plan ? 'Anderes Training machen' : 'Trotzdem trainieren'}
        </Button>
      )}

      {last && (
        <>
          <SectionTitle>Letztes Training</SectionTitle>
          <SessionList today={today} sessions={[last]} sets={lastSets} />
        </>
      )}
      {chooser}
    </Page>
  )
}

function TodayCard({
  today, session, plan, exercises, workSets,
}: {
  today: DateKey
  session: Session | null
  plan: PlanDay | null
  exercises: PlannedExercise[]
  workSets: number
}) {
  const navigate = useNavigate()
  const running = session !== null && isRunning(session)
  const done = session !== null && !running && !isTimerPending(session, today)
  const elapsed = useElapsed(running ? session.start : null)
  const planId = plan?.id ?? session!.planDayId
  const workout = `/training/${today}/${planId}`
  const target = done ? `/einheit/${session.id}` : workout
  const plannedSets = exercises.reduce((sum, e) => sum + e.sets, 0)

  return (
    <section className="overflow-hidden rounded-2xl bg-mat">
      <Link to={target} className="press block p-5 pb-4">
        <div className="flex items-start justify-between gap-3">
          <h2 className="title text-[2.25rem] break-words">{session?.planName ?? plan!.name}</h2>
          <ChevronRight aria-hidden size={26} className="mt-2 shrink-0 text-muted" />
        </div>
        {running && <p className="figures mt-2 text-[2.75rem] leading-none font-bold text-yellow">{formatClock(elapsed)}</p>}
        <p className="mt-2 text-muted">
          {done
            ? `Fertig für heute${session.durationSec !== null ? `, ${formatDuration(session.durationSec)}` : ''}, ${plural(workSets, 'Arbeitssatz', 'Arbeitssätze')}`
            : session
              ? `${workSets} von ${plural(plannedSets, 'Arbeitssatz', 'Arbeitssätzen')} eingetragen`
              : exercises.length > 0
                ? `${plural(exercises.length, 'Übung', 'Übungen')}, ${plural(plannedSets, 'Arbeitssatz', 'Arbeitssätze')}`
                : 'Noch keine Übungen eingetragen'}
        </p>
        {!done && exercises.length > 0 && (
          <ul className="mt-4 space-y-1.5">
            {exercises.map((e) => (
              <li key={e.id} className="flex justify-between gap-4">
                <span className="min-w-0 break-words">{e.exercise.name}</span>
                <span className="figures shrink-0 text-muted">{e.sets} × {repRange(e)}</span>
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
            <Button variant="primary" className="w-full" onClick={() => navigate(`/plan/${planId}`)}>Übungen hinzufügen</Button>
          ) : (
            <Button
              variant="primary"
              className="w-full"
              onClick={async () => {
                if (await attempt(() => startTraining(today, planId))) navigate(workout)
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

export const repRange = (e: { repMin: number; repMax: number }) => (e.repMin === e.repMax ? `${e.repMin}` : `${e.repMin}–${e.repMax}`)
