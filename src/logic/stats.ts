import type { Session, SetEntry } from '../db/schema'
import { monthStart, monthWeeks, yearMonths } from './calendar'
import { addDays, formatLong, formatMonth, fromDateKey, isDateKey, mondayOf, MONTHS, weekDates, WEEKDAYS_SHORT, weekdayOf, type DateKey } from './date'
import { groupBy } from './group'
import { topSet, volume, workSetCount } from './sets'

export type PeriodKind = 'woche' | 'monat' | 'jahr' | 'gesamt'

/** Erster und letzter Tag, beide gehören dazu. */
export interface Period {
  start: DateKey
  end: DateKey
}

/** Zeitraum, in dem der Tag liegt. „gesamt“ reicht vom ersten Training bis heute. */
export function periodOf(kind: PeriodKind, date: DateKey, all: { first: DateKey; today: DateKey }): Period {
  if (kind === 'woche') return { start: mondayOf(date), end: addDays(mondayOf(date), 6) }
  if (kind === 'monat') return { start: monthStart(date), end: addDays(monthStart(date, 1), -1) }
  if (kind === 'jahr') return { start: `${date.slice(0, 4)}-01-01`, end: `${date.slice(0, 4)}-12-31` }
  return { start: all.first, end: all.today }
}

/**
 * Der Zeitraum davor, zum Vergleichen. Läuft der gezeigte Zeitraum noch, endet er am selben Tag
 * (Mittwoch, 15. des Monats …), sonst würde eine halbe Woche mit einer ganzen verglichen.
 */
export function previousPeriod(kind: PeriodKind, date: DateKey, today: DateKey): (Period & { partial: boolean }) | null {
  if (kind === 'gesamt') return null
  const all = { first: today, today }
  const { start, end } = periodOf(kind, date, all)
  const before = periodOf(kind, addDays(start, -1), all)
  if (today < start || today >= end) return { ...before, partial: false }
  if (kind === 'woche') return { start: before.start, end: addDays(today, -7), partial: true }
  const sameDay = `${kind === 'monat' ? before.start.slice(0, 7) : `${before.start.slice(0, 4)}-${today.slice(5, 7)}`}-${today.slice(8)}`
  // Den 31. oder den 29. Februar gibt es davor vielleicht nicht: dann zählt der Monat bis zu seinem Ende.
  const exists: boolean = isDateKey(sameDay)
  return { start: before.start, end: exists ? sameDay : addDays(monthStart(`${sameDay.slice(0, 7)}-01`, 1), -1), partial: true }
}

/** Ein Balken im Diagramm */
export interface Bucket extends Period {
  label: string
  title: string
}

const shortMonth = (key: DateKey) => MONTHS[fromDateKey(key).getMonth()]!.slice(0, 3)
const day = (key: DateKey) => fromDateKey(key).getDate()

/** Teilt den Zeitraum in Balken: Woche in Tage, Monat in Wochen, Jahr in Monate, alles in Monate oder Jahre. */
export function bucketsOf(kind: PeriodKind, { start, end }: Period): Bucket[] {
  if (kind === 'woche') {
    return weekDates(start).map((d) => ({ start: d, end: d, label: WEEKDAYS_SHORT[weekdayOf(d) - 1]!, title: formatLong(d) }))
  }
  if (kind === 'monat') {
    const month = MONTHS[fromDateKey(start).getMonth()]!
    return monthWeeks(start).map(({ days }) => {
      const own = days.filter((d) => d !== null)
      const [first, last] = [own[0]!, own.at(-1)!]
      const single = first === last
      return {
        start: first, end: last,
        label: single ? `${day(first)}.` : `${day(first)}.–${day(last)}.`,
        title: single ? `${day(first)}. ${month}` : `${day(first)}. bis ${day(last)}. ${month}`,
      }
    })
  }
  const ofMonth = (m: DateKey) => ({ start: m, end: addDays(monthStart(m, 1), -1), title: formatMonth(m) })
  if (kind === 'jahr') return yearMonths(start).map((m) => ({ ...ofMonth(m), label: shortMonth(m) }))

  const months: DateKey[] = []
  for (let m = monthStart(start); m <= end; m = monthStart(m, 1)) months.push(m)
  if (months.length <= 24) return months.map((m) => ({ ...ofMonth(m), label: `${shortMonth(m)} ${m.slice(2, 4)}` }))
  return [...new Set(months.map((m) => m.slice(0, 4)))].map((y) => ({ start: `${y}-01-01`, end: `${y}-12-31`, label: y, title: y }))
}

export function inPeriod(sessions: Session[], sets: SetEntry[], { start, end }: Period): { sessions: Session[]; sets: SetEntry[] } {
  const own = sessions.filter((s) => s.date >= start && s.date <= end)
  const ids = new Set(own.map((s) => s.id))
  return { sessions: own, sets: sets.filter((s) => ids.has(s.sessionId)) }
}

export interface Totals {
  trainings: number
  /** Trainings, zu denen eine Dauer gespeichert ist */
  timed: number
  durationSec: number
  /** Kilogramm, Arbeitssätze und Wiederholungen zählen wie überall ohne Aufwärmsätze. */
  volume: number
  sets: number
  warmups: number
  reps: number
}

