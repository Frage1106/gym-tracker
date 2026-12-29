import { describe, expect, it } from 'vitest'
import { monthStart, monthWeeks, countByName, yearMonths } from './calendar'
import { decodeText, parseCells, parseDate, parseDuration, parseImport, TEMPLATE } from './importTable'
import { guessMuscle } from './muscle'

const TODAY = '2026-12-29'

describe('Tabelle lesen', () => {
  it('erkennt Trennzeichen, Anführungszeichen und leere Zeilen', () => {
    expect(parseCells('a;b\r\n\r\n"x;1";"sagt ""hi"""\n').map((r) => r.cells)).toEqual([['a', 'b'], ['x;1', 'sagt "hi"']])
    expect(parseCells('a\tb,c')[0]!.cells).toEqual(['a', 'b,c'])
    expect(parseCells('\uFEFFa,b')[0]!.cells).toEqual(['a', 'b'])
    expect(parseCells('a;b\n\n\nc;d').map((r) => r.line)).toEqual([1, 4])
  })
  it('liest gängige Datumsformen und lehnt unklare ab', () => {
    for (const t of ['3.11.2025', '03.11.25', 'Mo, 3.11.2025', '2025-11-03', '2025-11-03 18:03:00', '3. November 2025', '3 Nov 2025, 18:03']) {
      expect(parseDate(t), t).toBe('2025-11-03')
    }
    expect(parseDate('1. März 2025')).toBe('2025-03-01')
    for (const t of ['', '31.2.2025', '11/03/2025', 'Montag', '3.11.']) expect(parseDate(t), t).toBeNull()
  })
  it('liest Dauern', () => {
    expect(['64', '64 Min', '1:04', '1:04:30', '1 Std 4 Min', '1h 4m', '64min'].map(parseDuration)).toEqual(Array(7).fill(64 * 60))
    expect(parseDuration('45:30')).toBe(45 * 60)
    expect(parseDuration('')).toBeNull()
    expect(parseDuration('lang')).toBeNull()
  })
  it('liest den alten Windows-Zeichensatz aus Excel', () => {
    expect(decodeText(new Uint8Array([0xdc, 0x62, 0x75, 0x6e, 0x67]).buffer)).toBe('Übung')
    expect(decodeText(new TextEncoder().encode('Übung').buffer as ArrayBuffer)).toBe('Übung')
  })
})

