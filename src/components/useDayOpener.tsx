import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import type { PlanDay, Session } from '../db/schema'
import { formatRelative, type DateKey } from '../logic/date'
import { isRunning, isTimerPending, plannedFor } from '../logic/week'
import { TrainingChoice } from './TrainingChoice'
import { Sheet } from './ui'

/**
 * Ein Tipp auf einen Tag: erledigte Einheit ansehen, geplantes Training öffnen
 * oder an einem freien Tag ein Training auswählen.
 */
export function useDayOpener(today: DateKey, sessions: Session[], planDays: PlanDay[]): {
  openDay: (date: DateKey, usePlan?: boolean) => void
  chooser: ReactNode
} {
  const navigate = useNavigate()
  const [choosing, setChoosing] = useState<DateKey | null>(null)

  const openDay = (date: DateKey, usePlan = true) => {
    const own = sessions.filter((s) => s.date === date)
    const active = own.find((s) => isRunning(s) || isTimerPending(s, today))
    if (active) return navigate(`/training/${date}/${active.planDayId}`)
    if (own[0]) return navigate(`/einheit/${own[0].id}`)
    const plan = usePlan ? plannedFor(date, planDays) : null
    if (plan) return navigate(`/training/${date}/${plan.id}`)
    if (date > today) return navigate('/plan')
    setChoosing(date)
  }

  const chooser = (
    <Sheet open={choosing !== null} onClose={() => setChoosing(null)} title={choosing ? `Training für ${formatRelative(choosing, today)}` : ''}>
      <TrainingChoice planDays={planDays} onChoose={(id) => navigate(`/training/${choosing}/${id}`)} />
    </Sheet>
  )
  return { openDay, chooser }
}
