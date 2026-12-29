/** Runde Achsenwerte, die min und max einschließen. */
export function niceTicks(min: number, max: number): number[] {
  if (min === max) {
    min = min < 0 ? min - 5 : Math.max(0, min - 5)
    max += 5
  }
  const step = [1, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500].find((s) => (max - min) / s <= 4) ?? 1000
  const first = Math.floor(min / step) * step
  const count = Math.ceil((max - first) / step)
  return Array.from({ length: count + 1 }, (_, i) => first + i * step)
}
