import { Check, ChevronRight, Ellipsis, Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ExerciseDraft, SetTexts } from '../db/draft'
import { updateSet } from '../db/actions'
import type { SetEntry } from '../db/schema'
import { formatNumber, parseReps, parseWeight, weightToInput } from '../logic/format'
import { hasOpenSets, shortInfo, type SetRow } from '../logic/rows'
import { setTypeLabel } from './SetForm'
import { attempt, showMessage } from './Toast'

/** Werte einer Reihe als Text: gespeichert, sonst getippt, sonst vom letzten Mal */
export function rowTexts(row: SetRow, draft: ExerciseDraft): Required<SetTexts> {
  const source = row.logged ?? row.suggested
  const typed = row.logged ? {} : draft.texts?.[row.position] ?? {}
  return {
    weight: typed.weight ?? weightToInput(source?.weight ?? null),
    reps: typed.reps ?? (source ? String(source.reps) : ''),
    note: typed.note ?? row.logged?.note ?? '',
  }
}

const COLUMNS = 'grid grid-cols-[2.875rem_5.125rem_3.75rem_minmax(0,1fr)] items-center'

/** Eine Übung der Einheit: aufgeklappt mit allen Sätzen auf der hervorgehobenen Fläche, sonst eine Zeile. */
export function ExerciseCard({
  id, name, rows, draft, open, past, readOnly, onToggle, onTexts, onCheck, onUncheck, onAdd, onMenu, onSetMenu, onHistory,
}: {
  id: string
  name: string
  rows: SetRow[]
  draft: ExerciseDraft
  open: boolean
  /** Frühere Einheit: zugeklappt stehen alle Sätze da, aufgeklappt gibt es keinen Vergleich */
  past: boolean
  readOnly: boolean
  onToggle: () => void
  onTexts: (position: number, change: SetTexts) => void
  onCheck: (row: SetRow, values: { weight: number; reps: number; note: string }) => Promise<unknown>
  onUncheck: ((entry: SetEntry, row: SetRow) => Promise<unknown>) | null
  onAdd: () => void
  /** null, wenn es zu dieser Übung nichts weiter gibt */
  onMenu: (() => void) | null
  onSetMenu: (position: number) => void
  onHistory: () => void
}) {
  const done = rows.some((r) => r.logged) && !hasOpenSets(rows)
  const warmups = rows.filter((r) => r.type === 'warmup').length
  const work = rows.filter((r) => r.type === 'work')
  return (
    <section
      id={`uebung-${id}`}
      aria-label={name}
      className={`-mx-4 scroll-mt-[calc(4.5rem+env(safe-area-inset-top,0px))] scroll-mb-[calc(6rem+env(safe-area-inset-bottom,0px))] px-4 ${open ? 'stage my-1.5 rounded-[1.125rem] pt-2 pb-1' : ''}`}
    >
      <header className="flex items-center gap-2">
        <h2 className="min-w-0 flex-1">
          <button
            type="button"
            aria-expanded={open}
            onClick={onToggle}
            className={`press-row flex w-full items-center gap-2.5 text-left ${open ? 'min-h-12 text-[1.4375rem] leading-tight font-bold' : 'min-h-13 py-1.5 text-[1.1875rem] leading-snug font-semibold'}`}
          >
            {!open && !past && done && <Check aria-label="Fertig:" size={22} strokeWidth={3.5} className="shrink-0 text-green" />}
            <span className="min-w-0 flex-1 break-words">
              {name}
              {!open && past && (
                <span className="figures mt-0.5 flex flex-wrap gap-x-4 text-base font-normal text-muted">
                  {work.map((r) => r.logged && <span key={r.position}>{formatNumber(r.logged.weight)} × {r.logged.reps}</span>)}
                  {work.length === 0 && 'Nur aufgewärmt'}
                </span>
              )}
            </span>
            {!open && (past
              ? <ChevronRight aria-hidden size={22} className="-mr-1.5 shrink-0 text-muted" />
              : <span className="figures shrink-0 text-base font-normal text-muted">{shortInfo(rows, work.map((r) => parseWeight(rowTexts(r, draft).weight)))}</span>)}
          </button>
        </h2>
        {open && onMenu && (
          <button type="button" aria-label={`${name}: weitere Möglichkeiten`} aria-haspopup="dialog" onClick={onMenu} className="press -mr-3 grid size-12 shrink-0 place-items-center rounded-full">
            <Ellipsis aria-hidden size={24} />
          </button>
        )}
      </header>
      {open && (
        <>
          <div aria-hidden className={`${COLUMNS} text-sm text-muted`}>
            <span>Satz</span><span>kg</span><span>Wdh.</span><span className="text-right">{past ? 'Notiz' : 'Letztes Mal'}</span>
          </div>
          <ul>
            {rows.map((row) => (
              <li key={row.position}>
                <Row
                  row={row}
                  mark={row.type === 'work' ? String(row.number) : warmups > 1 ? `A${row.number}` : 'A'}
                  texts={rowTexts(row, draft)}
                  typed={row.logged ? {} : draft.texts?.[row.position] ?? {}}
                  readOnly={readOnly}
                  onTexts={(change) => onTexts(row.position, change)}
                  onCheck={(values) => onCheck(row, values)}
                  onUncheck={onUncheck && ((entry) => onUncheck(entry, row))}
                  onMenu={() => onSetMenu(row.position)}
                />
              </li>
            ))}
          </ul>
          <footer className="mt-0.5 flex items-center justify-between font-semibold">
            <button type="button" onClick={onAdd} disabled={readOnly} aria-label="Satz hinzufügen" className="press flex min-h-12 items-center gap-2 pr-4 disabled:opacity-45">
              <Plus aria-hidden size={20} /> Satz
            </button>
            <button type="button" onClick={onHistory} aria-haspopup="dialog" aria-label={`${name}: Verlauf`} className="press min-h-12 pl-4">Verlauf</button>
          </footer>
        </>
      )}
    </section>
  )
}

