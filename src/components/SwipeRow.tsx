import { Star, StarOff } from 'lucide-react'
import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react'
import { project, rubberband, spring, trackSpeed } from '../logic/motion'

const DELETE_WIDTH = 104
const FAVORITE_AT = 76
/** So lange dauert es, bis die Zeile sichtbar wieder an ihrem Platz ist */
const SETTLE_MS = 300
/** Eine Zeile rollt kürzer aus als ein Fenster. */
const carry = (velocity: number) => project(velocity, 0.99)

interface Drag {
  startX: number
  startY: number
  /** Verschiebung der Zeile beim Losziehen, null = Richtung steht noch nicht fest */
  from: number | null
  speed: ReturnType<typeof trackSpeed>
}

/** Jenseits der Grenze folgt die Zeile nur noch schwer. */
const resist = (x: number, limit: number) => (Math.abs(x) <= limit ? x : Math.sign(x) * (limit + rubberband(Math.abs(x) - limit, 100)))

/** Listenzeile: nach rechts wischen setzt oder entfernt den Favoriten, nach links zeigt den Knopf zum Löschen. */
export function SwipeRow({
  favorite, stage, open, onOpenChange, onFavorite, onDelete, children,
}: {
  favorite: boolean
  /** Hervorgehoben, weil heute dran */
  stage: boolean
  /** Der Knopf zum Löschen ist sichtbar */
  open: boolean
  onOpenChange: (open: boolean) => void
  onFavorite: () => void
  onDelete: () => void
  children: ReactNode
}) {
  const row = useRef<HTMLLIElement>(null)
  const front = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const swiped = useRef(false)

  // Beim Ziehen direkt am Element, damit die Zeile ohne Neuzeichnen am Finger bleibt.
  const position = () => new DOMMatrix(getComputedStyle(front.current!).transform).m41
  // Wohin sie gerade gleitet, null = am Finger. Ein zweiter Aufruf mit demselben Ziel würde den Schwung abschneiden.
  const target = useRef<number | null>(0)
  const settle = (x: number, velocity = 0) => {
    if (target.current === x) return
    target.current = x
    const left = x - position()
    front.current!.style.transition = `transform ${spring(Math.abs(left) > 1 ? velocity / left : 0)}`
    front.current!.style.transform = `translateX(${x}px)`
  }

  useEffect(() => {
    if (open) row.current!.dataset.side = 'delete'
    settle(open ? -DELETE_WIDTH : 0)
    if (!open) return
    const closeOutside = (e: Event) => {
      if (!row.current!.contains(e.target as Node)) onOpenChange(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [open])

  const onPointerDown = (e: PointerEvent) => {
    swiped.current = false
    if (!e.isPrimary || e.button !== 0) return
    drag.current = { startX: e.clientX, startY: e.clientY, from: null, speed: trackSpeed() }
  }

  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current
    if (!d || !e.isPrimary) return
    if (d.from === null) {
      const [dx, dy] = [Math.abs(e.clientX - d.startX), Math.abs(e.clientY - d.startY)]
      if (dx < 8 && dy < 8) return
      if (dy >= dx) {
        drag.current = null
        return
      }
      d.from = position()
      d.startX = e.clientX
      swiped.current = true
      front.current!.setPointerCapture(e.pointerId)
      front.current!.style.transition = 'none'
      target.current = null
    }
    const raw = d.from + e.clientX - d.startX
    // Aus der offenen Stellung führt der Weg nach rechts nur zurück, nicht gleich zum Favoriten.
    const x = raw > 0 ? (d.from < 0 ? rubberband(raw, 100) : resist(raw, FAVORITE_AT + 12)) : resist(raw, DELETE_WIDTH)
    front.current!.style.transform = `translateX(${x}px)`
    if (x !== 0) row.current!.dataset.side = x > 0 ? 'favorite' : 'delete'
    row.current!.toggleAttribute('data-armed', d.from >= 0 && x >= FAVORITE_AT)
    d.speed.add(e.timeStamp, e.clientX)
  }

  const onPointerUp = (e: PointerEvent) => {
    const d = drag.current
    drag.current = null
    if (!d || d.from === null) return
    const x = position()
    const velocity = d.speed.at(e.timeStamp)
    if (x > 0) {
      settle(0, velocity)
      onOpenChange(false)
      // Erst zurückgleiten, dann umsortieren
      if (d.from >= 0 && (x >= FAVORITE_AT || x + carry(velocity) >= FAVORITE_AT)) setTimeout(onFavorite, SETTLE_MS)
      return
    }
    const show = x + carry(velocity) < -DELETE_WIDTH / 2
    settle(show ? -DELETE_WIDTH : 0, velocity)
    onOpenChange(show)
  }

  const onPointerCancel = () => {
    if (drag.current && drag.current.from !== null) settle(open ? -DELETE_WIDTH : 0)
    drag.current = null
  }

  return (
    <li ref={row} className={`group/swipe relative overflow-hidden ${stage ? 'stage -mx-4 my-1 rounded-[1.125rem]' : '-mx-6'}`}>
      <div
        aria-hidden
        className="invisible absolute inset-y-0 left-0 flex w-1/2 items-center bg-raised pl-6 text-muted transition-colors duration-150 group-data-armed/swipe:bg-yellow group-data-armed/swipe:text-ink group-data-[side=favorite]/swipe:visible"
      >
        {favorite ? <StarOff size={28} /> : <Star size={28} className="group-data-armed/swipe:fill-current" />}
      </div>
      <button
        type="button"
        onClick={onDelete}
        className="invisible absolute inset-y-0 right-0 flex w-1/2 items-center justify-end bg-red font-bold text-on-red group-data-[side=delete]/swipe:visible"
      >
        <span className="w-26 text-center">Löschen</span>
      </button>
      <div
        ref={front}
        className={`relative flex touch-pan-y items-center bg-floor select-none [-webkit-touch-callout:none] ${stage ? 'px-4' : 'px-6'}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onDragStart={(e) => e.preventDefault()}
        onTransitionEnd={(e) => {
          if (e.target !== front.current || drag.current?.from != null || position() !== 0) return
          delete row.current!.dataset.side
          row.current!.removeAttribute('data-armed')
        }}
        onClickCapture={(e) => {
          // Nach dem Wischen soll nichts aufgehen, bei offener Zeile schließt ein Tipp sie nur.
          if (!swiped.current && !open) return
          e.preventDefault()
          e.stopPropagation()
          if (!swiped.current) onOpenChange(false)
          swiped.current = false
        }}
      >
        {children}
      </div>
    </li>
  )
}
