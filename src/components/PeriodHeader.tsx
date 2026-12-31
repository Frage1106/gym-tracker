import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'

export interface Paging {
  previousLabel: string
  /** null: in diese Richtung geht es nicht weiter */
  onPrevious: (() => void) | null
  nextLabel: string
  onNext: (() => void) | null
}

/** Der Zeitraum als Überschrift, daneben Pfeile zum Blättern, darunter die Auswahl der Ansicht. */
export function PeriodHeader({ page, title, paging, tabs }: { page: string; title: string; paging: Paging | null; tabs: ReactNode }) {
  const button = 'press grid size-12 place-items-center rounded-full disabled:text-line'
  return (
    <header className="mb-3">
      <div className="-mr-3.5 flex min-h-12 items-center justify-between gap-2">
        <h1 aria-live="polite" className="title figures text-[clamp(1.375rem,6.9vw,1.75rem)]"><span className="sr-only">{page}, </span>{title}</h1>
        {paging && (
          <div className="flex shrink-0">
            <button type="button" aria-label={paging.previousLabel} onClick={() => paging.onPrevious?.()} disabled={paging.onPrevious === null} className={button}><ChevronLeft aria-hidden size={26} /></button>
            <button type="button" aria-label={paging.nextLabel} onClick={() => paging.onNext?.()} disabled={paging.onNext === null} className={button}><ChevronRight aria-hidden size={26} /></button>
          </div>
        )}
      </div>
      {tabs}
    </header>
  )
}
