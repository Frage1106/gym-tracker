import { useLiveQuery } from 'dexie-react-hooks'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { AddExerciseSheet, EditExerciseSheet } from '../components/ExerciseSheets'
import { useBack } from '../components/hooks'
import { MoveButtons } from '../components/MoveButtons'
import { attempt } from '../components/Toast'
import { BackHeader, ConfirmButton, List, Page, SectionTitle, TextField } from '../components/ui'
import { assignWeekday, deletePlanDay, movePlanExercise, plannedExercises, renamePlanDay, type PlannedExercise } from '../db/actions'
import { db, type PlanDay } from '../db/schema'
import { WEEKDAYS, WEEKDAYS_SHORT } from '../logic/date'
import { formatRest } from '../logic/format'
import { repRange } from './TodayPage'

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
                className="press min-h-12 rounded-xl bg-mat font-bold text-muted aria-pressed:bg-yellow aria-pressed:text-ink"
              >
                {short}
              </button>
            )
          })}
        </div>
        {taken.length > 0 && <p className="mt-2 text-muted">Schon vergeben: {taken.join(', ')}. Wählst du so einen Tag, gehört er zu diesem Plan.</p>}
      </fieldset>

      <SectionTitle>Übungen</SectionTitle>
      {items.length > 0 && (
        <div className="mb-3">
          <List>
            {items.map((item, i) => (
              <li key={item.id} className="flex items-center">
                <button type="button" onClick={() => setEditingId(item.id)} aria-haspopup="dialog" className="press min-h-16 min-w-0 flex-1 py-2 pl-4 text-left">
                  <span className="block text-lg leading-snug font-bold break-words">{item.exercise.name}</span>
                  <span className="block text-muted">{item.sets} × {repRange(item)}, Pause {formatRest(item.restSec)}</span>
                </button>
                <MoveButtons name={item.exercise.name} first={i === 0} last={i === items.length - 1} onMove={(step) => attempt(() => movePlanExercise(item.id, step))} />
              </li>
            ))}
          </List>
        </div>
      )}
      <button type="button" onClick={() => setAdding(true)} aria-haspopup="dialog" className="press flex min-h-14 w-full items-center gap-3 rounded-xl border-2 border-dashed border-line px-4 font-semibold">
        <Plus aria-hidden size={22} /> Übung hinzufügen
      </button>

      <div className="mt-8">
        <ConfirmButton
          label="Trainingsplan löschen"
          confirmLabel="Trainingsplan wirklich löschen?"
          onConfirm={async () => {
            if (await attempt(() => deletePlanDay(plan.id))) back()
          }}
        />
        <p className="text-center text-muted">Frühere Einheiten bleiben im Verlauf.</p>
      </div>

      <AddExerciseSheet open={adding} planDayId={plan.id} used={items.map((i) => i.exerciseId)} onClose={() => setAdding(false)} />
      <EditExerciseSheet item={items.find((i) => i.id === editingId) ?? null} onClose={() => setEditingId(null)} />
    </Page>
  )
}