export function totalsOf(sessions: Session[], sets: SetEntry[]): Totals {
  const work = workSetCount(sets)
  return {
    trainings: sessions.length,
    timed: sessions.filter((s) => s.durationSec !== null).length,
    durationSec: sessions.reduce((sum, s) => sum + (s.durationSec ?? 0), 0),
    volume: volume(sets),
    sets: work,
    warmups: sets.length - work,
    reps: sets.reduce((sum, s) => sum + (s.type === 'work' ? s.reps : 0), 0),
  }
}

export interface ExerciseStat {
  id: string
  name: string
  sets: number
  trainings: number
  volume: number
}

/** Alle Übungen mit Arbeitssätzen, die meistgemachte zuerst. */
export function exerciseStats(sets: SetEntry[], by: 'sets' | 'volume'): ExerciseStat[] {
  return [...groupBy(sets.filter((s) => s.type === 'work'), (s) => s.exerciseId)]
    .map(([id, own]) => ({
      id, name: own.at(-1)!.exerciseName, sets: own.length, trainings: new Set(own.map((s) => s.sessionId)).size, volume: volume(own),
    }))
    .sort((a, b) => b[by] - a[by] || b.sets - a.sets || b.volume - a.volume || a.name.localeCompare(b.name, 'de'))
}

export interface Improvement {
  id: string
  name: string
  from: number
  to: number
  date: DateKey
  sessionId: string
}

/**
 * Übungen, bei denen im Zeitraum mehr Gewicht als je zuvor bewegt wurde, größter Zuwachs zuerst.
 * Gab es die Übung vorher nicht, ist die erste Einheit im Zeitraum der Ausgangspunkt.
 */
export function improvements(sessions: Session[], sets: SetEntry[], { start, end }: Period): Improvement[] {
  const byId = new Map(sessions.map((s) => [s.id, s]))
  const found: Improvement[] = []
  for (const [id, own] of groupBy(sets.filter((s) => s.type === 'work'), (s) => s.exerciseId)) {
    const units = [...groupBy(own, (s) => s.sessionId)]
      .flatMap(([sessionId, list]) => {
        const session = byId.get(sessionId)
        return session && session.date <= end ? [{ sessionId, date: session.date, top: topSet(list)! }] : []
      })
      .sort((a, b) => a.date.localeCompare(b.date))
    const before = units.filter((u) => u.date < start)
    const inside = units.filter((u) => u.date >= start)
    const base = before.length > 0 ? before : inside.splice(0, 1)
    if (inside.length === 0) continue
    const from = Math.max(...base.map((u) => u.top.weight))
    const best = inside.reduce((a, b) => (b.top.weight > a.top.weight ? b : a))
    if (best.top.weight > from) {
      found.push({ id, name: best.top.exerciseName, from, to: best.top.weight, date: best.date, sessionId: best.sessionId })
    }
  }
  return found.sort((a, b) => b.to - b.from - (a.to - a.from) || a.name.localeCompare(b.name, 'de'))
}

export interface Records {
  heaviest: { set: SetEntry; session: Session } | null
  longest: Session | null
  mostVolume: { session: Session; volume: number } | null
}

export function records(sessions: Session[], sets: SetEntry[]): Records {
  const bySession = groupBy(sets, (s) => s.sessionId)
  const top = topSet(sets)
  const topSession = sessions.find((s) => s.id === top?.sessionId)
  const longest = sessions.reduce<Session | null>((best, s) => ((s.durationSec ?? 0) > (best?.durationSec ?? 0) ? s : best), null)
  const mostVolume = sessions
    .map((session) => ({ session, volume: volume(bySession.get(session.id) ?? []) }))
    .reduce<Records['mostVolume']>((best, s) => (s.volume > (best?.volume ?? 0) ? s : best), null)
  return { heaviest: top && topSession ? { set: top, session: topSession } : null, longest, mostVolume }
}

/** Trainings von Montag bis Sonntag */
export function weekdayCounts(sessions: Session[]): number[] {
  const counts = Array<number>(7).fill(0)
  for (const s of sessions) counts[weekdayOf(s.date) - 1]!++
  return counts
}

/** Meiste Wochen hintereinander mit mindestens einem Training */
export function longestStreak(sessions: Session[]): number {
  const mondays = [...new Set(sessions.map((s) => mondayOf(s.date)))].sort()
  let longest = 0
  let run = 0
  mondays.forEach((monday, i) => {
    run = i > 0 && addDays(mondays[i - 1]!, 7) === monday ? run + 1 : 1
    longest = Math.max(longest, run)
  })
  return longest
}

/** Schnitt über die Tage, die schon vorbei sind und nicht vor dem allerersten Training liegen. Unter einer Woche null. */
export function sessionsPerWeek(count: number, { start, end }: Period, first: DateKey, today: DateKey): number | null {
  const from = start > first ? start : first
  const to = end < today ? end : today
  const days = Math.round((fromDateKey(to).getTime() - fromDateKey(from).getTime()) / 86_400_000) + 1
  return days < 7 ? null : count / (days / 7)
}
