import { Check, Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createPlanDay } from '../db/actions'
import type { PlanDay } from '../db/schema'
import { attempt } from './Toast'
import { Button, TextField } from './ui'

/** Auswahl aus den angelegten Trainings, auf Wunsch mit Ruhetag. */
export function TrainingChoice({
  planDays, selected, restOption = false, weekday = null, onChoose,
}: {
  planDays: PlanDay[]
  selected?: string | null
  restOption?: boolean
  /** Ein hier neu angelegtes Training kommt gleich auf diesen Wochentag */
  weekday?: number | null
  onChoose: (id: string) => void
}) {
  const options = [...planDays.map((p) => ({ id: p.id, name: p.name })), ...(restOption ? [{ id: '', name: 'Ruhetag' }] : [])]
  return (
    <div className="space-y-2">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChoose(o.id)}
          className="press flex min-h-14 w-full items-center justify-between gap-3 rounded-xl bg-raised px-4 text-left text-[1.0625rem] font-semibold"
        >
          <span className="min-w-0 break-words">{o.name}</span>
          {selected !== undefined && (selected ?? '') === o.id && <Check aria-label="ausgewählt" size={22} className="shrink-0 text-yellow" />}
        </button>
      ))}
      <NewTraining weekday={weekday} />
    </div>
  )
}

/** Neuen Trainingsplan benennen, danach geht es direkt zu den Übungen. */
export function NewTraining({ weekday = null, startOpen = false }: { weekday?: number | null; startOpen?: boolean }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(startOpen)
  const [name, setName] = useState('')
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="press flex min-h-14 w-full items-center gap-3 rounded-xl border-2 border-dashed border-line px-4 font-semibold">
        <Plus aria-hidden size={22} /> Neuen Trainingsplan anlegen
      </button>
    )
  }
  return (
    <form
      className="space-y-3 pt-1 text-chalk"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!name.trim()) return
        await attempt(async () => navigate(`/plan/${await createPlanDay(name, weekday)}`))
      }}
    >
      <TextField label="Name des Trainingsplans" value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Oberkörper" maxLength={40} autoFocus={!startOpen} enterKeyHint="done" />
      <Button type="submit" variant="primary" disabled={!name.trim()} className="w-full">Trainingsplan anlegen</Button>
    </form>
  )
}
