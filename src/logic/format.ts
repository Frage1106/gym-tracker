const pad = (n: number) => String(n).padStart(2, '0')

/** Laufende Uhr: "07:05", ab einer Stunde "1:07:05". */
export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`
}

/** Fertige Dauer: "1 Std 4 Min", "42 Min". */
export function formatDuration(totalSec: number): string {
  if (totalSec < 60) return 'unter 1 Min'
  const min = Math.round(totalSec / 60)
  const h = Math.floor(min / 60)
  const m = min % 60
  if (h === 0) return `${m} Min`
  return m === 0 ? `${h} Std` : `${h} Std ${m} Min`
}

/** „1 Aufwärmsatz, 3 Arbeitssätze“, ohne Aufwärmsätze nur der zweite Teil. Zahl und Wort bleiben in einer Zeile. */
export function formatSets({ warmupSets, sets }: { warmupSets: number; sets: number }): string {
  const parts = [plural(sets, 'Arbeitssatz', 'Arbeitssätze')]
  if (warmupSets > 0) parts.unshift(plural(warmupSets, 'Aufwärmsatz', 'Aufwärmsätze'))
  return parts.map((p) => p.replace(' ', '\u00a0')).join(', ')
}

/** Satzpause: "2:00 Min" */
export function formatRest(sec: number): string {
  return `${Math.floor(sec / 60)}:${pad(sec % 60)} Min`
}

const weightFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 })

export function formatNumber(n: number): string {
  return weightFormat.format(n)
}

/** Für Eingabefelder: Komma, aber ohne Tausenderpunkt. */
export function weightToInput(n: number | null): string {
  return n === null ? '' : String(n).replace('.', ',')
}

/** Komma und Punkt erlaubt, höchstens zwei Nachkommastellen, 0 bis 999,99 kg. Sonst null. */
export function parseWeight(text: string): number | null {
  const t = text.trim().replace(',', '.')
  if (!/^(\d{1,3}(\.\d{0,2})?|\.\d{1,2})$/.test(t)) return null
  return Number(t)
}

/** Ganze Zahl von min bis max. Sonst null. */
export function parseWhole(text: string, min: number, max: number): number | null {
  const t = text.trim()
  if (!/^\d{1,4}$/.test(t)) return null
  const n = Number(t)
  return n >= min && n <= max ? n : null
}

export const parseReps = (text: string) => parseWhole(text, 1, 999)

export function plural(n: number, one: string, many: string): string {
  return `${formatNumber(n)} ${n === 1 ? one : many}`
}
