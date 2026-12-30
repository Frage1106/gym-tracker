import { formatNumber, plural } from './format'
import type { ExerciseDraft, SetTexts } from '../db/draft'
import type { PlanExercise, SetEntry, SetType } from '../db/schema'
import type { SetValues } from './sets'

export interface SetRow {
  /** Platz innerhalb der Übung, ab 1. Entspricht setNumber des gespeicherten Satzes. */
  position: number
  type: SetType
  /** Nummer innerhalb der Satzart, ab 1 */
  number: number
  logged: SetEntry | null
  /** Derselbe Satz vom letzten Mal */
  previous: SetValues | null
  /** Vorausgefüllte Werte: vom letzten Mal, sonst vom letzten bekannten Satz dieser Art */
  suggested: SetValues | null
}

export const plannedRows = ({ warmupSets, sets }: Pick<PlanExercise, 'warmupSets' | 'sets'>): SetType[] => [
  ...Array<SetType>(warmupSets).fill('warmup'),
  ...Array<SetType>(sets).fill('work'),
]

/** Alle Reihen einer Übung: abgehakte Sätze an ihrem Platz, dazwischen und danach die offenen. */
export function buildRows(logged: SetEntry[], previous: SetValues[], open: (SetType | null)[]): SetRow[] {
  const places = new Map<number, SetEntry>()
  for (const s of [...logged].sort((a, b) => a.setNumber - b.setNumber || a.createdAt - b.createdAt)) {
    let place = Math.max(1, s.setNumber)
    while (places.has(place)) place++ // zwei Sätze auf einem Platz: keiner darf verschwinden
    places.set(place, s)
  }
  const rows: SetRow[] = []
  const length = Math.max(open.length, ...places.keys())
  for (let position = 1; position <= length; position++) {
    const set = places.get(position) ?? null
    const type = set?.type ?? open[position - 1]
    if (!type) continue
    const same = rows.filter((r) => r.type === type)
    const past = previous.filter((s) => s.type === type)
    const own = past[same.length] ?? null
    const today = same.findLast((r) => r.logged)?.logged ?? null
    rows.push({ position, type, number: same.length + 1, logged: set, previous: own, suggested: own ?? today ?? past.at(-1) ?? null })
  }
  return rows
}

const isOpen = (r: SetRow) => !r.logged && r.type === 'work'

/** Bei dieser Übung fehlen noch Arbeitssätze. Aufwärmsätze darf man auslassen. */
export const hasOpenSets = (rows: SetRow[]) => rows.some(isOpen)

/** Übung, die als Nächstes dran ist: die nächste mit offenen Sätzen, sonst eine frühere. -1, wenn alles abgehakt ist. */
export function nextOpenExercise(open: boolean[], after = -1): number {
  const next = open.findIndex((o, i) => o && i > after)
  return next >= 0 ? next : open.indexOf(true)
}

/** Übung in Kurzform: „3 × 105 kg“, mittendrin „1 von 3 Sätzen“. weights: Gewichte der Arbeitssätze, soweit bekannt */
export function shortInfo(rows: SetRow[], weights: (number | null)[]): string {
  const work = rows.filter((r) => r.type === 'work')
  const left = work.filter(isOpen).length
  if (left > 0 && left < work.length) return `${work.length - left} von ${plural(work.length, 'Satz', 'Sätzen')}`
  const known = weights.filter((w) => w !== null)
  const [min, max] = [Math.min(...known), Math.max(...known)]
  if (known.length < work.length || !(max > 0)) return plural(work.length, 'Satz', 'Sätze')
  return `${work.length} × ${min === max ? '' : `${formatNumber(min)}–`}${formatNumber(max)} kg`
}

/** Reihen als Liste nach Platz, damit sie sich ändern lassen. */
function rowTypes(rows: SetRow[]): (SetType | null)[] {
  const types = Array<SetType | null>(rows.at(-1)?.position ?? 0).fill(null)
  for (const r of rows) types[r.position - 1] = r.type
  return types
}

export const withRowAdded = (draft: ExerciseDraft, rows: SetRow[]): ExerciseDraft => ({ ...draft, rows: [...rowTypes(rows), 'work'] })

export const withRowType = (draft: ExerciseDraft, rows: SetRow[], position: number, type: SetType): ExerciseDraft => ({
  ...draft,
  rows: rowTypes(rows).with(position - 1, type),
})

/** Entfernt eine Reihe, alles danach rückt einen Platz auf. */
export function withRowRemoved(draft: ExerciseDraft, rows: SetRow[], position: number): ExerciseDraft {
  const texts: Record<number, SetTexts> = {}
  for (const [key, value] of Object.entries(draft.texts ?? {})) {
    const p = Number(key)
    if (p !== position) texts[p > position ? p - 1 : p] = value
  }
  return { rows: rowTypes(rows).toSpliced(position - 1, 1), texts }
}

/** Setzt oder löscht (null) die getippten Werte einer Reihe. */
export function withTexts(draft: ExerciseDraft, position: number, change: SetTexts | null): ExerciseDraft {
  const { [position]: old, ...others } = draft.texts ?? {}
  return { ...draft, texts: change ? { ...others, [position]: { ...old, ...change } } : others }
}
