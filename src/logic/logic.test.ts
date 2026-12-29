import { describe, expect, it } from 'vitest'
import type { PlanDay, Session, SetEntry, SetType } from '../db/schema'
import { addDays, formatRelative, isDateKey, isoWeek, mondayOf, weekDates, weekdayOf } from './date'
import { formatClock, formatDuration, parseReps, parseWeight, weightToInput, formatSets } from './format'
import { buildRows, nextType, setsPerMuscle, suggest, topSet, volume } from './sets'
import { dayStatus } from './week'

let n = 0
const set = (type: SetType, weight: number, reps: number, muscleGroup = 'Brust'): SetEntry => ({
  id: String(++n), sessionId: 's', exerciseId: 'e', exerciseName: 'Bankdrücken', muscleGroup,
  setNumber: n, type, weight, reps, createdAt: n,
})

describe('Datum', () => {
  it('Woche beginnt am Montag', () => {
    expect(weekdayOf('2026-12-29')).toBe(2)
    expect(weekdayOf('2026-12-27')).toBe(7)
    expect(mondayOf('2026-12-27')).toBe('2026-12-21')
    expect(weekDates('2026-12-29')).toEqual([
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
    ])
  })
  it('Kalenderwoche über den Jahreswechsel', () => {
    expect(isoWeek('2026-12-29')).toBe(53)
    expect(isoWeek('2027-01-04')).toBe(1)
    expect(isoWeek('2026-01-01')).toBe(1)
  })
  it('Zeitumstellung verschiebt keine Tage', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30')
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26')
  })
  it('erkennt ungültige Tage', () => {
    expect(isDateKey('2026-02-30')).toBe(false)
    expect(isDateKey('2026-02-28')).toBe(true)
  })
  it('gestern und heute', () => {
    expect(formatRelative('2026-12-28', '2026-12-29')).toBe('Gestern')
    expect(formatRelative('2026-12-27', '2026-12-29')).toBe('Sonntag, 27. Dezember')
    expect(formatRelative('2025-11-03', '2026-12-29')).toBe('Montag, 3. November 2025')
    expect(formatRelative('2026-12-31', '2027-01-01')).toBe('Gestern')
  })
})

describe('Zahlen', () => {
  it('Gewicht mit Komma und Punkt', () => {
    expect(parseWeight('82,5')).toBe(82.5)
    expect(parseWeight('82.5')).toBe(82.5)
    expect(parseWeight(' 0 ')).toBe(0)
    expect(parseWeight('80,')).toBe(80)
    for (const bad of ['', '-5', '1000', '1,2,3', 'abc', '1,234', ',']) expect(parseWeight(bad)).toBeNull()
  })
  it('Wiederholungen nur ganzzahlig ab 1', () => {
    expect(parseReps('12')).toBe(12)
    for (const bad of ['0', '', '8,5', '1000']) expect(parseReps(bad)).toBeNull()
  })
  it('Eingabefeld zeigt Komma', () => {
    expect(weightToInput(82.5)).toBe('82,5')
    expect(weightToInput(null)).toBe('')
  })
  it('Uhr und Dauer', () => {
    expect(formatClock(0)).toBe('00:00')
    expect(formatClock(3725)).toBe('1:02:05')
    expect(formatDuration(3840)).toBe('1 Std 4 Min')
    expect(formatDuration(3600)).toBe('1 Std')
    expect(formatDuration(20)).toBe('unter 1 Min')
    expect(formatDuration(3599)).toBe('1 Std')
  })
})

