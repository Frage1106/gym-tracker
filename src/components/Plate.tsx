import type { DayStatus } from '../logic/week'

export const STATUS_TEXT: Record<DayStatus, string> = {
  done: 'erledigt',
  running: 'läuft gerade',
  started: 'angefangen',
  planned: 'geplant',
  missed: 'nicht eingetragen',
  rest: 'Ruhetag',
}

/** Hantelscheibe als Tagessymbol: voll = erledigt, Ring = geplant, Punkt = frei. */
export function Plate({ status, size = 40 }: { status: DayStatus; size?: number }) {
  const filled = status === 'done' || status === 'running'
  const color = { done: 'text-green', running: 'text-yellow', started: 'text-yellow', planned: 'text-yellow', missed: 'text-muted', rest: 'text-line' }[status]
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden className={`shrink-0 ${color}`}>
      {status === 'rest' && <circle cx="20" cy="20" r="4" fill="currentColor" />}
      {filled && (
        <>
          <circle cx="20" cy="20" r="18" fill="currentColor" />
          <circle cx="20" cy="20" r="12.5" fill="none" stroke="var(--color-floor)" strokeWidth="1.5" opacity=".75" />
          <circle cx="20" cy="20" r="4" fill="var(--color-floor)" />
        </>
      )}
      {!filled && status !== 'rest' && (
        <>
          <circle cx="20" cy="20" r="16.5" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray={status === 'missed' ? '5 5.4' : undefined} />
          <circle cx="20" cy="20" r="4" fill="currentColor" />
        </>
      )}
    </svg>
  )
}
