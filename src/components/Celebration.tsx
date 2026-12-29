const CONFETTI: { x: number; y: number; r?: number; dot?: boolean; color: string }[] = [
  { x: 30, y: 58, r: -28, color: 'yellow' },
  { x: 62, y: 16, dot: true, color: 'green' },
  { x: 16, y: 98, r: 52, color: 'blue' },
  { x: 52, y: 122, dot: true, color: 'red-text' },
  { x: 24, y: 142, r: 16, color: 'yellow' },
  { x: 176, y: 12, r: 34, color: 'blue' },
  { x: 206, y: 32, dot: true, color: 'yellow' },
  { x: 224, y: 70, r: 24, color: 'red-text' },
  { x: 220, y: 112, r: -40, color: 'green' },
  { x: 190, y: 130, dot: true, color: 'blue' },
]

/** Figur mit gestemmter Hantel und Konfetti in den Farben der Hantelscheiben. */
export function Celebration() {
  return (
    <svg viewBox="0 0 240 156" aria-hidden className="mx-auto w-60">
      {CONFETTI.map(({ x, y, r = 0, dot, color }) =>
        dot ? (
          <circle key={`${x}${y}`} cx={x} cy={y} r={4.5} fill={`var(--color-${color})`} />
        ) : (
          <rect key={`${x}${y}`} x={x - 7} y={y - 3} width={14} height={6} rx={3} fill={`var(--color-${color})`} transform={`rotate(${r} ${x} ${y})`} />
        ),
      )}
      <g fill="none" stroke="var(--color-chalk)" strokeLinecap="round" strokeLinejoin="round">
        <path d="M62 44H178" strokeWidth={5} />
        <path d="M92 46L100 74L120 84L140 74L148 46" strokeWidth={10} />
        <path d="M112 112L104 146M128 112L136 146" strokeWidth={11} />
      </g>
      <path d="M106 80H134L130 116H110Z" fill="var(--color-chalk)" stroke="var(--color-chalk)" strokeWidth={6} strokeLinejoin="round" />
      <circle cx={120} cy={61} r={10.5} fill="var(--color-chalk)" />
      <rect x={72} y={24} width={9} height={40} rx={3} fill="var(--color-yellow)" />
      <rect x={61} y={31} width={8} height={26} rx={3} fill="var(--color-yellow)" />
      <rect x={159} y={24} width={9} height={40} rx={3} fill="var(--color-yellow)" />
      <rect x={171} y={31} width={8} height={26} rx={3} fill="var(--color-yellow)" />
    </svg>
  )
}
