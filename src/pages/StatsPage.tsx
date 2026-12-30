import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import { useId, useMemo, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BarRows } from '../components/BarRows'
import { useToday } from '../components/hooks'
import { PeriodHeader } from '../components/PeriodHeader'
import { StatsChart } from '../components/StatsChart'
import { Button, Empty, List, Page, PageTitle, SectionTitle, Segmented } from '../components/ui'
import { db, type Session, type SetEntry } from '../db/schema'
import { countByName } from '../logic/calendar'
import { addDays, formatDay, formatDayMonth, formatMonth, fromDateKey, isDateKey, isoWeek, MONTHS, WEEKDAYS, weekdayOf, type DateKey } from '../logic/date'
import { formatDuration, formatNumber, plural } from '../logic/format'
import { setsPerMuscle } from '../logic/sets'
import {
  bucketsOf, exerciseStats, improvements, inPeriod, longestStreak, periodOf, previousPeriod, records, sessionsPerWeek, totalsOf, weekdayCounts,
  type PeriodKind, type Totals,
} from '../logic/stats'
import { formatSet } from '../logic/summary'
import { barTicks } from '../logic/ticks'

const KINDS: { value: PeriodKind; label: string }[] = [
  { value: 'woche', label: 'Woche' },
  { value: 'monat', label: 'Monat' },
  { value: 'jahr', label: 'Jahr' },
  { value: 'gesamt', label: 'Gesamt' },
]

const WORDS: Record<PeriodKind, { before: string; previous: string; next: string; empty: string; bucket: string }> = {
  woche: { before: 'Vorwoche', previous: 'Vorherige Woche', next: 'Nächste Woche', empty: 'In dieser Woche', bucket: 'pro Tag' },
  monat: { before: 'Vormonat', previous: 'Vorheriger Monat', next: 'Nächster Monat', empty: 'In diesem Monat', bucket: 'pro Woche' },
  jahr: { before: 'Vorjahr', previous: 'Vorheriges Jahr', next: 'Nächstes Jahr', empty: 'In diesem Jahr', bucket: 'pro Monat' },
  gesamt: { before: '', previous: '', next: '', empty: '', bucket: 'pro Monat' },
}

const kilos = (kg: number) => `${formatNumber(Math.round(kg))} kg`
/** Ab 100 Stunden sind die Minuten egal. */
const hours = (sec: number) => (sec === 0 ? '0 Min' : sec >= 360_000 ? `${formatNumber(Math.round(sec / 3600))} Std` : formatDuration(sec))

interface Measure {
  key: 'trainings' | 'durationSec' | 'volume' | 'sets'
  label: string
  format: (n: number) => string
  tick: (n: number) => string
  /** Einheit des Diagramms in Schritten, die sich gut lesen lassen */
  steps?: number[]
}

const minutes = [15, 30, 60, 120, 180, 300, 600, 1200, 3000, 6000, 12_000, 30_000].map((m) => m * 60)
const MEASURES: Measure[] = [
  { key: 'trainings', label: 'Trainings', format: formatNumber, tick: formatNumber },
  { key: 'durationSec', label: 'Trainingszeit', format: hours, tick: (s) => (s === 0 ? '0' : s % 3600 === 0 ? `${formatNumber(s / 3600)} Std` : formatDuration(s)), steps: minutes },
  { key: 'volume', label: 'Bewegtes Gewicht', format: kilos, tick: (kg) => (kg >= 1000 ? `${formatNumber(kg / 1000)} t` : formatNumber(kg)) },
  { key: 'sets', label: 'Arbeitssätze', format: formatNumber, tick: formatNumber },
]

const SORTS = [
  { value: 'sets' as const, label: 'Nach Sätzen' },
  { value: 'volume' as const, label: 'Nach Gewicht' },
]

async function load() {
  return {
    sessions: await db.sessions.orderBy('date').toArray(),
    sets: await db.setEntries.toArray(),
    exercises: new Map((await db.exercises.toArray()).map((e) => [e.id, e.name])),
  }
}
type Data = Awaited<ReturnType<typeof load>>

