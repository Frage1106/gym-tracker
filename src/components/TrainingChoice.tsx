import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createPlanDay } from '../db/actions'
import type { PlanDay } from '../db/schema'
import { attempt } from './Toast'
import { Button, TextField } from './ui'

/** Auswahl aus den angelegten Trainings. */
export function TrainingChoice({ planDays, onChoose }: { planDays: PlanDay[]; onChoose: (id: string) => void }) {
  return (
    <div className="space-y-2">
      {planDays.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => onChoose(p.id)}
          className="press min-h-14 w-full rounded-xl bg-raised px-4 text-left text-[1.0625rem] font-semibold break-words"
        >
          {p.name}
        </button>
      ))}
      <NewTraining />
    </div>
  )
}

/** Neuen Trainingsplan benennen, danach geht es direkt zu den Übungen. */
export function NewTraining({ startOpen = false }: { startOpen?: boolean }) {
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
        await attempt(async () => navigate(`/plan/${await createPlanDay(name)}`))
      }}
    >
      <TextField label="Name des Trainingsplans" value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Oberkörper" maxLength={40} autoFocus={!startOpen} enterKeyHint="done" />
      <Button type="submit" variant="primary" disabled={!name.trim()} className="w-full">Trainingsplan anlegen</Button>
    </form>
  )
}
