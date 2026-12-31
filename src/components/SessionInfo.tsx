import { useState, type ReactNode } from 'react'
import { setTimes, updateSession, type SessionRef } from '../db/actions'
import type { Session } from '../db/schema'
import { formatDay, formatTime, timeOn, toDateKey, WEEKDAYS_SHORT, weekdayOf, type DateKey } from '../logic/date'
import { formatDuration, parseWeight, weightToInput } from '../logic/format'
import { isRunning } from '../logic/week'
import { DurationSheet } from './DurationSheet'
import { attempt } from './Toast'
import { Button, Sheet } from './ui'

/** Zeiten, Körpergewicht und Notiz einer Einheit. */
export function SessionInfoSheet({ open: shown, title, at, session, today, readOnly, onClose }: {
  open: boolean
  title: string
  at: SessionRef
  session: Session | null
  today: DateKey
  readOnly: boolean
  onClose: () => void
}) {
  const [open, setOpen] = useState<'times' | 'duration' | null>(null)
  const { date } = at
  const running = session !== null && isRunning(session)
  // Vor dem ersten Start ergeben sich die Zeiten aus dem Timer.
  const fixed = readOnly || (date === today && (session === null || (session.start === null && session.durationSec === null)))
  const save = (changes: Parameters<typeof updateSession>[1]) => attempt(() => updateSession(at, changes))
  const moment = (ms: number | null) => {
    if (ms === null) return '–'
    const key = toDateKey(new Date(ms))
    return key === date ? `${formatTime(ms)} Uhr` : `${WEEKDAYS_SHORT[weekdayOf(key) - 1]}. ${formatDay(key, today)}, ${formatTime(ms)}`
  }

  return (
    <>
      <Sheet open={shown} onClose={onClose} title={title}>
        <BodyWeight value={session?.bodyweight ?? null} disabled={readOnly} onSave={(bodyweight) => save({ bodyweight })} />
        <InfoButton label="Start" value={moment(session?.start ?? null)} disabled={fixed} onClick={() => setOpen('times')} />
        <InfoButton label="Ende" value={moment(session?.end ?? null)} disabled={fixed || running} onClick={() => setOpen('times')} />
        {!running && !fixed && (
          <InfoButton label="Dauer" value={session?.durationSec == null ? '–' : formatDuration(session.durationSec)} onClick={() => setOpen('duration')} />
        )}
        <Note initial={session?.note ?? ''} disabled={readOnly} onSave={(note) => save({ note })} />
        <Button variant="primary" className="mt-5 w-full" onClick={onClose}>Fertig</Button>
      </Sheet>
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
    </>
  )
}

function InfoButton({ label, value, disabled = false, onClick }: { label: string; value: ReactNode; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} aria-haspopup="dialog" className="press-row flex min-h-14 w-full items-center justify-between gap-3 text-left text-[1.0625rem]">
      <span className="font-semibold">{label}</span>
      <span className="figures text-right text-lg text-muted">{value}</span>
    </button>
  )
}

/** Speichert bei jeder gültigen Eingabe. */
function BodyWeight({ value, disabled, onSave }: { value: number | null; disabled: boolean; onSave: (kg: number | null) => void }) {
  const [text, setText] = useState<string | null>(null)
  return (
    <label className="flex min-h-14 items-center justify-between gap-3 text-[1.0625rem]">
      <span className="font-semibold">Körpergewicht</span>
      <span className="figures flex items-center gap-1.5 text-lg text-muted">
        <input
          value={text ?? weightToInput(value)}
          disabled={disabled}
          inputMode="decimal"
          enterKeyHint="done"
          autoComplete="off"
          placeholder="–"
          className="h-12 w-24 rounded-lg border-2 border-line bg-floor px-2.5 text-right text-xl font-semibold text-chalk outline-none placeholder:text-muted focus:border-chalk"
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
function Note({ initial, disabled, onSave }: { initial: string; disabled: boolean; onSave: (note: string) => void }) {
  const [text, setText] = useState(initial)
  return (
    <label className="mt-2 block text-[1.0625rem]">
      <span className="mb-1.5 block font-semibold">Notiz</span>
      <textarea
      value={text}
      disabled={disabled}
      onChange={(e) => {
        setText(e.target.value)
        onSave(e.target.value)
      }}
      rows={3}
      maxLength={2000}
      className="block w-full rounded-xl border-2 border-line bg-floor px-4 py-3 outline-none focus:border-chalk"
      />
    </label>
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
        className="figures h-14 w-40 rounded-xl border-2 border-line bg-floor px-3 text-center text-xl font-bold outline-none focus:border-chalk"
      />
    </label>
  )
}
