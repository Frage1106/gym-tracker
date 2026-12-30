import { AlarmClock, ChevronDown, Ellipsis, Trophy } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  DEFAULT_TARGET, deleteSession, endTraining, logSet, removeRow, startTraining, unlogSet, updateSet,
  type SessionRef, type Target,
} from '../db/actions'
import { clearDraft, readDraft, saveDraft, type Draft, type ExerciseDraft } from '../db/draft'
import type { Session, SetEntry, SetType } from '../db/schema'
import { formatDay } from '../logic/date'
import { formatClock, formatRest, formatSets, plural } from '../logic/format'
import { buildRows, plannedRows, withRowAdded, withRowRemoved, withRowType, withTexts, type SetRow } from '../logic/rows'
import { workSetCount } from '../logic/sets'
import { isRunning } from '../logic/week'
import { ExerciseCard, rowTexts, type InfoKind } from './ExerciseCard'
import { ExerciseInfoSheet } from './ExerciseInfoSheet'
import { useBack, useElapsed, useToday } from './hooks'
import { SessionInfo } from './SessionInfo'
import { SetSheet } from './SetSheet'
import { attempt } from './Toast'
import { Button, ButtonRouterLink, ConfirmButton, Empty, Sheet } from './ui'
import { useRest } from './useRest'

export interface SessionItem {
  exercise: { id: string; name: string }
  /** null, wenn die Übung nicht (mehr) im Plan steht */
  target: Target | null
  logged: SetEntry[]
  /** Sätze vom letzten Mal */
  previous: SetEntry[]
}

type Open =
  | { kind: 'session' | 'end' }
  | { kind: 'exercise'; id: string }
  | { kind: 'set'; id: string; position: number }
  | { kind: 'info'; id: string; info: InfoKind }

interface SessionViewProps {
  name: string
  at: SessionRef
  session: Session | null
  items: SessionItem[]
  planExists: boolean
  /** Frühere Einheit: zeigt nur, was gemacht wurde, ohne offene Sätze aus dem Plan */
  past: boolean
}

const openRows = (item: SessionItem, draft: ExerciseDraft, past: boolean) =>
  draft.rows ?? (past || !item.target ? [] : plannedRows(item.target))

