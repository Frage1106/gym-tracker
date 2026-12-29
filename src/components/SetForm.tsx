import { useRef, useState } from 'react'
import type { SetType } from '../db/schema'
import { parseReps, parseWeight, weightToInput } from '../logic/format'
import { Button, NumberField, Segmented } from './ui'

const WEIGHT_STEP = 2.5

export const SET_TYPES: { value: SetType; label: string }[] = [
  { value: 'warmup', label: 'Aufwärmsatz' },
  { value: 'work', label: 'Arbeitssatz' },
]
export const setTypeLabel = (type: SetType) => SET_TYPES.find((t) => t.value === type)!.label

export interface SetTexts {
  weight: string
  reps: string
}

export function SetForm({
  type, onTypeChange, initial, onEdit, submitLabel, onSubmit,
}: {
  type: SetType
  onTypeChange: (type: SetType) => void
  initial: SetTexts
  /** Meldet jede noch nicht gespeicherte Eingabe */
  onEdit?: (texts: SetTexts) => void
  submitLabel: string
  onSubmit: (weight: number, reps: number) => Promise<unknown>
}) {
  const [texts, setTexts] = useState(initial)
  const [error, setError] = useState<{ field: keyof SetTexts; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const weightRef = useRef<HTMLInputElement>(null)
  const repsRef = useRef<HTMLInputElement>(null)
  // Nach dem Speichern steht an derselben Stelle schon der nächste Satz. Ein Doppeltipp darf ihn nicht mitspeichern.
  const [shownAt] = useState(() => performance.now())

  // Mit Minusgewicht wird Unterstützung eingetragen. Sonst hört der Minusknopf bei 0 auf.
  const minWeight = (parseWeight(initial.weight) ?? 0) < 0 ? -999 : 0

  const edit = (change: Partial<SetTexts>) => {
    const next = { ...texts, ...change }
    setTexts(next)
    setError(null)
    onEdit?.(next)
  }

  const submit = async () => {
    if (busy || performance.now() - shownAt < 500) return
    const weight = parseWeight(texts.weight)
    const reps = parseReps(texts.reps)
    if (weight === null) {
      setError({ field: 'weight', text: 'Trag das Gewicht ein, bei Körpergewicht 0.' })
      weightRef.current?.focus()
      return
    }
    if (reps === null) {
      setError({ field: 'reps', text: 'Trag die Wiederholungen ein, mindestens 1.' })
      repsRef.current?.focus()
      return
    }
    setBusy(true)
    await onSubmit(weight, reps)
    setBusy(false)
  }

  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <Segmented label="Satzart" options={SET_TYPES} value={type} onChange={onTypeChange} />
      <NumberField
        label="Gewicht"
        unit="kg"
        decimal
        value={texts.weight}
        invalid={error?.field === 'weight'}
        inputRef={weightRef}
        onChange={(weight) => edit({ weight })}
        onStep={(d) => edit({ weight: weightToInput(Math.min(999, Math.max(minWeight, (parseWeight(texts.weight) ?? 0) + d * WEIGHT_STEP))) })}
      />
      <NumberField
        label="Wdh."
        value={texts.reps}
        invalid={error?.field === 'reps'}
        inputRef={repsRef}
        onChange={(reps) => edit({ reps })}
        onStep={(d) => edit({ reps: String(Math.min(999, Math.max(1, (parseReps(texts.reps) ?? 0) + d))) })}
      />
      <p role="alert" className="text-red-text empty:hidden">{error?.text}</p>
      <Button type="submit" variant="primary" disabled={busy} className="w-full">{submitLabel}</Button>
    </form>
  )
}

/** Blau = Aufwärmsatz, Weiß = Arbeitssatz. Steht immer neben dem ausgeschriebenen Namen. */
export function SetDot({ type }: { type: SetType }) {
  return <span aria-hidden className={`inline-block size-2 shrink-0 rounded-full ${type === 'warmup' ? 'bg-blue' : 'bg-chalk'}`} />
}
