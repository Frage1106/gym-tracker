import { useState } from 'react'
import { formatDayMonth, formatLong, fromDateKey, type DateKey } from '../logic/date'
import { formatNumber } from '../logic/format'
import { niceTicks } from '../logic/ticks'

export interface WeightPoint {
  date: DateKey
  weight: number
  reps: number
}

const W = 358
const H = 190
const M = { top: 14, right: 14, bottom: 26, left: 40 }

/** Schwerster Arbeitssatz je Einheit. Der gewählte Punkt steht oben als Text, damit der Finger ihn nicht verdeckt. */
export function WeightChart({ points }: { points: WeightPoint[] }) {
  const [selected, setSelected] = useState(points.length - 1)
  const current = points[selected]!
  const times = points.map((p) => fromDateKey(p.date).getTime())
  const t0 = times[0]!
  const t1 = times.at(-1)!
  const weights = points.map((p) => p.weight)
  const ticks = niceTicks(Math.min(...weights), Math.max(...weights))
  const y0 = ticks[0]!
  const y1 = ticks.at(-1)!
  const x = (t: number) => (t1 === t0 ? (M.left + W - M.right) / 2 : M.left + ((t - t0) / (t1 - t0)) * (W - M.left - M.right))
  const y = (w: number) => H - M.bottom - ((w - y0) / (y1 - y0)) * (H - M.top - M.bottom)

  const select = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - box.left) / box.width) * W
    let nearest = 0
    times.forEach((t, i) => {
      if (Math.abs(x(t) - px) < Math.abs(x(times[nearest]!) - px)) nearest = i
    })
    setSelected(nearest)
  }

  return (
    <figure className="rounded-2xl bg-mat p-4">
      <figcaption>
        <span className="block text-muted">Schwerster Arbeitssatz am {formatLong(current.date)}</span>
        <span className="figures block text-[2rem] leading-tight font-bold">{formatNumber(current.weight)} kg × {current.reps}</span>
      </figcaption>
      {points.length > 1 && (
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="mt-3 block w-full touch-pan-y select-none"
          role="slider"
          tabIndex={0}
          aria-label="Gewichtsverlauf"
          aria-valuemin={1}
          aria-valuemax={points.length}
          aria-valuenow={selected + 1}
          aria-valuetext={`${formatLong(current.date)}: ${formatNumber(current.weight)} kg × ${current.reps}`}
          onPointerDown={select}
          onPointerMove={(e) => (e.pointerType === 'mouse' || e.buttons > 0) && select(e)}
          onKeyDown={(e) => {
            const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
            if (step) {
              e.preventDefault()
              setSelected(Math.min(points.length - 1, Math.max(0, selected + step)))
            }
          }}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeWidth="1" />
              <text x={M.left - 8} y={y(t) + 4} textAnchor="end" fontSize="12" fill="var(--color-muted)" className="figures">{formatNumber(t)}</text>
            </g>
          ))}
          <line x1={x(times[selected]!)} x2={x(times[selected]!)} y1={M.top} y2={H - M.bottom} stroke="var(--color-muted)" strokeWidth="1" />
          <polyline
            points={points.map((p, i) => `${x(times[i]!)},${y(p.weight)}`).join(' ')}
            fill="none" stroke="var(--color-yellow)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"
          />
          {points.map((p, i) => (i === selected || points.length <= 20) && (
            <circle key={p.date + i} cx={x(times[i]!)} cy={y(p.weight)} r={i === selected ? 6 : 4} fill="var(--color-yellow)" stroke="var(--color-mat)" strokeWidth="2" />
          ))}
          <text x={M.left} y={H - 6} fontSize="12" fill="var(--color-muted)">{formatDayMonth(points[0]!.date)}</text>
          {t1 !== t0 && <text x={W - M.right} y={H - 6} textAnchor="end" fontSize="12" fill="var(--color-muted)">{formatDayMonth(points.at(-1)!.date)}</text>}
        </svg>
      )}
    </figure>
  )
}
