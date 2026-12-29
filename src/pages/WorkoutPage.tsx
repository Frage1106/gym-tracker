import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { DurationSheet } from '../components/DurationSheet'
import { useElapsed, useToday } from '../components/hooks'
import { SetEditSheet } from '../components/SetEditSheet'
import { SetDot, SetForm, setTypeLabel } from '../components/SetForm'
import { attempt } from '../components/Toast'
import { BackHeader, Button, ConfirmButton, Empty, Page, Sheet } from '../components/ui'
import { clearDraft, readDraft, saveDraft } from '../db/draft'
import {
  deleteSession, endTraining, findSession, logSet, plannedExercises, previousSets, setDuration, startTraining,
  type PreviousSets, type Target,
} from '../db/actions'
import { db, type Exercise, type Session, type SetEntry, type SetType } from '../db/schema'
import { formatDate, formatLong, formatRelative, formatShort, isDateKey, type DateKey } from '../logic/date'
import { formatClock, formatDuration, formatNumber, formatRest, formatSets, plural, weightToInput } from '../logic/format'
import { buildRows, groupByExercise, nextType, sortSets, suggest, workSetCount, type PlannedSets, type SetValues } from '../logic/sets'
import { isRunning } from '../logic/week'

interface Item {
  exercise: Pick<Exercise, 'id' | 'name'>
  /** null, wenn die Übung nicht mehr im Plan steht, aber schon Sätze hat */
  target: Target | null
  logged: SetEntry[]
  previous: PreviousSets | null
}

async function load(date: DateKey, planDayId: string) {
  const plan = await db.planDays.get(planDayId)
  const session = await findSession(date, planDayId)
  const sets = session ? sortSets(await db.setEntries.where('sessionId').equals(session.id).toArray()) : []
  const planned = await plannedExercises(planDayId)
  const base: Omit<Item, 'previous'>[] = [
    ...planned.map((p) => ({ exercise: p.exercise, target: p, logged: sets.filter((s) => s.exerciseId === p.exerciseId) })),
    ...groupByExercise(sets)
      .filter((g) => !planned.some((p) => p.exerciseId === g.exerciseId))
      .map((g) => ({ exercise: { id: g.exerciseId, name: g.name }, target: null, logged: g.sets })),
  ]
  const items: Item[] = await Promise.all(
    base.map(async (b) => ({ ...b, previous: await previousSets(b.exercise.id, planDayId, date) })),
  )
  return { name: session?.planName ?? plan?.name ?? null, session: session ?? null, items, sets }
}

const plannedSets = (item: Item): PlannedSets => item.target ?? { warmupSets: 0, sets: workSetCount(item.logged) }
const isComplete = (item: Item) => workSetCount(item.logged) >= plannedSets(item).sets

export function WorkoutPage() {
  const { date = '', planDayId = '' } = useParams()
  const valid = isDateKey(date)
  const data = useLiveQuery(async () => (valid ? load(date, planDayId) : { name: null, session: null, items: [], sets: [] }), [date, planDayId, valid])
  if (!data) return <Page>{null}</Page>
  if (data.name === null) {
    return (
      <Page>
        <BackHeader title="Training nicht gefunden" fallback="/" />
        <p className="text-muted">Dieses Training wurde aus dem Plan gelöscht. Frühere Einheiten findest du im Verlauf.</p>
      </Page>
    )
  }
  return <Workout key={`${date}/${planDayId}`} date={date} planDayId={planDayId} {...data} name={data.name} />
}

function Workout({
  date, planDayId, name, session, items, sets,
}: { date: DateKey; planDayId: string; name: string } & Omit<Awaited<ReturnType<typeof load>>, 'name'>) {
  const today = useToday()
  const navigate = useNavigate()
  const [openId, setOpenId] = useState<string | null>(
    () => readDraft(date, planDayId)?.exerciseId ?? items.find((i) => !isComplete(i))?.exercise.id ?? null,
  )
  const [editing, setEditing] = useState<SetEntry | null>(null)
  const future = date > today

  // Beim Wechsel klappt die vorige Karte zu und der Inhalt rutscht. Die neue Übung deshalb nach oben holen.
  const scrolledTo = useRef(openId)
  useEffect(() => {
    if (openId && openId !== scrolledTo.current) document.getElementById(`uebung-${openId}`)?.scrollIntoView({ block: 'start' })
    scrolledTo.current = openId
  }, [openId])

  return (
    <Page>
      <BackHeader title={name} subtitle={formatRelative(date, today)} fallback="/" />

      {items.length === 0 ? (
        <Empty title="Noch keine Übungen">
          <p className="mb-4">Füge zuerst Übungen hinzu, dann kannst du hier Sätze eintragen.</p>
          <Button variant="primary" className="w-full" onClick={() => navigate(`/plan/${planDayId}`)}>Übungen hinzufügen</Button>
        </Empty>
      ) : (
        <>
          <ol className="space-y-3">
            {items.map((item, index) => (
              <ExerciseCard
                key={item.exercise.id}
                item={item}
                date={date}
                planDayId={planDayId}
                readOnly={future}
                open={openId === item.exercise.id}
                onToggle={() => setOpenId(openId === item.exercise.id ? null : item.exercise.id)}
                onEdit={setEditing}
                next={[...items.slice(index + 1), ...items.slice(0, index)].find((i) => !isComplete(i)) ?? null}
                onNext={setOpenId}
              />
            ))}
          </ol>
          <Button variant="quiet" className="mt-4 w-full" onClick={() => navigate(`/plan/${planDayId}`)}>Übungen im Plan bearbeiten</Button>
        </>
      )}

      <SetEditSheet entry={editing} onClose={() => setEditing(null)} />
      <TimerDock date={date} today={today} planDayId={planDayId} session={session} sets={sets} canStart={items.length > 0} />
    </Page>
  )
}

