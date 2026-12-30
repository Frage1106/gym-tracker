/** Kalendertage werden als lokaler Schlüssel "JJJJ-MM-TT" gespeichert, unabhängig von der Uhrzeit. */
export type DateKey = string

export const WEEKDAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'] as const
export const WEEKDAYS_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'] as const
export const MONTHS = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
] as const

const pad = (n: number) => String(n).padStart(2, '0')

export function toDateKey(d: Date): DateKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function fromDateKey(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y!, m! - 1, d!)
}

export function isDateKey(value: unknown): value is DateKey {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && toDateKey(fromDateKey(value)) === value
}

export function addDays(key: DateKey, days: number): DateKey {
  const d = fromDateKey(key)
  d.setDate(d.getDate() + days)
  return toDateKey(d)
}

/** 1 = Montag … 7 = Sonntag */
export function weekdayOf(key: DateKey): number {
  return fromDateKey(key).getDay() || 7
}

export function mondayOf(key: DateKey): DateKey {
  return addDays(key, 1 - weekdayOf(key))
}

/** Alle sieben Tage der Woche, Montag zuerst. */
export function weekDates(key: DateKey): DateKey[] {
  const monday = mondayOf(key)
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}

export function isoWeek(key: DateKey): number {
  const thursday = addDays(mondayOf(key), 3)
  const firstThursday = addDays(mondayOf(`${thursday.slice(0, 4)}-01-04`), 3)
  const days = Math.round((fromDateKey(thursday).getTime() - fromDateKey(firstThursday).getTime()) / 86_400_000)
  return days / 7 + 1
}

/** "Dienstag, 29. Dezember" */
export function formatLong(key: DateKey): string {
  const d = fromDateKey(key)
  return `${WEEKDAYS[weekdayOf(key) - 1]}, ${d.getDate()}. ${MONTHS[d.getMonth()]}`
}

/** "29. Dez.", in anderen Jahren "29. Dez. 2025" */
export function formatDay(key: DateKey, today: DateKey): string {
  const d = fromDateKey(key)
  const month = MONTHS[d.getMonth()]!
  return `${d.getDate()}. ${month.length > 4 ? `${month.slice(0, 3)}.` : month}${key.slice(0, 4) === today.slice(0, 4) ? '' : ` ${key.slice(0, 4)}`}`
}

/** Wochentage eines Plans (1 = Montag): bis zwei ausgeschrieben, sonst kurz: „Mo, Mi und Fr“ */
export function formatWeekdays(weekdays: number[]): string {
  const names = [...weekdays].sort((a, b) => a - b).map((w) => (weekdays.length > 2 ? WEEKDAYS_SHORT : WEEKDAYS)[w - 1]!)
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} und ${names.at(-1)}` : names[0] ?? ''
}

/** "17:52" */
export function formatTime(ms: number): string {
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Uhrzeit "17:52" an einem Tag als Zeitstempel, null bei ungültiger Eingabe. */
export function timeOn(key: DateKey, time: string): number | null {
  const m = /^(\d{2}):(\d{2})/.exec(time)
  if (!m) return null
  const d = fromDateKey(key)
  d.setHours(Number(m[1]), Number(m[2]))
  return d.getTime()
}

/** "28.12." */
export function formatDayMonth(key: DateKey): string {
  const d = fromDateKey(key)
  return `${d.getDate()}.${d.getMonth() + 1}.`
}

/** Woche in einer Zeile: "28.12. bis 3.1.", in anderen Jahren "21.12. bis 27.12.25" */
export function formatWeek(monday: DateKey, today: DateKey): string {
  const sunday = addDays(monday, 6)
  return `${formatDayMonth(monday)} bis ${formatDayMonth(sunday)}${sunday.slice(0, 4) < today.slice(0, 4) ? sunday.slice(2, 4) : ''}`
}

/** "28.12.2026" */
export function formatDate(key: DateKey): string {
  return `${formatDayMonth(key)}${key.slice(0, 4)}`
}

/** "Dezember 2026" */
export function formatMonth(key: DateKey): string {
  const d = fromDateKey(key)
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}

/** "Heute", "Gestern", sonst der ausgeschriebene Tag, in anderen Jahren mit Jahreszahl. */
export function formatRelative(key: DateKey, today: DateKey): string {
  if (key === today) return 'Heute'
  if (key === addDays(today, -1)) return 'Gestern'
  return key.slice(0, 4) === today.slice(0, 4) ? formatLong(key) : `${formatLong(key)} ${key.slice(0, 4)}`
}