export function StatsPage() {
  const data = useLiveQuery(load)
  return (
    <Page>
      <PageTitle>Statistiken</PageTitle>
      {data && (data.sessions.length === 0 ? (
        <Empty title="Noch keine Trainings">
          <p>Nach deinem ersten Training siehst du hier, wie oft und wie lange du trainierst, wie viel du bewegst und welche Übungen du am meisten machst.</p>
        </Empty>
      ) : <Content {...data} />)}
    </Page>
  )
}

/** Alles, was man auswählt, steht in der Adresse, damit „Zurück“ aus einer Übung wieder an derselben Stelle landet. */
function useChoice(today: DateKey) {
  const [params, setParams] = useSearchParams()
  const wanted = params.get('tag')
  return {
    kind: KINDS.find((k) => k.value === params.get('zeitraum'))?.value ?? 'woche',
    date: isDateKey(wanted) && wanted < today ? wanted : today,
    measure: MEASURES.find((m) => m.key === params.get('wert')) ?? MEASURES[0]!,
    sort: SORTS.find((s) => s.value === params.get('uebungen'))?.value ?? 'sets',
    open: params.getAll('alle'),
    choose: (changes: Record<string, string | string[] | null>) => setParams((old) => {
      const next = new URLSearchParams(old)
      for (const [key, value] of Object.entries(changes)) {
        next.delete(key)
        for (const v of value === null ? [] : [value].flat()) next.append(key, v)
      }
      return next
    }, { replace: true }),
  }
}

function Content({ sessions, sets, exercises }: Data) {
  const today = useToday()
  const { kind, date, measure, sort, open, choose } = useChoice(today)
  const first = sessions[0]!.date
  const period = periodOf(kind, date, { first, today })
  const { start, end } = period
  const isCurrent = start <= today && today <= end
  const words = WORDS[kind]
  const show = (day: DateKey) => choose({ tag: day < today ? day : null })

  const own = useMemo(() => inPeriod(sessions, sets, { start, end }), [sessions, sets, start, end])
  const totals = useMemo(() => totalsOf(own.sessions, own.sets), [own])
  const bars = useMemo(() => bucketsOf(kind, { start, end }).map((b) => {
    const part = inPeriod(own.sessions, own.sets, b)
    return { ...b, totals: totalsOf(part.sessions, part.sets) }
  }), [kind, start, end, own])
  const byYear = kind === 'gesamt' && bars[0]!.title.length === 4
  const before = first < start ? previousPeriod(kind, date, today) : null
  const beforeTotals = useMemo(() => {
    if (!before) return null
    const part = inPeriod(sessions, sets, before)
    return totalsOf(part.sessions, part.sets)
  }, [sessions, sets, before?.start, before?.end])

  const expand = (id: string) => ({
    open: open.includes(id),
    onToggle: () => choose({ alle: open.includes(id) ? open.filter((o) => o !== id) : [...open, id] }),
  })

  return (
    <>
      <div className="mb-5 rounded-xl border border-line/70">
        <Segmented label="Zeitraum" options={KINDS} value={kind} onChange={(v) => choose({ zeitraum: v })} />
      </div>
      {kind === 'gesamt' ? (
        <p className="mb-4 flex min-h-13 flex-col justify-center text-center">
          <span className="text-lg font-bold">Alle Trainings</span>
          <span className="text-muted">Seit {fromDateKey(first).getDate()}. {formatMonth(first)}</span>
        </p>
      ) : (
        <PeriodHeader
          {...headerTexts(kind, start, end, isCurrent)}
          previousLabel={words.previous}
          onPrevious={start <= first ? null : () => show(periodOf(kind, addDays(start, -1), { first, today }).start)}
          nextLabel={words.next}
          onNext={end >= today ? null : () => {
            const next = periodOf(kind, addDays(end, 1), { first, today })
            show(next.end >= today ? today : next.start)
          }}
        />
      )}

      {totals.trainings === 0 ? (
        <p className="mt-6 text-muted">{words.empty} gibt es {isCurrent ? 'noch ' : ''}keine Trainings.</p>
      ) : (
        <>
          <Tiles totals={totals} before={beforeTotals} beforeLabel={words.before} measure={measure} onMeasure={(wert) => choose({ wert })} />
          <Notes totals={totals} compared={before?.partial ? `${words.before} gezählt bis ${sameDay(kind, before.end)}` : null} />
          <StatsChart
            key={`${kind}${start}`}
            title={`${measure.label} ${byYear ? 'pro Jahr' : words.bucket}`}
            bars={bars.map((b) => ({ label: b.label, title: b.title, value: b.totals[measure.key] }))}
            ticks={barTicks(Math.max(...bars.map((b) => b.totals[measure.key])), measure.steps)}
            format={measure.format}
            formatTick={measure.tick}
          />

          <Exercises sets={own.sets} names={exercises} sort={sort} onSort={(uebungen) => choose({ uebungen })} {...expand('uebungen')} />

          {totals.sets > 0 && (
            <>
              <SectionTitle>Arbeitssätze pro Muskelgruppe</SectionTitle>
              <BarRows rows={setsPerMuscle(own.sets).map((m) => ({ label: m.muscle, value: m.count }))} />
            </>
          )}

          <Improvements sessions={sessions} sets={sets} start={start} end={end} names={exercises} today={today} {...expand('steigerungen')} />
          <Records sessions={own.sessions} sets={own.sets} names={exercises} today={today} />

          <SectionTitle>Welche Trainings</SectionTitle>
          <BarRows rows={countByName(own.sessions.map((s) => s.planName)).map(({ name, count }) => ({ label: name, value: count }))} />

          {kind !== 'woche' && (
            <>
              <SectionTitle>An welchen Tagen</SectionTitle>
              <BarRows rows={weekdayCounts(own.sessions).map((value, i) => ({ label: WEEKDAYS[i]!, value }))} />
            </>
          )}

          <SectionTitle>Weitere Zahlen</SectionTitle>
          <Details
            totals={totals}
            perWeek={kind === 'woche' ? null : sessionsPerWeek(totals.trainings, period, first, today)}
            streak={kind === 'jahr' || kind === 'gesamt' ? longestStreak(own.sessions) : 0}
            bodyweights={own.sessions.flatMap((s) => s.bodyweight ?? [])}
          />
          <p className="mt-3 px-1 text-muted">Gewicht, Sätze und Wiederholungen zählen ohne Aufwärmsätze.</p>
        </>
      )}
    </>
  )
}

