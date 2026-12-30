import { describe, expect, it } from 'vitest'
import type { Session, SetEntry, SetType } from '../db/schema'
import {
  bucketsOf, exerciseStats, improvements, inPeriod, longestStreak, periodOf, previousPeriod, records, sessionsPerWeek, totalsOf, weekdayCounts,
} from './stats'
import { barTicks } from './ticks'

let n = 0
const session = (id: string, date: string, durationSec: number | null = 3600, planName = 'Push'): Session => ({
  id, date, planDayId: 'p', planName, start: null, end: null, durationSec, note: '',
})
const set = (sessionId: string, exerciseId: string, weight: number, reps: number, type: SetType = 'work'): SetEntry => ({
  id: String(++n), sessionId, exerciseId, exerciseName: exerciseId, muscleGroup: 'Brust', setNumber: n, type, weight, reps, createdAt: n,
})

describe('Zeiträume', () => {
  it('Woche, Monat, Jahr und alles', () => {
    const all = { first: '2025-11-03', today: '2026-12-30' }
    expect(periodOf('woche', '2026-12-30', all)).toEqual({ start: '2026-12-28', end: '2027-01-03' })
    expect(periodOf('monat', '2026-02-10', all)).toEqual({ start: '2026-02-01', end: '2026-02-28' })
    expect(periodOf('jahr', '2026-02-10', all)).toEqual({ start: '2026-01-01', end: '2026-12-31' })
    expect(periodOf('gesamt', '2026-02-10', all)).toEqual({ start: '2025-11-03', end: '2026-12-30' })
  })
  it('vergleicht einen laufenden Zeitraum nur bis zum selben Tag', () => {
    const today = '2026-12-30'
    expect(previousPeriod('woche', today, today)).toEqual({ start: '2026-12-21', end: '2026-12-23', partial: true })
    expect(previousPeriod('monat', today, today)).toEqual({ start: '2026-11-01', end: '2026-11-30', partial: true })
    expect(previousPeriod('monat', '2026-03-31', '2026-03-15')).toEqual({ start: '2026-02-01', end: '2026-02-15', partial: true })
    expect(previousPeriod('jahr', today, today)).toEqual({ start: '2025-01-01', end: '2025-12-30', partial: true })
    expect(previousPeriod('jahr', '2028-02-29', '2028-02-29')).toEqual({ start: '2027-01-01', end: '2027-02-28', partial: true })
  })
  it('vergleicht einen fertigen Zeitraum mit dem ganzen davor', () => {
    expect(previousPeriod('woche', '2026-12-15', '2026-12-30')).toEqual({ start: '2026-12-07', end: '2026-12-13', partial: false })
    expect(previousPeriod('monat', '2026-03-10', '2026-12-30')).toEqual({ start: '2026-02-01', end: '2026-02-28', partial: false })
    expect(previousPeriod('monat', '2026-11-30', '2026-11-30')).toEqual({ start: '2026-10-01', end: '2026-10-31', partial: false })
    expect(previousPeriod('gesamt', '2026-12-30', '2026-12-30')).toBeNull()
  })
  it('teilt in Tage, Wochen, Monate oder Jahre, ohne Lücke und ohne Überschneidung', () => {
    const show = (kind: Parameters<typeof bucketsOf>[0], start: string, end: string) => bucketsOf(kind, { start, end }).map((b) => b.label)
    expect(show('woche', '2026-12-28', '2027-01-03')).toEqual(['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'])
    expect(show('monat', '2026-12-01', '2026-12-31')).toEqual(['1.–6.', '7.–13.', '14.–20.', '21.–27.', '28.–31.'])
    expect(show('jahr', '2026-01-01', '2026-12-31')).toHaveLength(12)
    expect(show('gesamt', '2025-11-03', '2026-02-10')).toEqual(['Nov 25', 'Dez 25', 'Jan 26', 'Feb 26'])
    expect(show('gesamt', '2023-05-01', '2026-02-10')).toEqual(['2023', '2024', '2025', '2026'])
    expect(bucketsOf('monat', { start: '2026-12-01', end: '2026-12-31' })[4]).toEqual({ start: '2026-12-28', end: '2026-12-31', label: '28.–31.', title: '28. bis 31. Dezember' })
    // Ein Monat, der mit einem einzelnen Tag beginnt
    expect(bucketsOf('monat', { start: '2026-11-01', end: '2026-11-30' })[0]).toMatchObject({ label: '1.', title: '1. November' })
  })
})