/** Eine Einheit mit allen Übungen und Sätzen, während des Trainings und danach. */
export function SessionView({ name, at, session, items, planExists, past }: SessionViewProps) {
  const today = useToday()
  const navigate = useNavigate()
  const back = useBack(past ? '/kalender' : '/')
  const rest = useRest()
  const [open, setOpen] = useState<Open | null>(null)
  const close = () => setOpen(null)

  const key = at.sessionId ?? `${at.date}/${at.planDayId}`
  const [draft, setDraft] = useState<Draft>(() => {
    const saved = readDraft(key)
    if (!past) return saved
    // In früheren Einheiten zählt ein Entwurf nur, solange darin noch ein Satz offen ist.
    return Object.fromEntries(Object.entries(saved).filter(([id, d]) => {
      const logged = items.find((i) => i.exercise.id === id)?.logged ?? []
      return buildRows(logged, [], d.rows ?? []).some((r) => !r.logged)
    }))
  })
  const latest = useRef(draft)
  const change = (id: string, edit: (d: ExerciseDraft) => ExerciseDraft) => {
    latest.current = { ...latest.current, [id]: edit(latest.current[id] ?? {}) }
    saveDraft(key, latest.current)
    setDraft(latest.current)
  }

  const running = session !== null && isRunning(session)
  const readOnly = at.date > today
  const cards = items.map((item) => {
    const own = draft[item.exercise.id] ?? {}
    return { item, draft: own, rows: buildRows(item.logged, item.previous, openRows(item, own, past)) }
  })
  const logged = items.flatMap((i) => i.logged)
  const openCount = cards.reduce((sum, c) => sum + c.rows.filter((r) => !r.logged && r.type === 'work').length, 0)

  // Wer ins laufende Training zurückkommt, landet bei der Übung, die dran ist.
  const [resumeAt] = useState(() => {
    const index = cards.findIndex((c) => c.rows.some((r) => !r.logged && r.type === 'work'))
    return running && index > 0 && logged.length > 0 ? cards[index]!.item.exercise.id : null
  })
  useEffect(() => {
    if (resumeAt) document.getElementById(`uebung-${resumeAt}`)?.scrollIntoView({ block: 'start' })
  }, [resumeAt])

  const check = (item: SessionItem, row: SetRow, values: { type?: SetType; weight: number; reps: number; note?: string }) =>
    attempt(() => logSet({ ...at, exerciseId: item.exercise.id, type: row.type, position: row.position, ...values }))

  const uncheck = (item: SessionItem, rows: SetRow[], row: SetRow, entry: SetEntry) => {
    change(item.exercise.id, (d) => withTexts(withRowType(d, rows, row.position, row.type), row.position, rowTexts(row, d)))
    return attempt(() => unlogSet(entry.id))
  }

  const remove = async (item: SessionItem, rows: SetRow[], position: number) => {
    close()
    if (session && !(await attempt(() => removeRow(session.id, item.exercise.id, position)))) return
    change(item.exercise.id, (d) => withRowRemoved(d, rows, position))
  }

  const finish = async () => {
    if (!session || !(await attempt(() => endTraining(session.id)))) return
    clearDraft(key)
    rest.stop()
    navigate(`/einheit/${session.id}/fertig`, { replace: true })
  }

  const discard = async () => {
    if (!session || !(await attempt(() => deleteSession(session.id)))) return
    clearDraft(key)
    if (running) rest.stop()
    back()
  }

  // Die Pause richtet sich nach der Übung, bei der zuletzt ein Satz abgehakt wurde.
  const lastSet = logged.reduce<SetEntry | null>((a, b) => (a && a.createdAt >= b.createdAt ? a : b), null)
  const restSec = items.find((i) => i.exercise.id === lastSet?.exerciseId)?.target?.restSec ?? items[0]?.target?.restSec ?? DEFAULT_TARGET.restSec

  const inMenu = open && 'id' in open ? cards.find((c) => c.item.exercise.id === open.id) ?? null : null
  const rowInMenu = open?.kind === 'set' ? inMenu?.rows.find((r) => r.position === open.position) ?? null : null

  return (
    <main className={`mx-auto max-w-[30rem] px-4 ${past ? 'pb-48' : 'pb-[calc(3rem+env(safe-area-inset-bottom,0px))]'}`}>
      <header className="sticky top-0 z-10 -mx-4 mb-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2 bg-floor px-4 pt-[calc(0.5rem+env(safe-area-inset-top,0px))] pb-2">
        <div className="flex items-center gap-2">
          <button type="button" onClick={back} aria-label="Zurück" className="press grid size-12 shrink-0 place-items-center rounded-full bg-mat">
            <ChevronDown aria-hidden size={26} />
          </button>
          {!past && (
            running ? (
              <BarButton className="bg-red text-on-red" onClick={() => setOpen({ kind: 'end' })}>Beenden</BarButton>
            ) : readOnly ? (
              <BarButton className="bg-raised" onClick={() => navigate(`/training/${today}/${at.planDayId}`, { replace: true })}>Vorziehen</BarButton>
            ) : session?.end != null || at.date < today ? (
              <BarButton className="bg-raised" onClick={() => (session ? navigate(`/einheit/${session.id}`, { replace: true }) : back())}>Fertig</BarButton>
            ) : (
              <BarButton className="bg-yellow text-ink disabled:opacity-45" disabled={items.length === 0} onClick={() => attempt(() => startTraining(at.date, at.planDayId))}>
                Beginnen
              </BarButton>
            )
          )}
        </div>
        <div className="text-center leading-tight">
          <p className="font-bold whitespace-nowrap">{formatDay(at.date, today)}</p>
          {running && <Elapsed start={session.start!} className="figures text-sm font-semibold text-accent" />}
        </div>
        <div className="flex justify-self-end rounded-full bg-mat">
          {past ? (
            <PillButton label="Zusammenfassung" onClick={() => navigate(`/einheit/${session!.id}/fertig`)}><Trophy aria-hidden size={22} /></PillButton>
          ) : running && (
            <PillButton
              label={rest.left === null ? `Pause ${formatRest(restSec)} starten` : 'Pause beenden'}
              onClick={() => (rest.left ? rest.stop() : rest.start(restSec))}
            >
              {rest.left === null ? <AlarmClock aria-hidden size={24} /> : (
                <span role="timer" className={`figures px-1 font-bold ${rest.left === 0 ? 'text-green' : 'text-accent'}`}>{formatClock(rest.left).replace(/^0(?=\d:)/, '')}</span>
              )}
            </PillButton>
          )}
          <PillButton label="Weitere Möglichkeiten" onClick={() => setOpen({ kind: 'session' })}><Ellipsis aria-hidden size={24} /></PillButton>
        </div>
      </header>

      <div className="space-y-3">
        <SessionInfo name={name} at={at} session={session} today={today} readOnly={readOnly} />
        {cards.map(({ item, rows, draft: own }) => (
          <ExerciseCard
            key={item.exercise.id}
            id={item.exercise.id}
            name={item.exercise.name}
            rows={rows}
            draft={own}
            compare={!past}
            readOnly={readOnly}
            onTexts={(position, texts) => change(item.exercise.id, (d) => withTexts(d, position, texts))}
            onCheck={(row, values) => check(item, row, values)}
            onUncheck={past ? null : (entry, row) => uncheck(item, rows, row, entry)}
            onAdd={() => change(item.exercise.id, (d) => withRowAdded(d, rows))}
            onMenu={() => setOpen({ kind: 'exercise', id: item.exercise.id })}
            onSetMenu={(position) => setOpen({ kind: 'set', id: item.exercise.id, position })}
            onInfo={(info) => setOpen({ kind: 'info', id: item.exercise.id, info })}
          />
        ))}
        {items.length === 0 && (past ? (
          <p className="px-1 text-muted">In dieser Einheit sind keine Sätze eingetragen.</p>
        ) : (
          <Empty title="Noch keine Übungen">
            <p className="mb-4">Füge zuerst Übungen hinzu, dann kannst du hier Sätze eintragen.</p>
            <ButtonRouterLink to={`/plan/${at.planDayId}`} className="w-full">Übungen hinzufügen</ButtonRouterLink>
          </Empty>
        ))}
      </div>

      <SetSheet
        row={readOnly ? null : rowInMenu}
        initial={rowInMenu && inMenu ? rowTexts(rowInMenu, inMenu.draft) : { weight: '', reps: '' }}
        exercise={inMenu?.item.exercise.name ?? ''}
        onClose={close}
        onType={(type) => change(inMenu!.item.exercise.id, (d) => withRowType(d, inMenu!.rows, rowInMenu!.position, type))}
        onEdit={(texts) => change(inMenu!.item.exercise.id, (d) => withTexts(d, rowInMenu!.position, texts))}
        onSave={(values) => {
          const entry = rowInMenu!.logged
          const { note } = rowTexts(rowInMenu!, inMenu!.draft)
          return entry ? attempt(() => updateSet(entry.id, values)) : check(inMenu!.item, rowInMenu!, { ...values, note })
        }}
        onRemove={() => remove(inMenu!.item, inMenu!.rows, rowInMenu!.position)}
      />
      <ExerciseInfoSheet
        info={open?.kind === 'info' && inMenu ? { ...inMenu.item.exercise, kind: open.info } : null}
        date={at.date}
        onClose={close}
      />
      <Sheet open={open?.kind === 'exercise' && inMenu !== null} onClose={close} title={inMenu?.item.exercise.name ?? ''}>
        {inMenu && (
          <div className="flex flex-col gap-2">
            {inMenu.item.target && <p className="mb-2 text-muted">Im Plan: {formatSets(inMenu.item.target)}, Pause {formatRest(inMenu.item.target.restSec)}</p>}
            {running && inMenu.item.target && (
              <Button onClick={() => { rest.start(inMenu.item.target!.restSec); close() }}>Pause starten</Button>
            )}
            <ButtonRouterLink to={`/uebung/${inMenu.item.exercise.id}`}>Gewichtsverlauf ansehen</ButtonRouterLink>
            {inMenu.item.target && <ButtonRouterLink to={`/plan/${at.planDayId}`}>Im Plan bearbeiten</ButtonRouterLink>}
          </div>
        )}
      </Sheet>
      <Sheet open={open?.kind === 'session'} onClose={close} title={name}>
        <div className="flex flex-col gap-2">
          {past && planExists && (
            <Button onClick={() => navigate(`/training/${at.date}/${at.planDayId}`, { replace: true })}>Weitere Übungen eintragen</Button>
          )}
          {!past && planExists && <ButtonRouterLink to={`/plan/${at.planDayId}`}>Übungen im Plan bearbeiten</ButtonRouterLink>}
          {session && (
            <ConfirmButton
              label={past || session.end !== null ? 'Einheit löschen' : 'Training verwerfen'}
              confirmLabel={logged.length === 0 ? 'Wirklich löschen?' : 'Samt allen Sätzen löschen?'}
              onConfirm={discard}
            />
          )}
        </div>
      </Sheet>
      <Sheet open={open?.kind === 'end' && running} onClose={close} title="Training beenden?">
        {running && <Elapsed start={session.start!} className="figures text-[3.25rem] leading-none font-bold" />}
        <p className="mt-2 mb-5 text-muted">
          {plural(workSetCount(logged), 'Arbeitssatz', 'Arbeitssätze')} abgehakt.
          {openCount > 0 && ` ${plural(openCount, 'offener Satz wird', 'offene Sätze werden')} nicht gespeichert.`}
        </p>
        <div className="flex flex-col gap-2">
          <Button variant="danger" onClick={finish}>Training beenden</Button>
          <Button onClick={close}>Weiter trainieren</Button>
        </div>
      </Sheet>
    </main>
  )
}

function Elapsed({ start, className }: { start: number; className: string }) {
  return <p role="timer" aria-live="off" className={className}>{formatClock(useElapsed(start))}</p>
}

function BarButton({ className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={`press min-h-12 rounded-full px-4 font-bold ${className}`} {...props} />
}

function PillButton({ label, ...props }: { label: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" aria-label={label} className="press grid h-12 min-w-12 place-items-center rounded-full" {...props} />
}