const setText = (s: SetValues) => `${formatNumber(s.weight)} kg × ${s.reps}`

function ExerciseCard({
  item, date, planDayId, readOnly, open, onToggle, onEdit, next, onNext,
}: {
  item: Item
  date: DateKey
  planDayId: string
  readOnly: boolean
  open: boolean
  onToggle: () => void
  onEdit: (entry: SetEntry) => void
  next: Item | null
  onNext: (id: string) => void
}) {
  const { exercise, target, logged, previous } = item
  const done = workSetCount(logged)
  const complete = isComplete(item)
  const [extra, setExtra] = useState(false)
  const [manualType, setManualType] = useState<SetType | null>(() => {
    const draft = readDraft(date, planDayId)
    return draft?.exerciseId === exercise.id ? draft.type : null
  })
  const previousValues = previous?.sets ?? []
  const type = manualType ?? nextType(logged, plannedSets(item))
  const suggestion = suggest(type, logged, previousValues)
  const entering = !readOnly && (!complete || extra || manualType !== null)
  const rows = buildRows(logged, previousValues, plannedSets(item))

  const draftFor = (t: SetType, number: number) => {
    const d = readDraft(date, planDayId)
    return d && d.exerciseId === exercise.id && d.type === t && d.number === number ? { weight: d.weight, reps: d.reps } : null
  }

  return (
    <li id={`uebung-${exercise.id}`} className="scroll-mt-[calc(0.75rem+env(safe-area-inset-top,0px))] overflow-hidden rounded-2xl bg-mat">
      <h2>
        <button type="button" onClick={onToggle} aria-expanded={open} className="press flex min-h-17 w-full items-center gap-3 px-4 py-3 text-left">
          <span className="min-w-0 flex-1">
            <span className="block text-lg leading-snug font-bold break-words">{exercise.name}</span>
            <span className="block text-muted">
              {target ? `${formatSets(target)}, Pause ${formatRest(target.restSec)}` : 'Nicht mehr im Plan'}
            </span>
          </span>
          <span className={`figures shrink-0 text-lg font-bold ${complete ? 'text-green' : 'text-muted'}`}>
            <span className="sr-only">Arbeitssätze: </span>
            {done}/{plannedSets(item).sets}
          </span>
          <ChevronDown aria-hidden size={22} className={`shrink-0 text-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
        </button>
      </h2>

      {open && (
        <div className="px-4 pb-4">
          <div className="grid grid-cols-[7.5rem_1fr_1fr] gap-x-1.5 border-b border-line pb-1.5 text-sm text-muted">
            <span>Satz</span>
            <span>{!previous ? 'Letztes Mal' : previous.date.slice(0, 4) === date.slice(0, 4) ? formatShort(previous.date) : formatDate(previous.date)}</span>
            <span>{readOnly ? '' : 'Jetzt'}</span>
          </div>
          <ul>
            {rows.map((row) => {
              const current = entering && !row.logged && row.type === type && row.number === suggestion.number
              const cells = (
                <>
                  <span className="flex items-center gap-1.5">
                    <span className="grid size-4 shrink-0 place-items-center">
                      {row.logged ? <Check aria-label="Gespeichert:" size={16} strokeWidth={3.5} className="text-green" /> : <SetDot type={row.type} />}
                    </span>
                    <span className="[font-stretch:86%]">{setTypeLabel(row.type)} {row.number}</span>
                  </span>
                  <span className="figures text-muted">{row.previous ? setText(row.previous) : '–'}</span>
                  <span className="figures font-bold">
                    {row.logged ? setText(row.logged) : current && <span className="text-accent">dran</span>}
                  </span>
                </>
              )
              const layout = 'grid min-h-12 w-full grid-cols-[7.5rem_1fr_1fr] items-center gap-x-1.5 text-left text-[0.9375rem] whitespace-nowrap min-[380px]:text-base'
              return (
                <li key={`${row.type}${row.number}`} className="border-b border-line/60 last:border-0">
                  {row.logged ? (
                    <button type="button" onClick={() => onEdit(row.logged!)} aria-haspopup="dialog" className={`press ${layout}`}>{cells}</button>
                  ) : (
                    <div className={layout}>{cells}</div>
                  )}
                </li>
              )
            })}
          </ul>

          {entering && (
            <div className="mt-3">
              <SetForm
                key={`${type}${suggestion.number}`}
                type={type}
                onTypeChange={setManualType}
                initial={draftFor(type, suggestion.number) ?? {
                  weight: weightToInput(suggestion.weight),
                  reps: suggestion.reps === null ? '' : String(suggestion.reps),
                }}
                onEdit={(texts) => saveDraft({ date, planDayId, exerciseId: exercise.id, type, number: suggestion.number, ...texts })}
                submitLabel={`${setTypeLabel(type)} ${suggestion.number} speichern`}
                onSubmit={async (weight, reps) => {
                  if (await attempt(() => logSet({ date, planDayId, exerciseId: exercise.id, type, weight, reps }))) {
                    clearDraft()
                    setManualType(null)
                    setExtra(false)
                  }
                }}
              />
            </div>
          )}

          {!readOnly && !entering && (
            <div className="mt-3 flex flex-col gap-2">
              {next && <Button variant="primary" onClick={() => onNext(next.exercise.id)}>Weiter: {next.exercise.name}</Button>}
              <Button onClick={() => setExtra(true)}>Weiterer Satz</Button>
            </div>
          )}
        </div>
      )}
    </li>
  )
}

/** Fester Platz unten, im Daumenbereich: Uhr und der eine passende Knopf. */
function TimerDock({
  date, today, planDayId, session, sets, canStart,
}: { date: DateKey; today: DateKey; planDayId: string; session: Session | null; sets: SetEntry[]; canStart: boolean }) {
  const navigate = useNavigate()
  const [ending, setEnding] = useState(false)
  const [editingTime, setEditingTime] = useState(false)
  const running = session !== null && isRunning(session)
  const elapsed = useElapsed(running ? session.start : null)
  const finished = session !== null && session.end !== null
  const count = workSetCount(sets)

  const finish = async () => {
    if (await attempt(() => endTraining(session!.id))) navigate(`/einheit/${session!.id}`, { replace: true })
  }

  let time: string
  let label = 'Trainingszeit'
  let button: React.ReactNode
  if (running) {
    time = formatClock(elapsed)
    button = <Button variant="danger" className="flex-1" onClick={() => setEnding(true)}>Training beenden</Button>
  } else if (finished || date < today) {
    time = session?.durationSec != null ? formatDuration(session.durationSec) : '–'
    button = finished ? (
      <Button className="flex-1" onClick={() => navigate(`/einheit/${session.id}`, { replace: true })}>Zur Übersicht</Button>
    ) : (
      <Button className="flex-1" onClick={() => setEditingTime(true)}>{session?.durationSec != null ? 'Dauer ändern' : 'Dauer eintragen'}</Button>
    )
  } else if (date > today) {
    time = formatShort(date)
    label = 'Geplant'
    button = <Button className="flex-1" onClick={() => navigate(`/training/${today}/${planDayId}`, { replace: true })}>Heute vorziehen</Button>
  } else {
    time = '00:00'
    button = (
      <Button variant="primary" className="flex-1" disabled={!canStart} onClick={() => attempt(() => startTraining(date, planDayId))}>
        Training beginnen
      </Button>
    )
  }

  return (
    <div className="bottom-dock fixed inset-x-0 bottom-0 z-10 border-t border-line/70 bg-floor">
      <div className="pb-safe mx-auto flex max-w-[30rem] items-center gap-4 px-4 pt-2.5">
        <div className="min-w-24" role="timer" aria-live="off">
          <span className="block text-sm text-muted">{label}</span>
          <span className={`figures block leading-none font-bold whitespace-nowrap ${finished || date !== today ? 'text-xl' : 'text-[2rem]'} ${running ? 'text-accent' : ''}`}>{time}</span>
        </div>
        {button}
      </div>

      <Sheet open={ending} onClose={() => setEnding(false)} title="Training beenden?">
        <p className="figures text-[3.25rem] leading-none font-bold">{formatClock(elapsed)}</p>
        <p className="mt-2 mb-5 text-muted">
          {sets.length === 0
            ? `Du hast am ${formatLong(date)} noch keinen Satz eingetragen.`
            : `${plural(count, 'Arbeitssatz', 'Arbeitssätze')} eingetragen. Zeit und Sätze kannst du danach noch ändern.`}
        </p>
        <div className="flex flex-col gap-2">
          <Button variant="danger" onClick={finish}>Training beenden</Button>
          <Button onClick={() => setEnding(false)}>Weiter trainieren</Button>
          {sets.length === 0 && (
            <ConfirmButton
              label="Training verwerfen"
              confirmLabel="Wirklich verwerfen?"
              onConfirm={async () => {
                if (await attempt(() => deleteSession(session!.id))) setEnding(false)
              }}
            />
          )}
        </div>
      </Sheet>
      <DurationSheet
        open={editingTime}
        onClose={() => setEditingTime(false)}
        initialSec={session?.durationSec ?? null}
        onSave={(minutes) => setDuration(date, planDayId, minutes)}
      />
    </div>
  )
}
