import { useLiveQuery } from 'dexie-react-hooks'
import { Check } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { STATUS_TEXT } from '../components/DayCircle'
import { useElapsed, useShownDay } from '../components/hooks'
import { attempt } from '../components/Toast'
import { NewTraining } from '../components/TrainingChoice'
import { Button, Empty, Page, Stage } from '../components/ui'
import { useDayOpener } from '../components/useDayOpener'
import { plannedExercises, planDaysSorted, startTraining } from '../db/actions'
import { db, type PlanDay, type Session } from '../db/schema'
import { formatLong, fromDateKey, WEEKDAYS, WEEKDAYS_SHORT, weekDates, weekdayOf, type DateKey } from '../logic/date'
import { formatClock, formatDuration, plural } from '../logic/format'
import { groupByExercise, workSetCount } from '../logic/sets'
import { dayStatus, isRunning, isTimerPending, nextPlanned, plannedFor, type DayStatus } from '../logic/week'

interface TrainingData {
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
  const trainings: TrainingData[] = await Promise.all(own.map(async (session) => {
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
  if (plan) trainings.push({ session: null, planDayId: plan.id, name: plan.name, exercises: await planned(plan.id), workSets: 0 })
  return { planDays, week, trainings }
}

/** Ein Tag der Woche: anfangs heute, über die Tage oben auch jeder andere. */
export function TodayPage() {
  const { day, today, show } = useShownDay()
  const data = useLiveQuery(async () => ({ day, ...(await load(day, today)) }), [day, today])
  if (!data) return <Page>{null}</Page>
  return <Day today={today} show={show} {...data} />
}

function Day({ day, today, show, planDays, week, trainings }: {
  day: DateKey
  today: DateKey
  show: (day: DateKey) => void
} & Awaited<ReturnType<typeof load>>) {
  const { openDay, chooser } = useDayOpener(today, week, planDays)
  const dates = weekDates(day)
  const started = trainings.some((t) => t.session !== null)
  const corners = `${day === dates[0] ? 'rounded-tl-none' : ''} ${day === dates[6] ? 'rounded-tr-none' : ''}`
  return (
    <Page>
      <h1 className="title mb-4 text-[clamp(1.375rem,6.9vw,1.75rem)] [font-stretch:96%]">{formatLong(day)}</h1>

      <div className="-mx-4 flex">
        {dates.map((date, i) => {
          const status = dayStatus(date, today, week, planDays)
          const shown = date === day
          return (
            <button
              key={date}
              type="button"
              onClick={() => show(date)}
              aria-label={`${date === today ? 'Heute, ' : ''}${formatLong(date)}: ${STATUS_TEXT[status]}`}
              aria-pressed={shown}
              data-edge={i === 0 ? 'first' : i === 6 ? 'last' : undefined}
              className={`flex h-21 min-w-0 flex-1 flex-col items-center gap-0.5 pt-2.5 leading-tight active:opacity-60 ${shown ? 'stage stage-tab' : status === 'rest' ? 'text-muted' : ''}`}
            >
              <span className={`text-sm ${date === today ? 'font-bold text-chalk' : shown ? 'font-medium' : 'font-medium text-muted'}`}>{date === today ? 'Heute' : WEEKDAYS_SHORT[i]}</span>
              <span className="figures text-xl leading-tight font-semibold">{fromDateKey(date).getDate()}</span>
              <DayMark status={status} />
            </button>
          )
        })}
      </div>

      {planDays.length === 0 && trainings.length === 0 ? (
        <Empty className={`-mt-px p-4 ${corners}`} title="Leg deinen ersten Trainingsplan an">
          <p className="mb-4">Gib ihm einen Namen, füge Übungen hinzu und leg fest, an welchen Tagen du ihn machst.</p>
          <NewTraining startOpen />
        </Empty>
      ) : (
        <Stage className={`-mt-px space-y-10 p-4 ${corners}`}>
          {trainings.map((t) => <Training key={t.session?.id ?? t.planDayId} day={day} today={today} {...t} />)}
          {trainings.length === 0 && <RestDay day={day} today={today} planDays={planDays} />}
        </Stage>
      )}

      {planDays.length > 0 && !started && (
        <Button variant="quiet" className="mt-1.5" onClick={() => openDay(day, false)}>
          {day > today ? 'Wochentage im Plan ändern' : day < today ? `${trainings.length > 0 ? 'Anderes Training' : 'Training'} nachtragen` : trainings.length > 0 ? 'Anderes Training machen' : 'Trotzdem trainieren'}
        </Button>
      )}
      {chooser}
    </Page>
  )
}

/** Haken = erledigt, Punkt = geplant, hohler Punkt = nicht eingetragen, grüner Punkt = angefangen. */
function DayMark({ status }: { status: DayStatus }) {
  return (
    <span aria-hidden className="grid h-5 place-items-center">
      {status === 'done' ? <Check size={19} strokeWidth={3.5} className="text-green" /> : status !== 'rest' && (
        <span className={`size-2 rounded-full ${{ planned: 'bg-chalk', missed: 'border-2 border-muted', running: 'bg-green', started: 'bg-green' }[status]}`} />
      )}
    </span>
  )
}

const NAME = 'title text-[2.5rem] leading-[1.1] break-words'

function RestDay({ day, today, planDays }: { day: DateKey; today: DateKey; planDays: PlanDay[] }) {
  const next = nextPlanned(day, planDays)
  return (
    <div>
      <h2 className={NAME}>Ruhetag</h2>
      <p className="mt-1.5 text-muted">
        {day < today
          ? 'Für diesen Tag ist kein Training eingetragen.'
          : next ? `Als Nächstes kommt ${next.plan.name} am ${WEEKDAYS[weekdayOf(next.date) - 1]}.` : 'Im Wochenplan liegt noch kein Training.'}
      </p>
    </div>
  )
}

function Training({ day, today, session, planDayId, name, exercises, workSets }: { day: DateKey; today: DateKey } & TrainingData) {
  const navigate = useNavigate()
  const running = session !== null && isRunning(session)
  const done = session !== null && !running && !isTimerPending(session, today)
  const elapsed = useElapsed(running ? session.start : null)
  const workout = done ? `/einheit/${session.id}` : `/training/${day}/${planDayId}`
  const plannedSets = exercises.reduce((sum, e) => sum + e.sets, 0)
  const [left, right] = done
    ? [session.durationSec === null ? 'Erledigt' : `Erledigt in ${formatDuration(session.durationSec)}`, plural(workSets, 'Satz', 'Sätze')]
    : session
      ? ['Angefangen', `${workSets} von ${plural(plannedSets, 'Satz', 'Sätzen')}`]
      : exercises.length === 0
        ? ['Noch keine Übungen eingetragen', '']
        : [day < today ? 'Nicht eingetragen' : plural(exercises.length, 'Übung', 'Übungen'), plural(plannedSets, 'Satz', 'Sätze')]

  return (
    <div>
      <Link to={workout} className="press-row block">
        <h2 className={NAME}>{name}</h2>
        {running && <p role="timer" className="figures mt-2 text-[2.75rem] leading-none font-semibold">{formatClock(elapsed)}</p>}
        <p className="mt-1.5 flex justify-between gap-4 text-muted">
          <span>{left}</span>
          <span className="figures shrink-0">{right}</span>
        </p>
        {exercises.length > 0 && (
          <ul className="mt-4 space-y-3 text-[1.1875rem] leading-snug font-medium">
            {exercises.map((e) => (
              <li key={e.id} className="flex justify-between gap-4">
                <span className="min-w-0 break-words">{e.name}</span>
                <span className="figures shrink-0 font-semibold"><span className="sr-only">Sätze: </span>{e.sets}</span>
              </li>
            ))}
          </ul>
        )}
      </Link>
      {done ? (
        <Button variant="primary" className="mt-5.5 w-full" onClick={() => navigate(workout)}>Einheit ansehen</Button>
      ) : running ? (
        <Button variant="primary" className="mt-5.5 w-full" onClick={() => navigate(workout)}>Weiter eintragen</Button>
      ) : exercises.length === 0 ? (
        <Button variant="primary" className="mt-5.5 w-full" onClick={() => navigate(`/plan/${planDayId}`)}>Übungen hinzufügen</Button>
      ) : day < today ? (
        <Button variant="primary" className="mt-5.5 w-full" onClick={() => navigate(workout)}>Training nachtragen</Button>
      ) : day > today ? (
        <Button variant="primary" className="mt-5.5 w-full" onClick={() => navigate(`/training/${today}/${planDayId}`)}>Heute vorziehen</Button>
      ) : (
        <Button
          variant="primary"
          className="mt-5.5 w-full"
          onClick={async () => {
            if (await attempt(() => startTraining(today, planDayId))) navigate(workout)
          }}
        >
          Training beginnen
        </Button>
      )}
    </div>
  )
}
