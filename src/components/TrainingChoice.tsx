import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createPlanDay } from '../db/actions'
import type { PlanDay } from '../db/schema'
import { attempt } from './Toast'
import { AddRow, Button, TextField } from './ui'

/** Auswahl aus den angelegten Trainings. */
export function TrainingChoice({ planDays, onChoose }: { planDays: PlanDay[]; onChoose: (id: string) => void }) {
  return (
    <div>
      {planDays.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => onChoose(p.id)}
          className="press-row block min-h-14 w-full text-left text-xl font-bold break-words"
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
  if (!open) return <AddRow onClick={() => setOpen(true)}>Neuer Trainingsplan</AddRow>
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