function headerTexts(kind: PeriodKind, start: DateKey, end: DateKey, isCurrent: boolean): { title: string; subtitle?: string } {
  if (kind === 'woche') {
    return {
      title: `${formatDayMonth(start)} bis ${formatDayMonth(end)}`,
      subtitle: isCurrent ? 'Diese Woche' : `Kalenderwoche ${isoWeek(start)}, ${addDays(start, 3).slice(0, 4)}`,
    }
  }
  if (kind === 'monat') return { title: formatMonth(start), subtitle: isCurrent ? 'Dieser Monat' : undefined }
  return { title: start.slice(0, 4), subtitle: isCurrent ? 'Dieses Jahr' : undefined }
}

function sameDay(kind: PeriodKind, day: DateKey): string {
  if (kind === 'woche') return WEEKDAYS[weekdayOf(day) - 1]!
  const d = fromDateKey(day)
  return `zum ${d.getDate()}. ${MONTHS[d.getMonth()]}`
}

/** Die vier wichtigsten Zahlen. Die gewählte zeigt das Diagramm darunter. */
function Tiles({ totals, before, beforeLabel, measure, onMeasure }: {
  totals: Totals
  before: Totals | null
  beforeLabel: string
  measure: Measure
  onMeasure: (key: Measure['key']) => void
}) {
  const name = useId()
  return (
    <fieldset className="grid grid-cols-2 gap-2">
      <legend className="sr-only">Zahl für das Diagramm</legend>
      {MEASURES.map((m) => (
        <label key={m.key} className="press rounded-2xl border-2 border-transparent bg-mat p-3 has-checked:border-accent has-focus-visible:outline-3 has-focus-visible:outline-chalk">
          <input type="radio" name={name} className="sr-only" checked={measure.key === m.key} onChange={() => onMeasure(m.key)} />
          <Figure text={m.format(totals[m.key])} />
          <span className="block font-semibold [font-stretch:88%]">{totals[m.key] === 1 && m.key === 'trainings' ? 'Training' : m.label}</span>
          {before && <span className="figures block text-sm text-muted">{beforeLabel} {m.format(before[m.key])}</span>}
        </label>
      ))}
    </fieldset>
  )
}