describe('Statistik', () => {
  const sessions = [
    session('a', '2026-12-01', 3600), session('b', '2026-12-08', null, 'Pull'), session('c', '2026-12-15', 5400), session('d', '2026-12-29', 1800),
  ]
  const sets = [
    set('a', 'Bank', 40, 10, 'warmup'), set('a', 'Bank', 80, 8), set('a', 'Bank', 80, 7), set('a', 'Dips', 0, 12),
    set('b', 'Rudern', 60, 10), set('b', 'Rudern', 60, 10), set('b', 'Rudern', 60, 10),
    set('c', 'Bank', 82.5, 8), set('c', 'Dips', 5, 10),
    set('d', 'Bank', 85, 5),
  ]
  it('wählt Einheiten im Zeitraum samt ihren Sätzen', () => {
    const data = inPeriod(sessions, sets, { start: '2026-12-08', end: '2026-12-15' })
    expect(data.sessions.map((s) => s.id)).toEqual(['b', 'c'])
    expect(data.sets).toHaveLength(5)
  })
  it('zählt Trainings, Zeit, Kilogramm, Sätze und Wiederholungen', () => {
    expect(totalsOf(sessions, sets)).toEqual({ trainings: 4, timed: 3, durationSec: 10800, volume: 640 + 560 + 1800 + 660 + 50 + 425, sets: 9, warmups: 1, reps: 80 })
    expect(totalsOf([], [])).toEqual({ trainings: 0, timed: 0, durationSec: 0, volume: 0, sets: 0, warmups: 0, reps: 0 })
  })
  it('ordnet Übungen nach Sätzen oder nach Kilogramm', () => {
    const bySets = exerciseStats(sets, 'sets')
    expect(bySets.map((e) => [e.name, e.sets, e.trainings, e.volume])).toEqual([['Bank', 4, 3, 2285], ['Rudern', 3, 1, 1800], ['Dips', 2, 2, 50]])
    expect(exerciseStats([set('a', 'X', 10, 10), ...Array.from({ length: 3 }, () => set('a', 'Y', 1, 1))], 'volume').map((e) => e.name)).toEqual(['X', 'Y'])
  })
  it('Übungen, die nur aufgewärmt wurden, zählen nicht als gemacht', () => {
    expect(exerciseStats([set('a', 'Bank', 40, 10, 'warmup')], 'sets')).toEqual([])
  })
  it('nennt neue Bestgewichte gegenüber der Zeit davor', () => {
    expect(improvements(sessions, sets, { start: '2026-12-08', end: '2026-12-31' })).toEqual([
      { id: 'Bank', name: 'Bank', from: 80, to: 85, date: '2026-12-29', sessionId: 'd' },
      { id: 'Dips', name: 'Dips', from: 0, to: 5, date: '2026-12-15', sessionId: 'c' },
    ])
  })
  it('ohne frühere Werte zählt die erste Einheit im Zeitraum als Ausgangspunkt', () => {
    const [bank] = improvements(sessions, sets, { start: '2026-12-01', end: '2026-12-31' })
    expect(bank).toMatchObject({ from: 80, to: 85 })
    expect(improvements(sessions, sets, { start: '2026-12-29', end: '2026-12-29' })).toMatchObject([{ from: 82.5, to: 85 }])
    expect(improvements(sessions, sets, { start: '2026-12-01', end: '2026-12-07' })).toEqual([])
  })
  it('findet schwersten Satz, längstes und schwerstes Training', () => {
    const r = records(sessions, sets)
    expect([r.heaviest?.set.weight, r.heaviest?.session.id]).toEqual([85, 'd'])
    expect(r.longest?.id).toBe('c')
    expect([r.mostVolume?.session.id, r.mostVolume?.volume]).toEqual(['b', 1800])
    expect(records([session('x', '2026-12-01', null)], [])).toEqual({ heaviest: null, longest: null, mostVolume: null })
  })
  it('zählt Trainings je Wochentag, Montag zuerst', () => {
    expect(weekdayCounts(sessions)).toEqual([0, 4, 0, 0, 0, 0, 0])
  })
  it('längste Serie von Wochen mit mindestens einem Training', () => {
    expect(longestStreak(sessions)).toBe(3)
    expect(longestStreak([session('x', '2026-12-28'), session('y', '2027-01-04'), session('z', '2027-01-05')])).toBe(2)
    expect(longestStreak([])).toBe(0)
  })
  it('Trainings pro Woche rechnet mit vergangenen Tagen seit dem ersten Training', () => {
    const today = '2026-12-30'
    // Dezember: 1. bis 30. = 30 Tage
    expect(sessionsPerWeek(4, { start: '2026-12-01', end: '2026-12-31' }, '2026-12-01', today)).toBeCloseTo(4 / (30 / 7))
    // Das Jahr zählt erst ab dem ersten Training
    expect(sessionsPerWeek(4, { start: '2026-01-01', end: '2026-12-31' }, '2026-12-17', today)).toBeCloseTo(2)
    // Weniger als eine Woche ergibt keinen Schnitt
    expect(sessionsPerWeek(2, { start: '2026-12-01', end: '2026-12-31' }, '2026-12-28', today)).toBeNull()
  })
})

it('Balkenachse beginnt bei 0, hat runde Schritte und höchstens fünf Werte', () => {
  expect(barTicks(3)).toEqual([0, 1, 2, 3])
  expect(barTicks(18)).toEqual([0, 5, 10, 15, 20])
  expect(barTicks(52_400)).toEqual([0, 20_000, 40_000, 60_000])
  expect(barTicks(0)).toEqual([0, 1])
  expect(barTicks(100, [15, 30, 60])).toEqual([0, 30, 60, 90, 120])
  for (const max of [1, 7, 45, 999, 12_345, 1_234_567]) {
    const t = barTicks(max)
    expect(t.at(-1)!).toBeGreaterThanOrEqual(max)
    expect(t.length).toBeLessThanOrEqual(5)
  }
})
