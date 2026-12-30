import { describe, expect, it } from 'vitest'
import type { PlanDay, Session, SetEntry, SetType } from '../db/schema'
import { addDays, formatRelative, formatWeek, formatWeekdays, isDateKey, isoWeek, mondayOf, weekDates, weekdayOf } from './date'
import { formatClock, formatDuration, parseReps, parseWeight, weightToInput, formatSets } from './format'
import { setsPerMuscle, topSet, volume } from './sets'
import { buildRows, hasOpenSets, nextOpenExercise, plannedRows, shortInfo, withRowAdded, withRowRemoved, withRowType, withTexts, type SetRow } from './rows'
import { sessionSummary, summarize, summaryText, trainingCount } from './summary'
import type { ExerciseDraft } from '../db/draft'
import { dayStatus, nextPlanned } from './week'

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
  it('nennt eine Woche, frühere Jahre mit Jahreszahl', () => {
    expect(formatWeek('2026-12-28', '2026-12-30')).toBe('28.12. bis 3.1.')
    expect(formatWeek('2026-12-28', '2027-01-02')).toBe('28.12. bis 3.1.')
    expect(formatWeek('2025-12-15', '2026-12-30')).toBe('15.12. bis 21.12.25')
  })
  it('nennt die Wochentage eines Plans', () => {
    expect([[], [1], [4, 1], [5, 1, 3]].map(formatWeekdays)).toEqual(['', 'Montag', 'Montag und Donnerstag', 'Mo, Mi und Fr'])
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

  const at = (setNumber: number, type: SetType, weight: number, reps: number) => ({ ...set(type, weight, reps), setNumber })
  const show = (rows: SetRow[]) => rows.map((r) => [r.position, r.type, r.number, r.logged?.weight ?? null, r.suggested?.weight ?? null])

  it('zeigt zuerst die Aufwärmsätze aus dem Plan, jede Reihe mit dem Wert vom letzten Mal', () => {
    expect(show(buildRows([], previous, plannedRows(plan(1, 3))))).toEqual([
      [1, 'warmup', 1, null, 40], [2, 'work', 1, null, 80], [3, 'work', 2, null, 80], [4, 'work', 3, null, 77.5],
    ])
  })
  it('abgehakte Sätze stehen an ihrem Platz, egal in welcher Reihenfolge', () => {
    expect(show(buildRows([at(3, 'work', 85, 6), at(1, 'warmup', 45, 10)], previous, plannedRows(plan(1, 2))))).toEqual([
      [1, 'warmup', 1, 45, 40], [2, 'work', 1, null, 80], [3, 'work', 2, 85, 80],
    ])
  })
  it('zusätzliche Reihen übernehmen den letzten Satz von heute, sonst den letzten vom letzten Mal', () => {
    const logged = [at(1, 'work', 82.5, 8), at(2, 'work', 82.5, 7), at(3, 'work', 85, 8)]
    expect(buildRows(logged, previous, plannedRows(plan(0, 4))).at(-1)).toMatchObject({ number: 4, previous: null, suggested: { weight: 85 } })
    expect(buildRows([], previous, plannedRows(plan(0, 4))).at(-1)).toMatchObject({ number: 4, previous: null, suggested: { weight: 77.5 } })
    expect(buildRows([], [], plannedRows(plan(0, 1)))[0]).toMatchObject({ suggested: null })
  })
  it('keine gespeicherte Reihe verschwindet: mehr als im Plan, doppelte Nummern, Lücken', () => {
    const logged = [at(1, 'work', 50, 5), at(1, 'work', 55, 5), at(5, 'work', 60, 5)]
    expect(show(buildRows(logged, [], []))).toEqual([[1, 'work', 1, 50, null], [2, 'work', 2, 55, 50], [5, 'work', 3, 60, 55]])
  })
  it('Reihen hinzufügen, umstellen und entfernen, getippte Werte wandern mit', () => {
    const rows = (d: ExerciseDraft) => buildRows([], [], d.rows ?? plannedRows(plan(0, 2)))
    let d = withRowAdded({}, rows({}))
    expect(d.rows).toEqual(['work', 'work', 'work'])
    d = withTexts(withTexts(d, 3, { weight: '90' }), 3, { reps: '5' })
    d = withRowType(d, rows(d), 1, 'warmup')
    expect(rows(d).map((r) => [r.type, r.number])).toEqual([['warmup', 1], ['work', 1], ['work', 2]])
    d = withRowRemoved(d, rows(d), 2)
    expect(d).toEqual({ rows: ['warmup', 'work'], texts: { 2: { weight: '90', reps: '5' } } })
    expect(withTexts(d, 2, null).texts).toEqual({})
  })
  it('nach dem letzten Arbeitssatz kommt die nächste Übung mit offenen Sätzen, ausgelassenes Aufwärmen zählt nicht', () => {
    expect(hasOpenSets(buildRows([at(2, 'work', 80, 8)], previous, plannedRows(plan(1, 2))))).toBe(true)
    expect(hasOpenSets(buildRows([at(2, 'work', 80, 8), at(3, 'work', 80, 8)], previous, plannedRows(plan(1, 2))))).toBe(false)
    expect(nextOpenExercise([true, false, true, true], 1)).toBe(2)
    expect(nextOpenExercise([true, false, false], 1)).toBe(0)
    expect(nextOpenExercise([false, true])).toBe(1)
    expect(nextOpenExercise([false, false], 0)).toBe(-1)
  })
  it('beschreibt eine Übung in Kurzform', () => {
    const rows = (logged: SetEntry[] = []) => buildRows(logged, [], plannedRows(plan(1, 3)))
    expect(shortInfo(rows(), [105, 105, 105])).toBe('3 × 105 kg')
    expect(shortInfo(rows(), [82.5, 85, 80])).toBe('3 × 80–85 kg')
    expect(shortInfo(rows(), [105, null, null])).toBe('3 Sätze')
    expect(shortInfo(rows(), [0, 0, 0])).toBe('3 Sätze')
    expect(shortInfo(rows([at(2, 'work', 105, 8)]), [105, 105, 105])).toBe('1 von 3 Sätzen')
    expect(shortInfo(rows([at(1, 'warmup', 60, 8)]), [105, 105, 105])).toBe('3 × 105 kg')
    expect(shortInfo([], [])).toBe('0 Sätze')
  })
  it('nennt die Sätze im Plan', () => {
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

describe('Zusammenfassung', () => {
  const session = (id: string, date: string, start: number | null = null): Session => ({
    id, date, planDayId: 'p', planName: 'Push', start, end: null, durationSec: 3600, note: '',
  })
  it('zählt das Training insgesamt und in seiner Woche', () => {
    const all = [session('d', '2026-12-29', 9), session('a', '2026-12-20'), session('b', '2026-12-28'), session('c', '2026-12-29', 5)]
    expect(trainingCount(all[0]!, all)).toEqual({ total: 4, week: 3 })
    expect(trainingCount(all[3]!, all)).toEqual({ total: 3, week: 2 })
    expect(trainingCount(all[1]!, all)).toEqual({ total: 1, week: 1 })
  })
  it('nennt eine Einheit in Kurzform', () => {
    expect(sessionSummary(session('a', '2026-12-29'), [set('warmup', 40, 10), set('work', 80, 8)])).toBe('1 Std, 1 Satz')
    expect(sessionSummary({ ...session('a', '2026-12-29'), durationSec: null }, [set('work', 80, 8), set('work', 80, 8)])).toBe('2 Sätze')
  })
  it('rechnet mit Arbeitssätzen und nennt den besten Satz je Übung', () => {
    const other = { ...set('warmup', 20, 10), exerciseId: 'x', exerciseName: 'Dips', createdAt: 1e9 }
    const summary = summarize([set('warmup', 40, 10), set('work', 80, 8), set('work', 82.5, 6), other])
    expect(summary).toMatchObject({ volume: 1135, sets: 2, reps: 14, exercises: [{ name: 'Bankdrücken', best: { weight: 82.5, reps: 6 } }, { name: 'Dips', best: null }] })
    expect(summaryText(session('a', '2026-12-29'), summary)).toBe(
      'Push, Dienstag, 29. Dezember · 1 Std\n1.135 kg Volumen, 2 Sätze, 14 Wdh.\n\nBankdrücken: 82,5 kg × 6\nDips: nur aufgewärmt',
    )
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
  it('findet das nächste Training im Wochenplan', () => {
    expect(nextPlanned('2026-12-29', plan)).toMatchObject({ date: '2026-12-31', plan: { name: 'Push' } })
    expect(nextPlanned('2026-12-31', plan)?.date).toBe('2027-01-04')
    expect(nextPlanned(today, [{ ...plan[0]!, weekdays: [2] }])?.date).toBe('2027-01-05')
    expect(nextPlanned(today, [{ ...plan[0]!, weekdays: [] }])).toBeNull()
  })
  it('nachgetragene Tage gelten auch ohne Zeit als erledigt', () => {
    expect(dayStatus('2026-12-28', today, [session({ date: '2026-12-28' })], plan)).toBe('done')
  })
  it('der heutige Plan gilt nicht für frühere Wochen', () => {
    expect(dayStatus('2026-12-21', today, [], plan)).toBe('rest')
  })
})
