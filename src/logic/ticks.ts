/** Runde Achsenwerte, die min und max einschließen. */
export function niceTicks(min: number, max: number): number[] {
  if (min === max) {
    min = Math.max(0, min - 5)
    max += 5
  }
  const step = [1, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500].find((s) => (max - min) / s <= 4) ?? 1000
  const first = Math.floor(min / step) * step
  const count = Math.ceil((max - first) / step)
  return Array.from({ length: count + 1 }, (_, i) => first + i * step)
}

/** Runde Achsenwerte ab 0 für Balken. steps: bevorzugte Schritte, zum Beispiel für Minuten. */
export function barTicks(max: number, steps: number[] = []): number[] {
  let step = steps.find((s) => max / s <= 4)
  for (let ten = 1; step === undefined; ten *= 10) step = [1, 2, 5].map((s) => s * ten).find((s) => max / s <= 4)
  return Array.from({ length: Math.max(1, Math.ceil(max / step)) + 1 }, (_, i) => i * step!)
}
