import type { SetType } from '../db/schema'
import { isDateKey, type DateKey } from './date'
import { parseReps } from './format'

export interface ImportSet {
  exercise: string
  muscleGroup: string | null
  type: SetType
  weight: number
  reps: number
}

export interface ImportSession {
  date: DateKey
  training: string
  durationSec: number | null
  note: string
  sets: ImportSet[]
}

export interface ImportTable {
  sessions: ImportSession[]
  /** Zeilen, die nicht übernommen werden */
  problems: { line: number; reason: string }[]
  /** Gesetzt, wenn ganze Spalten fehlen. Dann ist nichts lesbar. */
  missing: { columns: string[]; found: string[] } | null
}

type Column = 'date' | 'training' | 'exercise' | 'type' | 'weight' | 'reps' | 'sets' | 'duration' | 'end' | 'muscle' | 'unit' | 'note'

/** Überschriften in Kleinbuchstaben und ohne Sonderzeichen. Englische Namen kommen aus Exporten anderer Apps. */
const HEADERS: Record<Column, string[]> = {
  date: ['datum', 'trainingsdatum', 'date', 'tag', 'starttime', 'workoutstart'],
  exercise: ['übung', 'uebung', 'exercise', 'exercisename', 'exercisetitle'],
  type: ['satzart', 'art', 'typ', 'settype', 'setorder'],
  weight: ['gewicht', 'gewichtkg', 'gewichtinkg', 'kg', 'weight', 'weightkg'],
  reps: ['wdh', 'wdhs', 'wiederholungen', 'wiederholung', 'reps'],
  sets: ['sätze', 'saetze', 'anzahlsätze', 'sets'],
  duration: ['dauer', 'trainingsdauer', 'dauermin', 'dauerinminuten', 'minuten', 'duration'],
  end: ['ende', 'endtime', 'workoutend'],
  muscle: ['muskelgruppe', 'muskel', 'musclegroup', 'category'],
  unit: ['weightunit', 'gewichtseinheit'],
  note: ['notiz', 'notizen', 'bemerkung', 'notes'],
  // Zuletzt, damit „Trainingsdauer“ oder „Training Datum“ nicht als Name des Trainings gilt.
  training: ['training', 'einheit', 'trainingsplan', 'trainingstag', 'plan', 'workout', 'workoutname', 'title', 'name'],
}
/** Spalten der Vorlage. Gilt auch für eingefügte Zeilen ohne Überschrift. */
export const TEMPLATE: { column: Column; label: string }[] = [
  { column: 'date', label: 'Datum' },
  { column: 'training', label: 'Training' },
  { column: 'exercise', label: 'Übung' },
  { column: 'weight', label: 'Gewicht' },
  { column: 'reps', label: 'Wdh.' },
  { column: 'type', label: 'Satzart' },
  { column: 'duration', label: 'Dauer' },
]

/** Zerlegt CSV oder aus einer Tabelle kopierten Text. Trennzeichen: Tabulator, Semikolon oder Komma. */
export function parseCells(text: string): { line: number; cells: string[] }[] {
  const clean = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const first = clean.split('\n').find((l) => l.trim()) ?? ''
  const separator = ['\t', ';', ','].find((s) => first.includes(s)) ?? ';'
  const rows: { line: number; cells: string[] }[] = []
  let cells: string[] = []
  let cell = ''
  let quoted = false
  let line = 1
  let start = 1
  const endRow = () => {
    cells.push(cell.trim())
    if (cells.some((c) => c)) rows.push({ line: start, cells })
    cells = []
    cell = ''
  }
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i]!
    if (c === '\n') line++
    if (quoted) {
      if (c !== '"') cell += c
      else if (clean[i + 1] === '"') cell += clean[i++]
      else quoted = false
    } else if (c === '"' && !cell.trim()) {
      quoted = true
      cell = ''
    } else if (c === separator) {
      cells.push(cell.trim())
      cell = ''
    } else if (c === '\n') {
      endRow()
      start = line
    } else cell += c
  }
  endRow()
  return rows
}

const MONTHS = ['jan', 'feb', 'mär|mar|mrz', 'apr', 'mai|may', 'jun', 'jul', 'aug', 'sep', 'okt|oct', 'nov', 'dez|dec']

