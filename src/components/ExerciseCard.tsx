import { ChartColumn, Check, CirclePlus, Ellipsis, NotebookText, Star } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import type { ExerciseDraft, SetTexts } from '../db/draft'
import { updateSet } from '../db/actions'
import type { SetEntry } from '../db/schema'
import { formatNumber, parseReps, parseWeight, weightToInput } from '../logic/format'
import type { SetRow } from '../logic/rows'
import { setTypeLabel } from './SetForm'
import { attempt, showMessage } from './Toast'

export type InfoKind = 'last' | 'chart' | 'best'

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

export function ExerciseCard({
  id, name, rows, draft, compare, readOnly, onTexts, onCheck, onUncheck, onAdd, onMenu, onSetMenu, onInfo,
}: {
  id: string
  name: string
  rows: SetRow[]
  draft: ExerciseDraft
  /** Zeigt den Wert vom letzten Mal, sobald der aktuelle davon abweicht */
  compare: boolean
  readOnly: boolean
  onTexts: (position: number, change: SetTexts) => void
  onCheck: (row: SetRow, values: { weight: number; reps: number; note: string }) => Promise<unknown>
  onUncheck: ((entry: SetEntry, row: SetRow) => Promise<unknown>) | null
  onAdd: () => void
  onMenu: () => void
  onSetMenu: (position: number) => void
  onInfo: (kind: InfoKind) => void
}) {
  const mixed = rows.some((r) => r.type === 'warmup')
  return (
    <section id={`uebung-${id}`} aria-label={name} className="scroll-mt-[calc(5.5rem+env(safe-area-inset-top,0px))] rounded-2xl bg-mat px-4">
      <header className="flex items-center gap-2 py-1.5">
        <h2 className="min-w-0 flex-1 text-xl leading-snug font-bold break-words">{name}</h2>
        <MoreButton label={`${name}: weitere Möglichkeiten`} onClick={onMenu} />
      </header>
      <ul>
        {rows.map((row, i) => (
          <li key={row.position} className="border-t border-line/70">
            {mixed && row.type !== rows[i - 1]?.type && (
              <p className={`pt-2 text-sm font-semibold ${row.type === 'warmup' ? 'text-blue' : 'text-muted'}`}>
                {row.type === 'warmup' ? 'Aufwärmsätze' : 'Arbeitssätze'}
              </p>
            )}
            <Row
              row={row}
              texts={rowTexts(row, draft)}
              typed={row.logged ? {} : draft.texts?.[row.position] ?? {}}
              compare={compare}
              readOnly={readOnly}
              onTexts={(change) => onTexts(row.position, change)}
              onCheck={(values) => onCheck(row, values)}
              onUncheck={onUncheck && ((entry) => onUncheck(entry, row))}
              onMenu={() => onSetMenu(row.position)}
            />
          </li>
        ))}
      </ul>
      <footer className="flex items-center border-t border-line/70 py-1 text-accent">
        <button type="button" onClick={onAdd} disabled={readOnly} className="press flex min-h-12 min-w-0 flex-1 items-center gap-2 text-left font-semibold disabled:opacity-45">
          <CirclePlus aria-hidden size={22} className="shrink-0" /> Satz hinzufügen
        </button>
        <IconButton label={`${name}: letzte Einheiten`} onClick={() => onInfo('last')}><NotebookText aria-hidden size={22} /></IconButton>
        <IconButton label={`${name}: Gewichtsverlauf`} onClick={() => onInfo('chart')}><ChartColumn aria-hidden size={22} /></IconButton>
        <IconButton label={`${name}: Bestwerte`} onClick={() => onInfo('best')}><Star aria-hidden size={22} className="fill-current" /></IconButton>
      </footer>
    </section>
  )
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} aria-haspopup="dialog" onClick={onClick} className="press grid size-12 shrink-0 place-items-center rounded-xl last:-mr-3">
      {children}
    </button>
  )
}

function MoreButton({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} aria-haspopup="dialog" onClick={onClick} disabled={disabled} className="press -mr-3 grid size-12 shrink-0 place-items-center justify-self-end rounded-xl text-accent disabled:opacity-45">
      <Ellipsis aria-hidden size={24} />
    </button>
  )
}

