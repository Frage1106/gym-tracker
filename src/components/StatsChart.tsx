import { useState } from 'react'

const W = 358
const H = 176
const M = { top: 10, right: 8, bottom: 24, left: 46 }

export interface ChartBar {
  label: string
  title: string
  value: number
}

/** Ein Balken je Tag, Woche, Monat oder Jahr. Der gewählte steht oben als Text, damit der Finger ihn nicht verdeckt. */
export function StatsChart({ title, bars, ticks, format, formatTick }: {
  title: string
  bars: ChartBar[]
  ticks: number[]
  format: (value: number) => string
  formatTick: (value: number) => string
}) {
  const [selected, setSelected] = useState(() => Math.max(0, bars.findLastIndex((b) => b.value > 0)))
  const current = bars[selected]!
  const slot = (W - M.left - M.right) / bars.length
  const width = Math.min(28, slot * 0.75)
  const x = (i: number) => M.left + slot * (i + 0.5)
  const y = (v: number) => H - M.bottom - (v / ticks.at(-1)!) * (H - M.top - M.bottom)
  // Bei vielen Balken bekommt nur jeder zweite, dritte … eine Beschriftung, der letzte immer.
  const every = Math.ceil(bars.length / (bars[0]!.label.length > 3 ? 6 : 12))

  const select = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const i = Math.floor((((e.clientX - box.left) / box.width) * W - M.left) / slot)
    setSelected(Math.min(bars.length - 1, Math.max(0, i)))
  }

  return (
    <figure className="mt-2 rounded-2xl bg-mat p-4">
      <figcaption>
        <span className="block text-muted">{title}</span>
        <span className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="font-semibold">{current.title}</span>
          <span className="figures text-lg font-bold">{format(current.value)}</span>
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-2 block w-full touch-pan-y select-none"
        role="slider"
        tabIndex={0}
        aria-label={title}
        aria-valuemin={1}
        aria-valuemax={bars.length}
        aria-valuenow={selected + 1}
        aria-valuetext={`${current.title}: ${format(current.value)}`}
        onPointerDown={select}
        onPointerMove={(e) => (e.pointerType === 'mouse' || e.buttons > 0) && select(e)}
        onKeyDown={(e) => {
          const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
          if (step) {
            e.preventDefault()
            setSelected(Math.min(bars.length - 1, Math.max(0, selected + step)))
          }
        }}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeWidth="1" />
            <text x={M.left - 8} y={y(t) + 4} textAnchor="end" fontSize="12" fill="var(--color-muted)" className="figures">{formatTick(t)}</text>
          </g>
        ))}
        {bars.map((b, i) => {
          const height = y(0) - y(b.value)
          const r = Math.min(4, width / 2, height)
          return (
            <g key={b.title}>
              {height > 0 && (
                <path
                  d={`M${x(i) - width / 2},${y(0)} v${r - height} q0,${-r} ${r},${-r} h${width - 2 * r} q${r},0 ${r},${r} v${height - r} z`}
                  style={{ fill: i === selected ? 'var(--color-green)' : 'color-mix(in oklab, var(--color-green) 60%, var(--color-mat))' }}
                />
              )}
              {(bars.length - 1 - i) % every === 0 && (
                <text
                  x={x(i)} y={H - 6} textAnchor="middle" fontSize="12" className="figures"
                  fill={i === selected ? 'var(--color-chalk)' : 'var(--color-muted)'} fontWeight={i === selected ? 700 : 400}
                >
                  {b.label}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </figure>
  )
}
