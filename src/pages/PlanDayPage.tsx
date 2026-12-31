import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { AddExerciseSheet, EditExerciseSheet } from '../components/ExerciseSheets'
import { useBack } from '../components/hooks'
import { MoveButtons } from '../components/MoveButtons'
import { attempt } from '../components/Toast'
import { AddRow, BackHeader, ConfirmButton, Page, SortButton, TextField } from '../components/ui'
import { assignWeekday, deletePlanDay, movePlanExercise, plannedExercises, renamePlanDay, type PlannedExercise } from '../db/actions'
import { db, type PlanDay } from '../db/schema'
import { WEEKDAYS, WEEKDAYS_SHORT } from '../logic/date'
import { formatRest, formatSets } from '../logic/format'

export function PlanDayPage() {
  const { id = '' } = useParams()
  const data = useLiveQuery(async () => {
    const planDays = await db.planDays.toArray()
    return { plan: planDays.find((p) => p.id === id) ?? null, others: planDays.filter((p) => p.id !== id), items: await plannedExercises(id) }
  }, [id])
  if (!data) return <Page>{null}</Page>
  if (!data.plan) return <Page><BackHeader title="Trainingsplan nicht gefunden" fallback="/plan" /></Page>
  return <Editor key={id} plan={data.plan} others={data.others} items={data.items} />
}

function Editor({ plan, others, items }: { plan: PlanDay; others: PlanDay[]; items: PlannedExercise[] }) {
  const back = useBack('/plan')
  const [name, setName] = useState(plan.name)
  const [adding, setAdding] = useState(false)
  const [sorting, setSorting] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const taken = WEEKDAYS_SHORT.flatMap((short, i) => {
    const other = others.find((p) => p.weekdays.includes(i + 1))
    return other ? [`${short} (${other.name})`] : []
  })

  return (
    <Page>
      <BackHeader title={plan.name} subtitle="Trainingsplan bearbeiten" fallback="/plan" />

      <TextField
        label="Name"
        value={name}
        maxLength={40}
        enterKeyHint="done"
        onChange={(e) => {
          setName(e.target.value)
          const next = e.target.value
          if (next.trim()) void attempt(() => renamePlanDay(plan.id, next))
        }}
        onBlur={() => !name.trim() && setName(plan.name)}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />

      <fieldset className="mt-6">
        <legend className="mb-1.5 font-semibold">Trainingstage</legend>
        <div className="grid grid-cols-7 gap-1.5">
          {WEEKDAYS_SHORT.map((short, i) => {
            const on = plan.weekdays.includes(i + 1)
            return (
              <button
                key={short}
                type="button"
                aria-pressed={on}
                aria-label={WEEKDAYS[i]}
                onClick={() => attempt(() => assignWeekday(i + 1, on ? null : plan.id))}
                className="press min-h-12 rounded-full bg-mat font-semibold text-muted aria-pressed:bg-chalk aria-pressed:font-bold aria-pressed:text-floor"
              >
                {short}
              </button>
            )
          })}
        </div>
        {taken.length > 0 && <p className="mt-2 text-muted">Schon vergeben: {taken.join(', ')}. Wählst du so einen Tag, gehört er zu diesem Plan.</p>}
      </fieldset>

      <div className="mt-6 flex min-h-12 items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Übungen</h2>
        {items.length > 1 && <SortButton sorting={sorting} onToggle={() => setSorting(!sorting)} />}
      </div>
      {items.length > 0 && (
        <ul>
          {items.map((item, i) => (
            <li key={item.id} className="flex items-center">
              <button type="button" onClick={() => setEditingId(item.id)} aria-haspopup="dialog" className="press-row min-h-17 min-w-0 flex-1 py-2 text-left">
                <span className="block text-[1.1875rem] leading-snug font-semibold break-words">{item.exercise.name}</span>
                <span className="block text-muted">{formatSets(item)}, Pause {formatRest(item.restSec)}</span>
              </button>
              {sorting && <MoveButtons name={item.exercise.name} first={i === 0} last={i === items.length - 1} onMove={(step) => attempt(() => movePlanExercise(item.id, step))} />}
            </li>
          ))}
        </ul>
      )}
      <AddRow onClick={() => setAdding(true)} aria-haspopup="dialog">Übung hinzufügen</AddRow>

      <div className="mt-8">
        <ConfirmButton
          label="Trainingsplan löschen"
          confirmLabel="Trainingsplan wirklich löschen?"
          onConfirm={async () => {
            if (await attempt(() => deletePlanDay(plan.id))) back()
          }}
        />
        <p className="text-center text-muted">Frühere Einheiten bleiben im Kalender.</p>
      </div>

      <AddExerciseSheet open={adding} planDayId={plan.id} used={items.map((i) => i.exerciseId)} onClose={() => setAdding(false)} />
      <EditExerciseSheet item={items.find((i) => i.id === editingId) ?? null} onClose={() => setEditingId(null)} />
    </Page>
  )
}