function Row({
  row, texts, typed, compare, readOnly, onTexts, onCheck, onUncheck, onMenu,
}: {
  row: SetRow
  texts: Required<SetTexts>
  typed: SetTexts
  compare: boolean
  readOnly: boolean
  onTexts: (change: SetTexts) => void
  onCheck: (values: { weight: number; reps: number; note: string }) => Promise<unknown>
  onUncheck: ((entry: SetEntry) => Promise<unknown>) | null
  onMenu: () => void
}) {
  const { logged, previous } = row
  // Beim Ändern gespeicherter Sätze: der Text darf kurz leer oder unvollständig sein.
  const [local, setLocal] = useState<SetTexts>({})
  const [invalid, setInvalid] = useState<keyof SetTexts | null>(null)
  const busy = useRef(false)
  const weightRef = useRef<HTMLInputElement>(null)
  const repsRef = useRef<HTMLInputElement>(null)
  const shown = logged ? { ...texts, ...local } : texts
  const name = `${setTypeLabel(row.type)} ${row.number}`

  const change = (field: keyof SetTexts, text: string) => {
    setInvalid(null)
    if (!logged) return onTexts({ [field]: text })
    setLocal((l) => ({ ...l, [field]: text }))
    const value = field === 'note' ? text : field === 'weight' ? parseWeight(text) : parseReps(text)
    if (value !== null) void attempt(() => updateSet(logged.id, { [field]: value }))
  }
  const leave = (field: keyof SetTexts) => {
    if (logged) setLocal(({ [field]: _, ...rest }) => rest)
    else if (field !== 'note' && typed[field]?.trim() === '') onTexts({ [field]: undefined }) // zurück zum Wert vom letzten Mal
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

  const label = (text: string, now: number | null, before: number | undefined) =>
    compare && before !== undefined && now !== null && now !== before ? `zuletzt ${formatNumber(before)}` : text
  const field = (key: keyof SetTexts) => ({
    value: shown[key],
    disabled: readOnly,
    'aria-invalid': invalid === key,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => change(key, e.target.value),
    onBlur: () => leave(key),
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => e.key === 'Enter' && e.currentTarget.blur(),
    enterKeyHint: 'done' as const,
    autoComplete: 'off',
  })
  const number = (key: 'weight' | 'reps') =>
    `figures h-8 w-full min-w-0 rounded-md bg-transparent text-xl font-bold outline-none placeholder:text-muted focus:bg-raised aria-invalid:text-red-text ${logged || typed[key] !== undefined ? 'text-chalk' : 'text-muted'}`

  return (
    <div className="grid grid-cols-[3rem_4.5rem_4rem_1fr_3rem] items-center py-2 min-[380px]:grid-cols-[3rem_5.25rem_4.75rem_1fr_3rem]">
      <button
        type="button"
        onClick={toggle}
        disabled={readOnly || (logged !== null && !onUncheck)}
        aria-pressed={logged !== null}
        aria-label={`${name} abhaken`}
        className="press -ml-2.5 grid size-12 place-items-center rounded-full"
      >
        <span
          className={`figures grid size-8 place-items-center rounded-full border-2 text-[0.9375rem] font-bold transition-colors duration-150 ${
            logged ? 'border-green bg-green text-on-green' : row.type === 'warmup' ? 'border-blue text-blue' : 'border-muted text-muted'
          }`}
        >
          {logged ? <Check aria-hidden size={18} strokeWidth={3.5} /> : row.number}
        </span>
      </button>
      <label className="min-w-0 pr-2">
        <span className="block truncate text-sm text-muted [font-stretch:88%]">{label('Gewicht', parseWeight(shown.weight), previous?.weight)}</span>
        <input ref={weightRef} inputMode="decimal" placeholder="–" aria-label={`${name}: Gewicht in kg`} onFocus={(e) => e.target.select()} className={number('weight')} {...field('weight')} />
      </label>
      <label className="min-w-0 pr-2">
        <span className="block truncate text-sm text-muted [font-stretch:88%]">{label('Wdh.', parseReps(shown.reps), previous?.reps)}</span>
        <input ref={repsRef} inputMode="numeric" placeholder="–" aria-label={`${name}: Wiederholungen`} onFocus={(e) => e.target.select()} className={number('reps')} {...field('reps')} />
      </label>
      <label className="min-w-0">
        <span className="block truncate text-sm text-muted [font-stretch:88%]">Notizen</span>
        <input
          type="text"
          maxLength={200}
          placeholder={previous?.note}
          aria-label={`${name}: Notiz`}
          className="h-8 w-full min-w-0 rounded-md bg-transparent text-base text-ellipsis outline-none placeholder:text-muted focus:bg-raised"
          {...field('note')}
        />
      </label>
      <MoreButton label={`${name}: weitere Möglichkeiten`} onClick={onMenu} disabled={readOnly} />
    </div>
  )
}