/** "29.12.2025", "Mo, 29.12.25", "2025-12-29 18:03", "29. Dezember 2025" */
export function parseDate(text: string): DateKey | null {
  const t = text.trim().replace(/^[a-zä]{2,10}\.?,?\s+(?=\d)/i, '')
  const key = (y: string, m: string | number, d: string) => {
    const k = `${y.length === 2 ? `20${y}` : y}-${String(m).padStart(2, '0')}-${d.padStart(2, '0')}`
    return isDateKey(k) ? k : null
  }
  const iso = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/.exec(t)
  if (iso) return key(iso[1]!, iso[2]!, iso[3]!)
  const german = /^(\d{1,2})[.-]\s?(\d{1,2})[.-]\s?(\d{4}|\d{2})(?!\d)/.exec(t)
  if (german) return key(german[3]!, german[2]!, german[1]!)
  const named = /^(\d{1,2})\.?\s+([a-zä]+)\.?\s+(\d{4})(?!\d)/i.exec(t)
  if (!named) return null
  const month = MONTHS.findIndex((m) => new RegExp(`^(${m})`, 'i').test(named[2]!))
  return month < 0 ? null : key(named[3]!, month + 1, named[1]!)
}

/** Leer = ohne Zusatzgewicht. Ein Minus vor dem Gewicht fällt weg. Sonst 0 bis 999,99 kg, null bei ungültigem Wert. */
function parseKg(text: string): number | null {
  const t = text.replace(/kg$/i, '').trim().replace(',', '.').replace(/^[-−]\s*(?=\d)/, '')
  if (t === '') return 0
  if (!/^\d{1,3}(\.\d+)?$/.test(t)) return null
  return Math.round(Number(t) * 100) / 100
}

/** "64", "64 Min", "1:04", "1 Std 4 Min", "1h 4m" in Sekunden. Ab zehn vor dem Doppelpunkt sind es Minuten: "45:30". */
export function parseDuration(text: string): number | null {
  const t = text.trim().toLowerCase()
  const clock = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(t)
  if (clock) return Number(clock[1]) < 10 ? (Number(clock[1]) * 60 + Number(clock[2])) * 60 : Number(clock[1]) * 60
  const parts = /^(?:(\d{1,2})\s*(?:h|std)[a-z.]*)?\s*(?:(\d{1,3})\s*(?:m[a-z.]*)?)?$/.exec(t)
  if (!parts || (!parts[1] && !parts[2])) return null
  return (Number(parts[1] ?? 0) * 60 + Number(parts[2] ?? 0)) * 60
}

/** Dauer aus Beginn und Ende wie "2026-12-09 19:39". Ohne Uhrzeit oder bei 0 Minuten null. */
function durationBetween(start: string, end: string): number | null {
  const minutes = (text: string) => {
    const date = parseDate(text)
    const time = /(\d{1,2}):(\d{2})/.exec(text)
    return date && time ? Date.parse(`${date}T00:00Z`) / 60_000 + Number(time[1]) * 60 + Number(time[2]) : null
  }
  const from = minutes(start)
  const to = minutes(end)
  if (from === null || to === null) return null
  return to > from && to - from < 24 * 60 ? (to - from) * 60 : null
}

const isWarmup = (text: string) => /^(w|a|aw|(warm|aufw).*)$/i.test(text.trim())

const hasNoYear = (text: string) => /^([a-zä]{2,10}\.?,?\s+)?\d{1,2}\.\s?\d{1,2}\.$/i.test(text.trim())

/** Ordnet Überschriften zu: erst der ganze Text ohne Klammern, dann einzelne Wörter wie in „Datum / Tag“. */
function readHeader(cells: string[]): Map<Column, number> {
  const columns = new Map<Column, number>()
  const texts = cells.map((c) => c.toLowerCase().replace(/\(.*?\)|\[.*?\]/g, ' '))
  const matchers: ((text: string, name: string) => boolean)[] = [
    (text, name) => text.replace(/[^a-zäöüß]/g, '') === name,
    (text, name) => text.split(/[^a-zäöüß]+/).includes(name),
  ]
  for (const matches of matchers) {
    for (const [column, names] of Object.entries(HEADERS) as [Column, string[]][]) {
      if (columns.has(column)) continue
      const used = new Set(columns.values())
      // Der erste Name in der Liste passt am besten: „Training“ vor „Trainingstag“.
      const i = names.map((name) => texts.findIndex((text, index) => !used.has(index) && matches(text, name))).find((index) => index >= 0)
      if (i !== undefined) columns.set(column, i)
    }
  }
  return columns
}

/** Sucht das Datum am Inhalt, wenn die Überschrift fehlt, anders heißt oder dort nur „Montag“ steht. */
function findDateColumn(columns: Map<Column, number>, rows: { cells: string[] }[]) {
  const share = (i: number) => {
    const filled = rows.map((r) => r.cells[i] ?? '').filter(Boolean)
    return filled.length === 0 ? 0 : filled.filter((c) => parseDate(c) || hasNoYear(c)).length / filled.length
  }
  const named = columns.get('date')
  if (named !== undefined && share(named) > 0) return
  const used = new Set(columns.values())
  const all = Array.from({ length: Math.max(0, ...rows.map((r) => r.cells.length)) }, (_, i) => i)
  const free = all.filter((i) => !used.has(i))
  const found = [...free, ...all].find((i) => share(i) >= 0.5)
  if (found === undefined) return
  for (const [column, i] of columns) if (i === found) columns.delete(column)
  columns.set('date', found)
}

