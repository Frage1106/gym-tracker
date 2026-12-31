import { ChevronDown, ChevronRight, Ellipsis } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  DEFAULT_TARGET, deleteSession, endTraining, logSet, removeRow, startTraining, unlogSet, updateSet,
  type SessionRef, type Target,
} from '../db/actions'
import { clearDraft, readDraft, saveDraft, type Draft, type ExerciseDraft } from '../db/draft'
import type { Session, SetEntry, SetType } from '../db/schema'
import { formatDay, formatRelative } from '../logic/date'
import { formatClock, formatDuration, formatRest, formatSets, plural } from '../logic/format'
import { buildRows, hasOpenSets, nextOpenExercise, plannedRows, withRowAdded, withRowRemoved, withRowType, withTexts, type SetRow } from '../logic/rows'
import { workSetCount } from '../logic/sets'
import { isRunning } from '../logic/week'
import { ExerciseCard, rowTexts } from './ExerciseCard'
import { ExerciseInfoSheet } from './ExerciseInfoSheet'
import { useBack, useElapsed, useToday } from './hooks'
import { SessionInfoSheet } from './SessionInfo'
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
  | { kind: 'session' | 'end' | 'info' }
  | { kind: 'exercise' | 'history'; id: string }
  | { kind: 'set'; id: string; position: number }

interface SessionViewProps {
  name: string
  at: SessionRef
  session: Session | null
  items: SessionItem[]
  planExists: boolean
  /** Frühere Einheit: zeigt nur, was gemacht wurde, ohne offene Sätze aus dem Plan */
  past: boolean
}

