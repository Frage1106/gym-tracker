import { formatNumber } from '../logic/format'

/** Waagerechte Balken mit Name und Zahl, der längste füllt die Breite. */
export function BarRows({ rows }: { rows: { label: string; value: number }[] }) {
  const most = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className="space-y-2.5 rounded-2xl bg-mat p-4">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[6.25rem_1fr_minmax(2rem,auto)] items-center gap-2">
          <span className="leading-tight break-words">{r.label}</span>
          <span aria-hidden className="h-4 rounded-r bg-green" style={{ width: `${(r.value / most) * 100}%` }} />
          <span className="figures text-right text-lg font-bold">{formatNumber(r.value)}</span>
        </li>
      ))}
    </ul>
  )
}