/** Liest eine Zeile pro Satz und fasst sie zu Einheiten zusammen. Übernimmt nur Tage vor heute. */
export function parseImport(text: string, today: DateKey): ImportTable {
  const rows = parseCells(text)
  const problems: ImportTable['problems'] = []
  if (rows.length === 0) return { sessions: [], problems, missing: null }

  let columns = new Map<Column, number>()
  if (parseDate(rows[0]!.cells[0]!)) {
    columns = new Map(TEMPLATE.map(({ column }, i) => [column, i]))
  } else {
    // Über der Tabelle stehen manchmal noch ein Titel oder leere Spaltenköpfe.
    const heads = rows.slice(0, 10).map((r) => readHeader(r.cells))
    const best = heads.reduce((max, h, i) => (h.size > heads[max]!.size ? i : max), 0)
    columns = heads[best]!
    const head = rows.splice(0, best + 1).at(-1)!
    findDateColumn(columns, rows)
    const missing = TEMPLATE.slice(0, 5).filter(({ column }) => column !== 'training' && !columns.has(column))
    if (missing.length > 0) {
      return { sessions: [], problems, missing: { columns: missing.map((m) => m.label), found: head.cells.filter(Boolean) } }
    }
  }

  const sessions = new Map<string, ImportSession>()
  // In Tabellen stehen Datum, Training und Übung oft nur in der ersten Zeile eines Blocks.
  let last = { dateText: '', training: '', exercise: '' }
  for (const { line, cells } of rows) {
    const cell = (c: Column) => cells[columns.get(c) ?? -1] ?? ''
    const sameBlock = !cell('date') || cell('date') === last.dateText
    const dateText = cell('date') || last.dateText
    const training = cell('training') || (sameBlock ? last.training : '') || 'Training'
    const exercise = cell('exercise') || (sameBlock ? last.exercise : '')
    last = { dateText, training, exercise }

    const fail = (reason: string) => void problems.push({ line, reason })
    const date = parseDate(dateText)
    if (!date) {
      fail(!dateText ? 'Das Datum fehlt.' : hasNoYear(dateText) ? `Bei „${dateText}“ fehlt das Jahr.` : `„${dateText}“ ist kein lesbares Datum.`)
      continue
    }
    if (date >= today) { fail('Das Datum liegt nicht in der Vergangenheit.'); continue }
    if (!exercise) { fail('Die Übung fehlt.'); continue }
    if (/^lb/i.test(cell('unit'))) { fail('Das Gewicht steht in Pfund statt in kg.'); continue }
    const weight = parseKg(cell('weight'))
    if (weight === null) { fail(`„${cell('weight')}“ ist kein lesbares Gewicht.`); continue }
    // "3x8" heißt drei gleiche Sätze.
    const times = /^(\d{1,2})\s*[x×*]\s*(\d{1,3})$/i.exec(cell('reps'))
    const reps = parseReps(times ? times[2]! : cell('reps').replace(/[.,]0+$/, ''))
    if (reps === null) { fail(cell('reps') ? `„${cell('reps')}“ sind keine lesbaren Wiederholungen.` : 'Die Wiederholungen fehlen.'); continue }
    const count = Number(times ? times[1] : cell('sets') || 1)
    if (!Number.isInteger(count) || count < 1 || count > 20) { fail('Die Zahl der Sätze ist nicht lesbar.'); continue }

    const key = `${date}|${training.toLowerCase()}`
    let session = sessions.get(key)
    if (!session) sessions.set(key, (session = { date, training, durationSec: null, note: '', sets: [] }))
    session.durationSec ??= parseDuration(cell('duration')) ?? durationBetween(dateText, cell('end'))
    if (cell('note') && !session.note.split('\n').includes(cell('note'))) session.note += `${session.note && '\n'}${cell('note')}`
    const set: ImportSet = {
      exercise, muscleGroup: cell('muscle') || null, type: isWarmup(cell('type')) ? 'warmup' : 'work', weight, reps,
    }
    for (let i = 0; i < count; i++) session.sets.push({ ...set })
  }
  return { sessions: [...sessions.values()].sort((a, b) => a.date.localeCompare(b.date)), problems, missing: null }
}

/** Excel speichert CSV je nach Auswahl als UTF-8 oder im alten Windows-Zeichensatz. */
export function decodeText(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}