const infoTitle = 'Körpergewicht und Notiz'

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

  // Aufgeklappt ist nur, was dran ist. In früheren Einheiten stehen alle Sätze schon in den Zeilen.
  const openSets = cards.map((c) => hasOpenSets(c.rows))
  const [openId, setOpenId] = useState(() => cards[nextOpenExercise(openSets)]?.item.exercise.id ?? null)
  useEffect(() => {
    if (!openId) return
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    document.getElementById(`uebung-${openId}`)?.scrollIntoView({ block: 'nearest', behavior })
  }, [openId])

  const check = async (item: SessionItem, row: SetRow, values: { type?: SetType; weight: number; reps: number; note?: string }) => {
    if (!(await attempt(() => logSet({ ...at, exerciseId: item.exercise.id, type: row.type, position: row.position, ...values })))) return false
    // Nach dem letzten Arbeitssatz geht die nächste Übung mit offenen Sätzen von selbst auf.
    const index = cards.findIndex((c) => c.item === item)
    const left = cards[index]?.rows.filter((r) => r.position !== row.position) ?? []
    if (!past && row.type === 'work' && !hasOpenSets(left)) {
      const next = cards[nextOpenExercise(openSets.with(index, false), index)]
      if (next) setOpenId(next.item.exercise.id)
    }
    return true
  }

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

  const workSets = workSetCount(logged)
  const textButton = 'press flex min-h-12 items-center justify-self-end px-3 text-[1.0625rem] font-semibold disabled:opacity-45'

  return (
    <main className={`mx-auto max-w-[30rem] px-6 ${past ? 'pb-48' : 'pb-[calc(7rem+env(safe-area-inset-bottom,0px))]'}`}>
      <header className="sticky top-0 z-10 -mx-6 grid grid-cols-[1fr_auto_1fr] items-center glass [--glass:var(--color-floor)] px-3 pt-[calc(0.5rem+env(safe-area-inset-top,0px))]">
        <button type="button" onClick={back} aria-label="Zurück" className="press grid size-12 place-items-center rounded-full">
          <ChevronDown aria-hidden size={28} />
        </button>
        {running ? <Elapsed start={session.start!} className="text-[1.375rem] font-semibold" /> : <p className="font-semibold">{!past && formatDay(at.date, today)}</p>}
        {past ? (
          <button type="button" className={textButton} onClick={() => navigate(`/einheit/${session!.id}/fertig`)}>Zusammenfassung</button>
        ) : running ? (
          <button type="button" className={textButton} onClick={() => setOpen({ kind: 'end' })}>Beenden</button>
        ) : readOnly ? (
          <button type="button" className={textButton} onClick={() => navigate(`/training/${today}/${at.planDayId}`, { replace: true })}>Vorziehen</button>
        ) : session?.end != null || at.date < today ? (
          <button type="button" className={textButton} onClick={() => (session ? navigate(`/einheit/${session.id}`, { replace: true }) : back())}>Fertig</button>
        ) : (
          <button type="button" className={textButton} disabled={items.length === 0} onClick={() => attempt(() => startTraining(at.date, at.planDayId))}>Beginnen</button>
        )}
      </header>

      <div className="mt-2.5 flex items-center justify-between gap-2">
        <h1 className="title min-w-0 text-[2.125rem] break-words">{name}</h1>
        <button type="button" aria-label="Weitere Möglichkeiten" aria-haspopup="dialog" onClick={() => setOpen({ kind: 'session' })} className="press -mr-3 grid size-12 shrink-0 place-items-center rounded-full">
          <Ellipsis aria-hidden size={26} />
        </button>
      </div>
      {past && <p className="text-muted">{formatRelative(at.date, today)}</p>}
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen({ kind: 'info' })} className="press-row mb-2 flex min-h-12 w-full items-center justify-between gap-3 text-left text-[clamp(0.875rem,4vw,1rem)] text-muted">
        <span className="figures whitespace-nowrap">
          {past
            ? [session?.durationSec != null && formatDuration(session.durationSec), plural(workSets, 'Satz', 'Sätze')].filter(Boolean).join(', ')
            : `${workSets} von ${plural(workSets + openCount, 'Satz', 'Sätzen')}`}
        </span>
        <span className="flex items-center gap-1 text-right">{past ? 'Zeiten und Notiz' : infoTitle}<ChevronRight aria-hidden size={20} className="-mr-1.5 shrink-0" /></span>
      </button>
      {session?.note && <p className="mb-3 line-clamp-3 break-words whitespace-pre-line">{session.note}</p>}

      {cards.map(({ item, rows, draft: own }) => {
        const { id } = item.exercise
        return (
          <ExerciseCard
            key={id}
            id={id}
            name={item.exercise.name}
            rows={rows}
            draft={own}
            open={openId === id}
            past={past}
            readOnly={readOnly}
            onToggle={() => setOpenId(openId === id ? null : id)}
            onTexts={(position, texts) => change(id, (d) => withTexts(d, position, texts))}
            onCheck={(row, values) => check(item, row, values)}
            onUncheck={past ? null : (entry, row) => uncheck(item, rows, row, entry)}
            onAdd={() => change(id, (d) => withRowAdded(d, rows))}
            onMenu={item.target && (() => setOpen({ kind: 'exercise', id }))}
            onSetMenu={(position) => setOpen({ kind: 'set', id, position })}
            onHistory={() => setOpen({ kind: 'history', id })}
          />
        )
      })}
      {items.length === 0 && (past ? (
        <p className="text-muted">In dieser Einheit sind keine Sätze eingetragen.</p>
      ) : (
        <Empty title="Noch keine Übungen">
          <p className="mb-4">Füge zuerst Übungen hinzu, dann kannst du hier Sätze eintragen.</p>
          <ButtonRouterLink to={`/plan/${at.planDayId}`} className="w-full">Übungen hinzufügen</ButtonRouterLink>
        </Empty>
      ))}
      {running && <RestBar rest={rest} restSec={restSec} />}

      <SessionInfoSheet open={open?.kind === 'info'} title={past ? 'Zeiten und Notiz' : infoTitle} at={at} session={session} today={today} readOnly={readOnly} onClose={close} />
      <SetSheet
        row={readOnly ? null : rowInMenu}
        initial={rowInMenu && inMenu ? rowTexts(rowInMenu, inMenu.draft) : { weight: '', reps: '' }}
        note={rowInMenu && inMenu ? rowTexts(rowInMenu, inMenu.draft).note : ''}
        exercise={inMenu?.item.exercise.name ?? ''}
        onClose={close}
        onType={(type) => change(inMenu!.item.exercise.id, (d) => withRowType(d, inMenu!.rows, rowInMenu!.position, type))}
        onEdit={(texts) => change(inMenu!.item.exercise.id, (d) => withTexts(d, rowInMenu!.position, texts))}
        onNote={(note) => {
          const entry = rowInMenu!.logged
          if (entry) void attempt(() => updateSet(entry.id, { note }))
          else change(inMenu!.item.exercise.id, (d) => withTexts(d, rowInMenu!.position, { note }))
        }}
        onSave={(values) => {
          const entry = rowInMenu!.logged
          const { note } = rowTexts(rowInMenu!, inMenu!.draft)
          return entry ? attempt(() => updateSet(entry.id, values)) : check(inMenu!.item, rowInMenu!, { ...values, note })
        }}
        onRemove={() => remove(inMenu!.item, inMenu!.rows, rowInMenu!.position)}
      />
      <ExerciseInfoSheet exercise={open?.kind === 'history' && inMenu ? inMenu.item.exercise : null} date={at.date} onClose={close} />
      <Sheet open={open?.kind === 'exercise' && inMenu !== null} onClose={close} title={inMenu?.item.exercise.name ?? ''}>
        {inMenu && (
          <div className="flex flex-col gap-2">
            {inMenu.item.target && <p className="mb-3 text-muted">Im Plan: {formatSets(inMenu.item.target)}, Pause {formatRest(inMenu.item.target.restSec)}</p>}
            {running && inMenu.item.target && (
              <Button onClick={() => { rest.start(inMenu.item.target!.restSec); close() }}>Pause starten</Button>
            )}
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
        {running && <Elapsed start={session.start!} className="text-[3.25rem] leading-none font-semibold" />}
        <p className="mt-2 mb-5 text-muted">
          {plural(workSets, 'Satz', 'Sätze')} abgehakt.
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
  return <p role="timer" aria-live="off" aria-label="Trainingszeit" className={`figures ${className}`}>{formatClock(useElapsed(start))}</p>
}

/** Satzpause am unteren Rand, solange das Training läuft. */
function RestBar({ rest, restSec }: { rest: ReturnType<typeof useRest>; restSec: number }) {
  const { left, share } = rest
  return (
    <div className="bottom-dock fixed inset-x-0 bottom-0 z-10 glass">
      <div aria-hidden className="h-1 origin-left bg-chalk transition-transform duration-250 ease-linear" style={{ transform: `scaleX(${share})` }} />
      <div className="mx-auto flex max-w-[30rem] items-center justify-between pt-0.5 pr-3 pb-[calc(0.25rem+env(safe-area-inset-bottom,0px))] pl-6 text-[1.0625rem]">
        {left === 0 ? <p role="status" className="font-bold text-green">Pause vorbei</p> : (
          <p className="flex items-center gap-3 text-muted">
            Pause
            {left === null
              ? <span className="figures">{formatRest(restSec)}</span>
              : <span role="timer" className="figures text-[1.75rem] leading-none font-semibold text-chalk">{formatClock(left).replace(/^0(?=\d:)/, '')}</span>}
          </p>
        )}
        <button type="button" onClick={() => (left ? rest.stop() : rest.start(restSec))} className="press min-h-13 px-3 font-semibold">
          {left ? 'Pause beenden' : 'Pause starten'}
        </button>
      </div>
    </div>
  )
}
