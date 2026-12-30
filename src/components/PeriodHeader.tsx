import { ChevronLeft, ChevronRight } from 'lucide-react'

/** Blättern zwischen Wochen, Monaten oder Jahren. null: in diese Richtung geht es nicht weiter. */
export function PeriodHeader({ title, subtitle, previousLabel, onPrevious, nextLabel, onNext }: {
  title: string
  subtitle?: string
  previousLabel: string
  onPrevious: (() => void) | null
  nextLabel: string
  onNext: (() => void) | null
}) {
  const button = 'press grid size-13 shrink-0 place-items-center rounded-xl bg-mat disabled:opacity-35'
  return (
    <div className="mb-4 flex items-center justify-between gap-2">
      <button type="button" aria-label={previousLabel} onClick={() => onPrevious?.()} disabled={onPrevious === null} className={button}><ChevronLeft aria-hidden size={26} /></button>
      <p className="text-center" aria-live="polite">
        <span className="block text-lg font-bold">{title}</span>
        {subtitle && <span className="text-muted">{subtitle}</span>}
      </p>
      <button type="button" aria-label={nextLabel} onClick={() => onNext?.()} disabled={onNext === null} className={button}><ChevronRight aria-hidden size={26} /></button>
    </div>
  )
}