describe('Sätze', () => {
  const plan = (warmupSets: number, sets: number) => ({ warmupSets, sets })
  const previous = [set('warmup', 40, 12), set('work', 80, 8), set('work', 80, 7), set('work', 77.5, 8)]

  it('beginnt mit den Aufwärmsätzen aus dem Plan, danach Arbeitssätze', () => {
    expect(nextType([], plan(1, 3))).toBe('warmup')
    expect(suggest('warmup', [], previous)).toMatchObject({ number: 1, weight: 40, reps: 12 })
    const logged = [set('warmup', 40, 12)]
    expect(nextType(logged, plan(1, 3))).toBe('work')
    expect(nextType(logged, plan(2, 3))).toBe('warmup')
    expect(nextType([set('work', 80, 8)], plan(2, 3))).toBe('work')
    expect(suggest('work', logged, previous)).toMatchObject({ number: 1, weight: 80, reps: 8 })
  })
  it('füllt jeden Satz mit seinem eigenen Vorgänger', () => {
    const logged = [set('work', 82.5, 8), set('work', 82.5, 7)]
    expect(suggest('work', logged, previous)).toMatchObject({ number: 3, weight: 77.5, reps: 8 })
  })
  it('zusätzliche Sätze übernehmen den letzten Satz von heute', () => {
    const logged = [set('work', 82.5, 8), set('work', 82.5, 7), set('work', 80, 8)]
    expect(suggest('work', logged, previous)).toMatchObject({ number: 4, weight: 80, reps: 8, previous: null })
  })
  it('ohne Vorwerte bleibt die Eingabe leer', () => {
    expect(nextType([], plan(0, 3))).toBe('work')
    expect(suggest('work', [], [])).toEqual({ number: 1, weight: null, reps: null, previous: null })
  })
  it('zeigt offene und erledigte Zeilen mit Vorwert', () => {
    const rows = buildRows([set('warmup', 45, 10)], previous, plan(1, 3))
    expect(rows.map((r) => [r.type, r.number, r.logged?.weight ?? null, r.previous?.weight ?? null])).toEqual([
      ['warmup', 1, 45, 40], ['work', 1, null, 80], ['work', 2, null, 80], ['work', 3, null, 77.5],
    ])
  })
  it('übersprungene Aufwärmsätze verschwinden nach dem ersten Arbeitssatz', () => {
    expect(buildRows([set('work', 80, 8)], previous, plan(1, 3)).every((r) => r.type === 'work')).toBe(true)
  })
  it('der Plan bestimmt die Zahl der Aufwärmsätze, nicht das letzte Mal', () => {
    const types = (warmupSets: number) => buildRows([], previous, plan(warmupSets, 1)).map((r) => [r.type, r.previous?.weight ?? null])
    expect(types(0)).toEqual([['work', 80]])
    expect(types(2)).toEqual([['warmup', 40], ['warmup', null], ['work', 80]])
    expect([formatSets(plan(0, 1)), formatSets(plan(1, 3)), formatSets(plan(2, 3))]).toEqual(['1\u00a0Arbeitssatz', '1\u00a0Aufwärmsatz, 3\u00a0Arbeitssätze', '2\u00a0Aufwärmsätze, 3\u00a0Arbeitssätze'])
  })
  it('Auswertungen zählen nur Arbeitssätze', () => {
    expect(volume([set('warmup', 100, 10), set('work', 80, 10), set('work', 50, 10)])).toBe(1300)
    expect(topSet([set('warmup', 200, 1), set('work', 80, 8), set('work', 80, 9)])).toMatchObject({ weight: 80, reps: 9 })
    expect(topSet([set('warmup', 200, 1)])).toBeNull()
    expect(setsPerMuscle([set('work', 1, 1, 'Rücken'), set('work', 1, 1), set('work', 1, 1), set('warmup', 1, 1, 'Rücken')])).toEqual([
      { muscle: 'Brust', count: 2 }, { muscle: 'Rücken', count: 1 },
    ])
  })
})

describe('Tagesstatus', () => {
  const today = '2026-12-29'
  const plan: PlanDay[] = [{ id: 'p', name: 'Push', weekdays: [1, 2, 4], order: 0 }]
  const session = (s: Partial<Session>): Session => ({
    id: 'x', date: today, planDayId: 'p', planName: 'Push', start: null, end: null, durationSec: null, note: '', ...s,
  })
  it('richtet sich nach Plan und Einheiten', () => {
    expect(dayStatus('2026-12-28', today, [], plan)).toBe('missed')
    expect(dayStatus(today, today, [], plan)).toBe('planned')
    expect(dayStatus('2026-12-30', today, [], plan)).toBe('rest')
    expect(dayStatus(today, today, [session({ start: 1 })], plan)).toBe('running')
    expect(dayStatus(today, today, [session({ start: 1, end: 2, durationSec: 1 })], plan)).toBe('done')
    expect(dayStatus(today, today, [session({})], plan)).toBe('started')
  })
  it('nachgetragene Tage gelten auch ohne Zeit als erledigt', () => {
    expect(dayStatus('2026-12-28', today, [session({ date: '2026-12-28' })], plan)).toBe('done')
  })
  it('der heutige Plan gilt nicht für frühere Wochen', () => {
    expect(dayStatus('2026-12-21', today, [], plan)).toBe('rest')
  })
})
