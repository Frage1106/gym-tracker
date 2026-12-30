import { formatNumber } from '../logic/format'

/** Waagerechte Balken mit Name und Zahl, der längste füllt die Breite. */
export function BarRows({ rows }: { rows: { label: string; value: number }[] }) {
  const most = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[7rem_1fr_minmax(1.75rem,auto)] items-center gap-2">
          <span className="leading-tight break-words">{r.label}</span>
          <span aria-hidden className="h-2.5 rounded-r-sm bg-muted" style={{ width: `${(r.value / most) * 100}%` }} />
          <span className="figures text-right text-lg leading-tight font-semibold">{formatNumber(r.value)}</span>
        </li>
      ))}
    </ul>
  )
}
