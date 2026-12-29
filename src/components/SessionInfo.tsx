import { ChevronRight } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { setTimes, updateSession, type SessionRef } from '../db/actions'
import type { Session } from '../db/schema'
import { formatDay, formatTime, timeOn, toDateKey, WEEKDAYS_SHORT, weekdayOf, type DateKey } from '../logic/date'
import { formatDuration, parseWeight, weightToInput } from '../logic/format'
import { isRunning } from '../logic/week'
import { DurationSheet } from './DurationSheet'
import { attempt } from './Toast'
import { Button, Sheet } from './ui'

type Open = 'times' | 'duration' | 'note' | null

/** Kopfkarte einer Einheit: Name, Zeiten, Körpergewicht und Notizen. */
export function SessionInfo({ name, at, session, today, readOnly }: {
  name: string
  at: SessionRef
  session: Session | null
  today: DateKey
  readOnly: boolean
}) {
  const [open, setOpen] = useState<Open>(null)
  const { date } = at
  const running = session !== null && isRunning(session)
  // Vor dem ersten Start ergeben sich die Zeiten aus dem Timer.
  const fixed = readOnly || (date === today && (session === null || (session.start === null && session.durationSec === null)))
  const save = (changes: Parameters<typeof updateSession>[1]) => attempt(() => updateSession(at, changes))
  const moment = (ms: number | null) => {
    if (ms === null) return '–'
    const key = toDateKey(new Date(ms))
    return `${WEEKDAYS_SHORT[weekdayOf(key) - 1]}. ${formatDay(key, today)}, ${formatTime(ms)}`
  }

  return (
    <>
      <section aria-label="Angaben zur Einheit" className="divide-y divide-line/70 rounded-2xl bg-mat px-4">
        <h1 className="title py-4 text-[1.625rem] break-words">{name}</h1>
        <InfoButton label="Startzeit" value={moment(session?.start ?? null)} disabled={fixed} onClick={() => setOpen('times')} />
        <InfoButton label="Endzeit" value={moment(session?.end ?? null)} disabled={fixed || running} onClick={() => setOpen('times')} />
        {!running && !fixed && (
          <InfoButton label="Dauer" value={session?.durationSec == null ? '–' : formatDuration(session.durationSec)} onClick={() => setOpen('duration')} />
        )}
        <BodyWeight value={session?.bodyweight ?? null} disabled={readOnly} onSave={(bodyweight) => save({ bodyweight })} />
        <button type="button" disabled={readOnly} onClick={() => setOpen('note')} aria-haspopup="dialog" className="press flex min-h-14 w-full items-center gap-3 py-2 text-left">
          <span className={`min-w-0 flex-1 ${session?.note ? 'line-clamp-3 whitespace-pre-line' : 'font-semibold text-muted'}`}>{session?.note || 'Notizen'}</span>
          <ChevronRight aria-hidden size={22} className="shrink-0 text-muted" />
        </button>
      </section>

      <Sheet open={open === 'times'} onClose={() => setOpen(null)} title={running ? 'Startzeit' : 'Start und Ende'}>
        <Times
          date={date}
          start={session?.start ?? null}
          end={session?.end ?? null}
          running={running}
          onSave={async (start, end) => {
            if (await attempt(() => setTimes(at, start, end))) setOpen(null)
          }}
        />
      </Sheet>
      <DurationSheet
        open={open === 'duration'}
        onClose={() => setOpen(null)}
        initialSec={session?.durationSec ?? null}
        onSave={(minutes) => updateSession(at, { durationSec: minutes * 60 })}
      />
      <Sheet open={open === 'note'} onClose={() => setOpen(null)} title="Notizen">
        <Note initial={session?.note ?? ''} onSave={(note) => save({ note })} />
        <Button variant="primary" className="mt-4 w-full" onClick={() => setOpen(null)}>Fertig</Button>
      </Sheet>
    </>
  )
}

function InfoButton({ label, value, disabled = false, onClick }: { label: string; value: ReactNode; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} aria-haspopup="dialog" className="press flex min-h-14 w-full items-center justify-between gap-3 text-left">
      <span className="font-semibold">{label}</span>
      <span className="figures text-right text-lg text-muted">{value}</span>
    </button>
  )
}

/** Speichert bei jeder gültigen Eingabe. */
function BodyWeight({ value, disabled, onSave }: { value: number | null; disabled: boolean; onSave: (kg: number | null) => void }) {
  const [text, setText] = useState<string | null>(null)
  return (
    <label className="flex min-h-14 items-center justify-between gap-3">
      <span className="font-semibold">Körpergewicht</span>
      <span className="figures flex items-center gap-1.5 text-lg text-muted">
        <input
          value={text ?? weightToInput(value)}
          disabled={disabled}
          inputMode="decimal"
          enterKeyHint="done"
          autoComplete="off"
          placeholder="–"
          className="h-10 w-20 rounded-md bg-transparent text-right text-lg text-chalk outline-none placeholder:text-muted focus:bg-raised focus:px-2"
          onFocus={(e) => e.target.select()}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          onBlur={() => setText(null)}
          onChange={(e) => {
            setText(e.target.value)
            const kg = parseWeight(e.target.value)
            if (kg || e.target.value.trim() === '') onSave(kg)
          }}
        />
        kg
      </span>
    </label>
  )
}

/** Speichert beim Tippen, nicht erst beim Schließen: ein App-Wechsel darf nichts löschen. */
function Note({ initial, onSave }: { initial: string; onSave: (note: string) => void }) {
  const [text, setText] = useState(initial)
  return (
    <textarea
      aria-label="Notizen"
      value={text}
      onChange={(e) => {
        setText(e.target.value)
        onSave(e.target.value)
      }}
      rows={5}
      maxLength={2000}
      className="w-full rounded-xl border-2 border-line bg-floor px-4 py-3 outline-none focus:border-accent"
    />
  )
}

function Times({ date, start, end, running, onSave }: {
  date: DateKey
  start: number | null
  end: number | null
  running: boolean
  onSave: (start: number, end: number | null) => void
}) {
  const [from, setFrom] = useState(start === null ? '' : formatTime(start))
  const [to, setTo] = useState(end === null ? '' : formatTime(end))
  const a = timeOn(date, from)
  let b = timeOn(date, to)
  if (a !== null && b !== null && b <= a) b += 86_400_000 // über Mitternacht
  const problem = running && a !== null && a > Date.now() ? 'Die Startzeit liegt noch in der Zukunft.' : null
  const ready = a !== null && !problem && (running || b !== null)
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (ready) onSave(a, running ? null : b)
      }}
    >
      <TimeField label="Start" value={from} onChange={setFrom} />
      {!running && <TimeField label="Ende" value={to} onChange={setTo} />}
      <p role="alert" className="text-red-text empty:hidden">{problem}</p>
      <Button type="submit" variant="primary" disabled={!ready} className="w-full">Zeit speichern</Button>
    </form>
  )
}

function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="flex items-center justify-between gap-4">
      <span className="font-semibold">{label}</span>
      <input
        type="time"
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="figures h-14 w-40 rounded-xl border-2 border-line bg-floor px-3 text-center text-xl font-bold outline-none focus:border-accent"
      />
    </label>
  )
}
