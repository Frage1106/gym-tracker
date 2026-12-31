/** Dauer einer Feder bis zum Stillstand. Nach etwa 200 ms ist sie schon fast am Ziel. */
export const SPRING_MS = 480
const RATE = 18.75

/**
 * Feder ohne Nachschwingen, als Dauer und Verlauf für `transition`.
 * velocity ist das Tempo beim Loslassen geteilt durch die restliche Strecke (pro Sekunde): So geht es genau so schnell weiter,
 * wie der Finger war. Ohne Tempo entspricht sie `--ease-spring` in index.css.
 */
export function spring(velocity = 0): string {
  const v = Math.max(-3 * RATE, Math.min(3 * RATE, velocity))
  const points = Array.from({ length: 25 }, (_, i) => {
    const t = ((i / 24) * SPRING_MS) / 1000
    return i === 24 ? 1 : Number((1 - (1 + (RATE - v) * t) * Math.exp(-RATE * t)).toFixed(4))
  })
  return `${SPRING_MS}ms linear(${points.join(', ')})`
}

/** Wie weit der Schwung noch trägt, in Pixeln. Näher an 1 rollt es länger aus. */
export const project = (velocity: number, rate = 0.998) => ((velocity / 1000) * rate) / (1 - rate)

/** Hinter der Grenze folgt das Element immer schwerer, statt hart anzuhalten. */
export const rubberband = (over: number, size: number) => (over * size * 0.55) / (size + 0.55 * Math.abs(over))

/** Tempo des Fingers aus den letzten 80 ms, in Pixeln pro Sekunde. */
export function trackSpeed() {
  let points: { t: number; at: number }[] = []
  const recent = (now: number) => points.filter((p) => now - p.t <= 80)
  return {
    add(t: number, at: number) {
      points = [...recent(t), { t, at }]
    },
    at(now: number) {
      const last = recent(now)
      const [a, b] = [last[0], last.at(-1)]
      return a && b && b.t > a.t ? ((b.at - a.at) / (b.t - a.t)) * 1000 : 0
    },
  }
}