function Row({
  row, mark, texts, typed, readOnly, onTexts, onCheck, onUncheck, onMenu,
}: {
  row: SetRow
  /** Nummer des Satzes, „A“ beim Aufwärmen */
  mark: string
  texts: Required<SetTexts>
  typed: SetTexts
  readOnly: boolean
  onTexts: (change: SetTexts) => void
  onCheck: (values: { weight: number; reps: number; note: string }) => Promise<unknown>
  onUncheck: ((entry: SetEntry) => Promise<unknown>) | null
  onMenu: () => void
}) {
  const { logged, previous } = row
  // Beim Ändern gespeicherter Sätze: der Text darf kurz leer oder unvollständig sein.
  const [local, setLocal] = useState<SetTexts>({})
  const [invalid, setInvalid] = useState<'weight' | 'reps' | null>(null)
  const busy = useRef(false)
  const weightRef = useRef<HTMLInputElement>(null)
  const repsRef = useRef<HTMLInputElement>(null)
  const shown = logged ? { ...texts, ...local } : texts
  const name = `${setTypeLabel(row.type)} ${row.number}`

  const change = (field: 'weight' | 'reps', text: string) => {
    setInvalid(null)
    if (!logged) return onTexts({ [field]: text })
    setLocal((l) => ({ ...l, [field]: text }))
    const value = field === 'weight' ? parseWeight(text) : parseReps(text)
    if (value !== null) void attempt(() => updateSet(logged.id, { [field]: value }))
  }
  const leave = (field: 'weight' | 'reps') => {
    if (logged) setLocal(({ [field]: _, ...rest }) => rest)
    else if (typed[field]?.trim() === '') onTexts({ [field]: undefined }) // zurück zum Wert vom letzten Mal
  }

  const toggle = async () => {
    if (busy.current) return
    const weight = parseWeight(shown.weight)
    const reps = parseReps(shown.reps)
    if (!logged && weight === null) {
      setInvalid('weight')
      weightRef.current?.focus()
      return showMessage('Trag das Gewicht ein, bei Körpergewicht 0.')
    }
    if (!logged && reps === null) {
      setInvalid('reps')
      repsRef.current?.focus()
      return showMessage('Trag die Wiederholungen ein, mindestens 1.')
    }
    busy.current = true
    setLocal({})
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur() // Tastatur schließen
    if (logged) await onUncheck?.(logged)
    else await onCheck({ weight: weight!, reps: reps!, note: shown.note.trim() })
    busy.current = false
  }

  const field = (key: 'weight' | 'reps') => ({
    value: shown[key],
    disabled: readOnly,
    placeholder: '–',
    'aria-invalid': invalid === key,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => change(key, e.target.value),
    onFocus: (e: React.FocusEvent<HTMLInputElement>) => e.target.select(),
    onBlur: () => leave(key),
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => e.key === 'Enter' && e.currentTarget.blur(),
    enterKeyHint: 'done' as const,
    autoComplete: 'off',
    className: `figures -ml-1.5 h-12 min-w-0 rounded-lg bg-transparent pl-1.5 font-semibold outline-none placeholder:text-muted focus:bg-raised aria-invalid:text-red-text ${shown[key].length > 5 ? 'text-xl' : 'text-[1.5625rem]'}`,
  })

  const before = previous && `${formatNumber(previous.weight)} × ${previous.reps}`
  // Zweite Zeile: eigene Notiz, sonst die vom letzten Mal
  const note = shown.note || (!logged && previous?.note) || (row.type === 'warmup' ? 'Aufwärmen' : '')
  return (
    <div className={`${COLUMNS} min-h-13`}>
      <button
        type="button"
        onClick={toggle}
        disabled={readOnly || (logged !== null && !onUncheck)}
        aria-pressed={logged !== null}
        aria-label={`${name} abhaken`}
        className="press -ml-1.75 flex h-13 w-12 items-center pl-1.75"
      >
        <span
          className={`figures grid size-8.5 place-items-center rounded-full border-2 font-bold transition-colors duration-150 ${
            logged ? 'border-green bg-green text-on-green' : `border-chalk ${row.type === 'warmup' ? 'border-dashed' : ''}`
          }`}
        >
          {logged ? <Check aria-hidden size={20} strokeWidth={3.5} /> : mark}
        </span>
      </button>
      <input ref={weightRef} inputMode="decimal" aria-label={`${name}: Gewicht in kg`} style={{ width: '4.875rem' }} {...field('weight')} />
      <input ref={repsRef} inputMode="numeric" aria-label={`${name}: Wiederholungen`} style={{ width: '3.5rem' }} {...field('reps')} />
      <button
        type="button"
        onClick={onMenu}
        disabled={readOnly}
        aria-haspopup="dialog"
        aria-label={`${name}: ${before ? `letztes Mal ${before}, ` : ''}${note ? `${note}, ` : ''}Notiz und mehr`}
        className="press flex min-h-13 min-w-0 flex-col items-end justify-center text-right leading-tight text-muted"
      >
        {before && <span className="figures whitespace-nowrap">{before}</span>}
        {note && <span className={`max-w-full truncate ${before ? 'text-[0.8125rem]' : ''} ${shown.note ? 'text-chalk' : ''}`}>{note}</span>}
        {!before && !note && <Ellipsis aria-hidden size={22} />}
      </button>
    </div>
  )
}
