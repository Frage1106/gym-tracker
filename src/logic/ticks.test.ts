import { expect, it } from 'vitest'
import { niceTicks } from './ticks'

it('Achsenwerte schließen alle Gewichte ein', () => {
  for (const [min, max] of [[60, 82.5], [80, 80], [0, 0], [12.5, 14], [7.25, 999]] as const) {
    const t = niceTicks(min, max)
    expect(t[0]!).toBeLessThanOrEqual(min)
    expect(t.at(-1)!).toBeGreaterThanOrEqual(max)
    expect(t[0]!).toBeGreaterThanOrEqual(0)
    expect(t.length).toBeGreaterThan(1)
    expect(t.length).toBeLessThanOrEqual(6)
  }
})
