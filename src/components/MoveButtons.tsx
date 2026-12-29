import { ArrowDown, ArrowUp } from 'lucide-react'

export function MoveButtons({ name, first, last, onMove }: { name: string; first: boolean; last: boolean; onMove: (step: -1 | 1) => void }) {
  const style = 'press grid h-14 w-12 place-items-center rounded-xl text-muted disabled:opacity-30'
  return (
    <span className="flex shrink-0 pr-1">
      <button type="button" className={style} disabled={first} onClick={() => onMove(-1)} aria-label={`${name} nach oben`}><ArrowUp aria-hidden size={22} /></button>
      <button type="button" className={style} disabled={last} onClick={() => onMove(1)} aria-label={`${name} nach unten`}><ArrowDown aria-hidden size={22} /></button>
    </span>
  )
}
