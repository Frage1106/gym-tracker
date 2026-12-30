import { useState } from 'react'

export interface ChartBar {
  label: string
  title: string
  value: number
}

/** So viele Balken haben Platz für ihre Zahl. Bei mehr zeigt nur der angetippte seine. */
const MAX_LABELED = 7

/** Ein Balken je Tag, Woche, Monat oder Jahr, ohne Achse: Die Zahlen stehen direkt an den Balken. */
export function StatsChart({ title, bars, current, format, short }: {
  title: string
  bars: ChartBar[]
  /** Balken, in dem heute liegt, sonst -1 */
  current: number
  format: (value: number) => string
  /** Kurz genug für den Platz über einem Balken */
  short: (value: number, max: number) => string
}) {
  const [selected, setSelected] = useState(() => (current >= 0 ? current : Math.max(0, bars.findLastIndex((b) => b.value > 0))))
  const labeled = bars.length <= MAX_LABELED
  const max = Math.max(1, ...bars.map((b) => b.value))
  const strong = labeled ? current : selected
  // Bei vielen Balken bekommt nur jeder zweite, dritte … eine Beschriftung, der letzte immer.
  const every = labeled ? 1 : Math.ceil(bars.length / (bars[0]!.label.length > 3 ? 6 : 12))

  const select = (i: number) => setSelected(Math.min(bars.length - 1, Math.max(0, i)))
  const point = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    select(Math.floor(((e.clientX - box.left) / box.width) * bars.length))
  }
  const a11y = labeled
    ? { role: 'img', 'aria-label': `${title}: ${bars.map((b) => `${b.title} ${format(b.value)}`).join(', ')}` }
    : {
        role: 'slider', tabIndex: 0, 'aria-label': title, 'aria-valuemin': 1, 'aria-valuemax': bars.length, 'aria-valuenow': selected + 1,
        'aria-valuetext': `${bars[selected]!.title}: ${format(bars[selected]!.value)}`,
        onPointerDown: point,
        onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => (e.pointerType === 'mouse' || e.buttons > 0) && point(e),
        onKeyDown: (e: React.KeyboardEvent) => {
          const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
          if (!step) return
          e.preventDefault()
          select(selected + step)
        },
      }

  return (
    <figure>
      {!labeled && (
        <figcaption className="figures mt-2 flex justify-between gap-3 font-semibold">
          <span>{bars[selected]!.title}</span>
          <span>{format(bars[selected]!.value)}</span>
        </figcaption>
      )}
      <div {...a11y} className="figures flex touch-pan-y pt-4 text-center select-none">
        {bars.map((b, i) => (
          <div key={b.title} className={`flex min-w-0 flex-1 flex-col items-center ${labeled ? 'px-1' : 'px-px'}`}>
            <div className="flex h-34 w-full flex-col items-center justify-end">
              {labeled && b.value > 0 && <span className={`mb-1 text-[0.9375rem] leading-none font-bold whitespace-nowrap ${bars.length > 5 ? '[font-stretch:75%]' : ''}`}>{short(b.value, max)}</span>}
              <span
                className={`w-full max-w-14 transition-colors duration-150 ${b.value > 0 ? 'min-h-1 rounded-t-[0.3125rem]' : 'h-0.5'} ${b.value === 0 ? 'bg-raised' : i === strong || strong < 0 ? 'bg-chalk' : 'bg-muted'}`}
                style={b.value > 0 ? { height: `${(b.value / max) * (labeled ? 86 : 100)}%` } : undefined}
              />
            </div>
            <span className={`mt-1.5 h-4 text-[0.8125rem] leading-tight whitespace-nowrap ${i === strong ? 'font-bold' : 'text-muted'}`}>
              {(bars.length - 1 - i) % every === 0 && b.label}
            </span>
          </div>
        ))}
      </div>
    </figure>
  )
}