/** Große Ziffern, kleinere Einheiten: „12 Std 45 Min“ */
function Figure({ text }: { text: string }) {
  return (
    <span className="figures block text-[1.375rem] leading-tight min-[380px]:text-[1.625rem] font-bold whitespace-nowrap">
      {text.split(' ').map((part, i) => (
        <span key={i} className={/\d/.test(part) ? '' : 'text-base'}>{i > 0 && ' '}{part}</span>
      ))}
    </span>
  )
}

function Notes({ totals, compared }: { totals: Totals; compared: string | null }) {
  const untimed = totals.trainings - totals.timed
  const notes = [compared, untimed > 0 && `${plural(untimed, 'Training', 'Trainings')} ohne gespeicherte Zeit`].filter(Boolean)
  return notes.length > 0 && <p className="mt-2 px-1 text-sm text-muted">{notes.join('. ')}.</p>
}

const SHORT = 5

/** Zeigt die ersten fünf Zeilen, der Rest klappt auf. */
function ShortList({ items, more, open, onToggle }: { items: ReactNode[]; more: string; open: boolean; onToggle: () => void }) {
  return (
    <>
      <List>{open ? items : items.slice(0, SHORT)}</List>
      {items.length > SHORT && <Button className="mt-2 w-full" aria-expanded={open} onClick={onToggle}>{open ? 'Weniger zeigen' : more}</Button>}
    </>
  )
}

function StatRow({ to, title, hint, value, valueHint, share }: { to: string; title: string; hint: string; value: string; valueHint?: string; share?: number }) {
  return (
    <li>
      <Link to={to} className="press flex min-h-16 items-center gap-2 py-2.5 pr-3 pl-4">
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-3">
            <span className="min-w-0">
              <span className="block text-lg leading-snug font-bold break-words">{title}</span>
              <span className="block text-muted">{hint}</span>
            </span>
            <span className="figures shrink-0 text-right">
              <span className="block text-lg leading-snug font-bold">{value}</span>
              {valueHint && <span className="block text-muted">{valueHint}</span>}
            </span>
          </span>
          {share !== undefined && <span aria-hidden className="mt-1.5 block h-1.5 rounded-r bg-green" style={{ width: `${share * 100}%` }} />}
        </span>
        <ChevronRight aria-hidden size={22} className="shrink-0 text-muted" />
      </Link>
    </li>
  )
}

function Exercises({ sets, names, sort, onSort, open, onToggle }: {
  sets: SetEntry[]
  names: Data['exercises']
  sort: 'sets' | 'volume'
  onSort: (sort: 'sets' | 'volume') => void
  open: boolean
  onToggle: () => void
}) {
  const list = exerciseStats(sets, sort)
  if (list.length === 0) return null
  const most = Math.max(1, list[0]![sort])
  return (
    <section>
      <SectionTitle>Häufigste Übungen</SectionTitle>
      <div className="mb-2 rounded-xl border border-line/70">
        <Segmented label="Reihenfolge" options={SORTS} value={sort} onChange={onSort} />
      </div>
      <ShortList
        open={open}
        onToggle={onToggle}
        more={`Alle ${list.length} Übungen zeigen`}
        items={list.map((e) => (
          <StatRow
            key={e.id}
            to={`/uebung/${e.id}`}
            title={names.get(e.id) ?? e.name}
            hint={`in ${plural(e.trainings, 'Training', 'Trainings')}`}
            value={sort === 'sets' ? plural(e.sets, 'Satz', 'Sätze') : kilos(e.volume)}
            valueHint={sort === 'sets' ? (e.volume > 0 ? kilos(e.volume) : 'ohne Gewicht') : plural(e.sets, 'Satz', 'Sätze')}
            share={e[sort] / most}
          />
        ))}
      />
    </section>
  )
}

