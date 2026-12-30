import { fromDateKey, type DateKey } from '../logic/date'
import type { DayStatus } from '../logic/week'

export const STATUS_TEXT: Record<DayStatus, string> = {
  done: 'erledigt',
  running: 'läuft gerade',
  started: 'angefangen',
  planned: 'geplant',
  missed: 'nicht eingetragen',
  rest: 'Ruhetag',
}

const LOOK: Record<DayStatus, string> = {
  done: 'bg-green font-bold text-on-green',
  running: 'border-2 border-green font-bold',
  started: 'border-2 border-green font-bold',
  planned: 'border-2 border-chalk font-bold',
  missed: 'border-2 border-dashed border-line font-medium',
  rest: 'font-medium',
}

/** Tag des Monats im Kreis: voll = erledigt, Ring = geplant, ohne Kreis = Ruhetag. */
export function DayCircle({ date, status }: { date: DateKey; status: DayStatus }) {
  return <span className={`figures grid size-9 shrink-0 place-items-center rounded-full text-lg leading-none ${LOOK[status]}`}>{fromDateKey(date).getDate()}</span>
}
