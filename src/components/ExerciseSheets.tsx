import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import {
  addPlanExercise, createExercise, DEFAULT_TARGET, removePlanExercise, updateExercise, updatePlanExercise,
  type PlannedExercise, type Target, UserError,
} from '../db/actions'
import { db, MUSCLE_GROUPS } from '../db/schema'
import { formatRest, parseWhole } from '../logic/format'
import { attempt } from './Toast'
import { Button, ConfirmButton, NumberField, Sheet, StepButton, TextField } from './ui'

function MusclePicker({ value, onChange }: { value: string | null; onChange: (group: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 font-semibold">Muskelgruppe</legend>
      <div className="flex flex-wrap gap-2">
        {MUSCLE_GROUPS.map((g) => (
          <button
            key={g}
            type="button"
            aria-pressed={value === g}
            onClick={() => onChange(g)}
            className="press min-h-12 rounded-xl bg-raised px-4 font-semibold aria-pressed:bg-yellow aria-pressed:text-ink"
          >
            {g}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

/** Sätze, Wiederholungen und Pause als Texte, damit Felder beim Tippen kurz leer sein dürfen. */
function useTarget(initial: Target) {
  const [sets, setSets] = useState(String(initial.sets))
  const [repMin, setRepMin] = useState(String(initial.repMin))
  const [repMax, setRepMax] = useState(String(initial.repMax))
  const [restSec, setRestSec] = useState(initial.restSec)
  const step = (text: string, set: (v: string) => void, max: number) => (d: -1 | 1) =>
    set(String(Math.min(max, Math.max(1, (parseWhole(text, 1, max) ?? 0) + d))))

  const stepRest = (d: -1 | 1) => setRestSec(Math.min(900, Math.max(0, restSec + d * 15)))

  const read = (): Target => {
    const s = parseWhole(sets, 1, 20)
    const min = parseWhole(repMin, 1, 100)
    const max = parseWhole(repMax, 1, 100)
    if (s === null) throw new UserError('Trag 1 bis 20 Sätze ein.')
    if (min === null || max === null) throw new UserError('Trag 1 bis 100 Wiederholungen ein.')
    if (min > max) throw new UserError('„Wdh. von“ darf nicht größer sein als „Wdh. bis“.')
    return { sets: s, repMin: min, repMax: max, restSec }
  }

  const fields = (
    <div className="space-y-3">
      <NumberField label="Sätze" value={sets} onChange={setSets} onStep={step(sets, setSets, 20)} />
      <NumberField label="Wdh. von" value={repMin} onChange={setRepMin} onStep={step(repMin, setRepMin, 100)} />
      <NumberField label="Wdh. bis" value={repMax} onChange={setRepMax} onStep={step(repMax, setRepMax, 100)} />
      <div className="flex items-center gap-2">
        <span className="w-16 shrink-0 font-semibold min-[380px]:w-20">Pause</span>
        <StepButton direction={-1} label="Pause verkürzen" onStep={stepRest} />
        <output className="figures flex-1 text-center text-[1.75rem] font-bold">{formatRest(restSec)}</output>
        <StepButton direction={1} label="Pause verlängern" onStep={stepRest} />
      </div>
    </div>
  )
  return { fields, read }
}

export function AddExerciseSheet({ open, planDayId, used, onClose }: { open: boolean; planDayId: string; used: string[]; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Übung hinzufügen">
      <AddExercise planDayId={planDayId} used={used} onDone={onClose} />
    </Sheet>
  )
}

function AddExercise({ planDayId, used, onDone }: { planDayId: string; used: string[]; onDone: () => void }) {
  const exercises = useLiveQuery(() => db.exercises.orderBy('name').toArray()) ?? []
  const [name, setName] = useState('')
  const [picked, setPicked] = useState<{ id: string; name: string } | null>(null)
  const [muscle, setMuscle] = useState<string | null>(null)
  const target = useTarget(DEFAULT_TARGET)

  const query = name.trim().toLowerCase()
  const free = exercises.filter((e) => !used.includes(e.id))
  const matches = free.filter((e) => e.name.toLowerCase().includes(query))
  const exact = exercises.find((e) => e.name.toLowerCase() === query)

  const save = async () => {
    const ok = await attempt(async () => {
      const values = target.read()
      if (!picked && !muscle) throw new UserError('Wähl noch eine Muskelgruppe aus.')
      // Beides zusammen, damit nach einem Fehler keine halbe Übung übrig bleibt
      await db.transaction('rw', db.exercises, db.planExercises, async () => {
        await addPlanExercise(planDayId, picked?.id ?? (await createExercise(name, muscle!)), values)
      })
    })
    if (ok) onDone()
  }

  if (picked) {
    return (
      <div className="space-y-4">
        <p className="text-lg font-bold">{picked.name}</p>
        {target.fields}
        <Button variant="primary" className="w-full" onClick={save}>Übung hinzufügen</Button>
      </div>
    )
  }
  return (
    <div className="space-y-4">
      <TextField label="Name der Übung" value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Bankdrücken" maxLength={60} enterKeyHint="done" />
      {matches.length > 0 && (
        <ul className="max-h-72 space-y-2 overflow-y-auto overscroll-contain">
          {matches.map((e) => (
            <li key={e.id}>
              <button type="button" onClick={() => setPicked(e)} className="press flex min-h-14 w-full items-center justify-between gap-3 rounded-xl bg-raised px-4 text-left">
                <span className="min-w-0 font-semibold break-words">{e.name}</span>
                <span className="shrink-0 text-muted">{e.muscleGroup}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {exact && used.includes(exact.id) && <p className="text-muted">„{exact.name}“ ist schon in diesem Training.</p>}
      {query && !exact && (
        <>
          <MusclePicker value={muscle} onChange={setMuscle} />
          {target.fields}
          <Button variant="primary" className="w-full" onClick={save}>„{name.trim()}“ anlegen</Button>
        </>
      )}
    </div>
  )
}

export function EditExerciseSheet({ item, onClose }: { item: PlannedExercise | null; onClose: () => void }) {
  return (
    <Sheet open={item !== null} onClose={onClose} title="Übung bearbeiten">
      {item && <EditExercise key={item.id} item={item} onDone={onClose} />}
    </Sheet>
  )
}

function EditExercise({ item, onDone }: { item: PlannedExercise; onDone: () => void }) {
  const [name, setName] = useState(item.exercise.name)
  const [muscle, setMuscle] = useState(item.exercise.muscleGroup)
  const target = useTarget(item)
  const save = async () => {
    const ok = await attempt(async () => {
      const values = target.read()
      if (!name.trim()) throw new UserError('Die Übung braucht einen Namen.')
      await db.transaction('rw', db.exercises, db.planExercises, async () => {
        await updateExercise(item.exerciseId, { name, muscleGroup: muscle })
        await updatePlanExercise(item.id, values)
      })
    })
    if (ok) onDone()
  }
  return (
    <div className="space-y-4">
      {target.fields}
      <TextField label="Name der Übung" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} enterKeyHint="done" />
      <MusclePicker value={muscle} onChange={setMuscle} />
      <Button variant="primary" className="w-full" onClick={save}>Änderung speichern</Button>
      <ConfirmButton
        label="Aus dem Training entfernen"
        confirmLabel="Wirklich entfernen?"
        onConfirm={async () => {
          if (await attempt(() => removePlanExercise(item.id))) onDone()
        }}
      />
    </div>
  )
}