describe('Alte Einheiten', () => {
  it('fasst Zeilen zu Einheiten zusammen', () => {
    const { sessions, problems } = parseImport([
      'Datum;Training;Übung;Gewicht (kg);Wdh.;Satzart;Dauer',
      '5.11.2025;Pull;Rudern;60;10;;',
      '3.11.2025;Push;Bankdrücken;40;12;Aufwärmsatz;64',
      '3.11.2025;Push;Bankdrücken;82,5 kg;6;Arbeitssatz;',
      '3.11.2025;push;Dips;;3x12;;',
    ].join('\n'), TODAY)
    expect(problems).toEqual([])
    expect(sessions.map((s) => [s.date, s.training, s.durationSec, s.sets.length])).toEqual([['2025-11-03', 'Push', 3840, 5], ['2025-11-05', 'Pull', null, 1]])
    expect(sessions[0]!.sets.map((s) => [s.type, s.weight, s.reps])).toEqual([['warmup', 40, 12], ['work', 82.5, 6], ['work', 0, 12], ['work', 0, 12], ['work', 0, 12]])
  })
  it('übernimmt Datum, Training und Übung aus der Zeile darüber, aber nicht über Tage hinweg', () => {
    const { sessions, problems } = parseImport('Datum;Training;Übung;Gewicht;Wdh\n3.11.2025;Push;Bankdrücken;80;8\n;;;80;7\n5.11.2025;;;50;9', TODAY)
    expect(sessions).toHaveLength(1)
    expect(sessions[0]!.sets.map((s) => s.reps)).toEqual([8, 7])
    expect(problems).toEqual([{ line: 4, reason: 'Die Übung fehlt.' }])
  })
  it('geht ohne Überschrift in der Reihenfolge der Vorlage und mit englischen Namen', () => {
    expect(parseImport('3.11.2025\tPush\tBankdrücken\t80\t8', TODAY).sessions[0]!.sets[0]).toMatchObject({ exercise: 'Bankdrücken', weight: 80, reps: 8, type: 'work' })
    const english = parseImport('Date,Workout Name,Exercise Name,Set Order,Weight,Reps\n2025-11-03 18:03:00,Push,Bench Press,W,40.0,12.0\n2025-11-03 18:03:00,Push,Bench Press,1,80.0,8.0', TODAY)
    expect(english.problems).toEqual([])
    expect(english.sessions[0]!.sets.map((s) => [s.type, s.weight, s.reps])).toEqual([['warmup', 40, 12], ['work', 80, 8]])
  })
  it('nennt unlesbare Zeilen und fehlende Spalten', () => {
    const { sessions, problems } = parseImport('Datum;Übung;Gewicht;Wdh\nx;Dips;0;8\n3.11.2025;Dips;viel;8\n3.11.2025;Dips;0;\n29.12.2026;Dips;0;8\n3.11.2025;Dips;0;8', TODAY)
    expect(problems.map((p) => p.line)).toEqual([2, 3, 4, 5])
    expect(sessions).toHaveLength(1)
    expect(sessions[0]!.training).toBe('Training')
    expect(parseImport('Name;Wert\na;1', TODAY).problems[0]!.reason).toBe('Diese Spalten fehlen: Datum, Übung, Gewicht, Wdh..')
    expect(parseImport(TEMPLATE.map((t) => t.label).join(';'), TODAY)).toEqual({ sessions: [], problems: [] })
    expect(parseImport('', TODAY)).toEqual({ sessions: [], problems: [] })
  })
  it('schlägt Muskelgruppen vor', () => {
    const cases: Record<string, string | null> = {
      'Schrägbankdrücken Kurzhantel': 'Brust', 'Butterfly Reverse': 'Schultern', 'Trizepsdrücken am Kabel': 'Trizeps', Beincurls: 'Beinbeuger',
      'Bizepscurls SZ-Stange': 'Bizeps', Kniebeugen: 'Quadrizeps', 'Rumänisches Kreuzheben': 'Beinbeuger', Kreuzheben: 'Rücken', Latzug: 'Rücken',
      Seitheben: 'Schultern', Wadenheben: 'Waden', 'Hip Thrust': 'Gesäß', Beinheben: 'Bauch', 'Lateral Raise': 'Schultern', Zirkel: null,
    }
    for (const [name, group] of Object.entries(cases)) expect(guessMuscle(name), name).toBe(group)
  })
})

describe('Kalender', () => {
  it('teilt Monate in Wochen mit Kalenderwoche', () => {
    const feb = monthWeeks('2027-02-14')
    expect(feb).toHaveLength(4)
    expect(feb.flatMap((w) => w.days).every(Boolean)).toBe(true)
    const dec = monthWeeks('2026-12-29')
    expect(dec.map((w) => w.week)).toEqual([49, 50, 51, 52, 53])
    expect(dec[0]!.days).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'])
    expect(dec.at(-1)!.days.filter(Boolean)).toHaveLength(4)
  })
  it('jeder Tag des Jahres kommt genau einmal vor', () => {
    const days = yearMonths('2028-05-05').flatMap((m) => monthWeeks(m).flatMap((w) => w.days.filter(Boolean)))
    expect(days).toHaveLength(366)
    expect(new Set(days).size).toBe(366)
  })
  it('blättert über den Jahreswechsel', () => {
    expect(monthStart('2026-12-31', 1)).toBe('2027-01-01')
    expect(monthStart('2026-01-31', -1)).toBe('2025-12-01')
    expect(monthStart('2026-03-31', -1)).toBe('2026-02-01')
  })
  it('zählt Trainings', () => {
    expect(countByName(['Pull', 'Push', 'Push', 'Beine'])).toEqual([{ name: 'Push', count: 2 }, { name: 'Beine', count: 1 }, { name: 'Pull', count: 1 }])
  })
})