function Improvements({ sessions, sets, start, end, names, today, open, onToggle }: {
  sessions: Session[]
  sets: SetEntry[]
  start: DateKey
  end: DateKey
  names: Data['exercises']
  today: DateKey
  open: boolean
  onToggle: () => void
}) {
  const list = useMemo(() => improvements(sessions, sets, { start, end }), [sessions, sets, start, end])
  if (list.length === 0) return null
  return (
    <section>
      <SectionTitle>Neue Bestgewichte</SectionTitle>
      <ShortList
        open={open}
        onToggle={onToggle}
        more={`Alle ${list.length} Bestgewichte zeigen`}
        items={list.map((i) => (
          <StatRow
            key={i.id}
            to={`/uebung/${i.id}`}
            title={names.get(i.id) ?? i.name}
            hint={formatDay(i.date, today)}
            value={`${formatNumber(i.to)} kg`}
            valueHint={`vorher ${formatNumber(i.from)} kg`}
          />
        ))}
      />
    </section>
  )
}

function Records({ sessions, sets, names, today }: { sessions: Session[]; sets: SetEntry[]; names: Data['exercises']; today: DateKey }) {
  const { heaviest, longest, mostVolume } = records(sessions, sets)
  if (!heaviest && !longest && !mostVolume) return null
  const training = (s: Session) => `${s.planName}, ${formatDay(s.date, today)}`
  return (
    <section>
      <SectionTitle>Rekorde</SectionTitle>
      <List>
        {heaviest && (
          <StatRow
            to={`/einheit/${heaviest.session.id}`}
            title="Schwerster Satz"
            hint={`${names.get(heaviest.set.exerciseId) ?? heaviest.set.exerciseName}, ${formatDay(heaviest.session.date, today)}`}
            value={formatSet(heaviest.set)}
          />
        )}
        {mostVolume && <StatRow to={`/einheit/${mostVolume.session.id}`} title="Schwerstes Training" hint={training(mostVolume.session)} value={kilos(mostVolume.volume)} />}
        {longest && <StatRow to={`/einheit/${longest.id}`} title="Längstes Training" hint={training(longest)} value={formatDuration(longest.durationSec!)} />}
      </List>
    </section>
  )
}

function Details({ totals, perWeek, streak, bodyweights }: { totals: Totals; perWeek: number | null; streak: number; bodyweights: number[] }) {
  const { trainings, timed, durationSec, volume, sets, reps, warmups } = totals
  const tenth = (n: number) => formatNumber(Math.round(n * 10) / 10)
  const [from, to] = [bodyweights[0], bodyweights.at(-1)]
  const rows: [label: string, value: string | false][] = [
    ['Trainings pro Woche', perWeek !== null && tenth(perWeek)],
    ['Längste Serie', streak > 1 && `${streak} Wochen in Folge`],
    ['Dauer pro Training', timed > 0 && formatDuration(durationSec / timed)],
    ['Gewicht pro Training', sets > 0 && kilos(volume / trainings)],
    ['Arbeitssätze pro Training', sets > 0 && tenth(sets / trainings)],
    ['Wiederholungen', sets > 0 && formatNumber(reps)],
    ['Wiederholungen pro Satz', sets > 0 && tenth(reps / sets)],
    ['Aufwärmsätze', warmups > 0 && formatNumber(warmups)],
    ['Körpergewicht', from !== undefined && to !== undefined && (from === to ? `${formatNumber(to)} kg` : `${formatNumber(from)} auf ${formatNumber(to)} kg`)],
  ]
  return (
    <dl className="divide-y divide-line/70 rounded-2xl bg-mat">
      {rows.map(([label, value]) => value && (
        <div key={label} className="flex min-h-12 items-center justify-between gap-4 px-4 py-2">
          <dt className="min-w-0">{label}</dt>
          <dd className="figures shrink-0 text-right text-lg font-bold">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
