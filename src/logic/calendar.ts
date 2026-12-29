import { addDays, fromDateKey, isoWeek, mondayOf, toDateKey, type DateKey } from './date'

/** Erster Tag des Monats, optional um Monate verschoben. */
export function monthStart(key: DateKey, shift = 0): DateKey {
  const d = fromDateKey(key)
  return toDateKey(new Date(d.getFullYear(), d.getMonth() + shift, 1))
}

export interface MonthWeek {
  /** Kalenderwoche */
  week: number
  /** Montag bis Sonntag, null = gehört zum Nachbarmonat */
  days: (DateKey | null)[]
}

/** Wochen eines Monats, je nach Monat vier bis sechs. */
export function monthWeeks(key: DateKey): MonthWeek[] {
  const month = key.slice(0, 7)
  const end = monthStart(key, 1)
  const weeks: MonthWeek[] = []
  for (let monday = mondayOf(monthStart(key)); monday < end; monday = addDays(monday, 7)) {
    const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
    weeks.push({ week: isoWeek(monday), days: days.map((d) => (d.startsWith(month) ? d : null)) })
  }
  return weeks
}

/** Die zwölf Monatsersten des Jahres. */
export function yearMonths(key: DateKey): DateKey[] {
  return Array.from({ length: 12 }, (_, i) => `${key.slice(0, 4)}-${String(i + 1).padStart(2, '0')}-01`)
}

/** Wie oft jedes Training gemacht wurde, häufigstes zuerst. */
export function countByName(names: string[]): { name: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const n of names) counts.set(n, (counts.get(n) ?? 0) + 1)
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'de'))
}
