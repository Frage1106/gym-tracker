import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BarRows } from '../components/BarRows'
import { useToday } from '../components/hooks'
import { PeriodHeader } from '../components/PeriodHeader'
import { StatsChart } from '../components/StatsChart'
import { Button, Empty, Fold, Page, PageTitle, Tabs } from '../components/ui'
import { db, type Session, type SetEntry } from '../db/schema'
import { countByName } from '../logic/calendar'
import { addDays, formatDate, formatDay, formatMonth, formatWeek, fromDateKey, isDateKey, MONTHS, WEEKDAYS, weekdayOf, type DateKey } from '../logic/date'
import { formatDuration, formatNumber, plural } from '../logic/format'
import { setsPerMuscle } from '../logic/sets'
import {
  bucketsOf, exerciseStats, improvements, inPeriod, longestStreak, periodOf, previousPeriod, records, sessionsPerWeek, totalsOf, weekdayCounts,
  type PeriodKind, type Totals,
} from '../logic/stats'
import { formatSet } from '../logic/summary'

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

/** „3:18“ über einem Balken */
const clock = (sec: number) => {
  const min = Math.round(sec / 60)
  return `${formatNumber(Math.floor(min / 60))}:${String(min % 60).padStart(2, '0')}`
}

interface Measure {
  key: 'trainings' | 'durationSec' | 'volume' | 'sets'
  label: string
  format: (n: number) => string
  /** Über einem Balken, wo wenig Platz ist. Der höchste Wert entscheidet, ob alle in Tonnen stehen. */
  short: (n: number, max: number) => string
}

const MEASURES: Measure[] = [
  { key: 'trainings', label: 'Trainings', format: formatNumber, short: formatNumber },
  { key: 'durationSec', label: 'Trainingszeit', format: hours, short: clock },
  { key: 'volume', label: 'Bewegtes Gewicht', format: kilos, short: (kg, max) => (max >= 100_000 ? `${formatNumber(Math.round(kg / 1000))} t` : formatNumber(Math.round(kg))) },
  { key: 'sets', label: 'Sätze', format: formatNumber, short: formatNumber },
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
  if (!data) return <Page>{null}</Page>
  if (data.sessions.length > 0) return <Page><Content {...data} /></Page>
  return (
    <Page>
      <PageTitle>Statistiken</PageTitle>
      <Empty title="Noch keine Trainings">
        <p>Nach deinem ersten Training siehst du hier, wie oft und wie lange du trainierst, wie viel du bewegst und welche Übungen du am meisten machst.</p>
      </Empty>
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
    /** Aufgeklappte Abschnitte und Listen, die alle Zeilen zeigen */
    unfolded: params.getAll('auf'),
    complete: params.getAll('alle'),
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
  const { kind, date, measure, sort, unfolded, complete, choose } = useChoice(today)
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

  const toggled = (list: string[], id: string) => (list.includes(id) ? list.filter((o) => o !== id) : [...list, id])
  const fold = (id: string) => ({ open: unfolded.includes(id), onToggle: () => choose({ auf: toggled(unfolded, id) }) })
  const expand = (id: string) => ({ all: complete.includes(id), onAll: () => choose({ alle: toggled(complete, id) }) })

  const muscles = setsPerMuscle(own.sets)
  const plans = countByName(own.sessions.map((s) => s.planName))
  const weekdays = weekdayCounts(own.sessions)
  const untimed = totals.trainings - totals.timed
  const notes = [
    before?.partial && `${words.before} gezählt bis ${sameDay(kind, before.end)}`,
    untimed > 0 && `${plural(untimed, 'Training', 'Trainings')} ohne gespeicherte Zeit`,
  ].filter(Boolean)

  return (
    <>
      <PeriodHeader
        page="Statistiken"
        title={kind === 'woche' ? formatWeek(start, today) : kind === 'monat' ? formatMonth(start) : kind === 'jahr' ? start.slice(0, 4) : `Seit ${formatDate(first)}`}
        tabs={<Tabs label="Zeitraum" options={KINDS} value={kind} onChange={(v) => choose({ zeitraum: v })} />}
        paging={kind === 'gesamt' ? null : {
          previousLabel: words.previous,
          onPrevious: start <= first ? null : () => show(periodOf(kind, addDays(start, -1), { first, today }).start),
          nextLabel: words.next,
          onNext: end >= today ? null : () => {
            const next = periodOf(kind, addDays(end, 1), { first, today })
            show(next.end >= today ? today : next.start)
          },
        }}
      />

      {totals.trainings === 0 ? (
        <p className="mt-5 text-muted">{words.empty} gibt es {isCurrent ? 'noch ' : ''}keine Trainings.</p>
      ) : (
        <>
          {MEASURES.map((m) => (
            <MeasureRow
              key={m.key}
              measure={m}
              open={m.key === measure.key}
              value={totals[m.key]}
              before={beforeTotals && `${words.before} ${m.format(beforeTotals[m.key])}`}
              onOpen={() => choose({ wert: m.key })}
            >
              <StatsChart
                key={`${kind}${start}`}
                title={`${m.label} ${byYear ? 'pro Jahr' : words.bucket}`}
                bars={bars.map((b) => ({ label: b.label, title: b.title, value: b.totals[m.key] }))}
                current={bars.findIndex((b) => b.start <= today && today <= b.end)}
                format={m.format}
                short={m.short}
              />
            </MeasureRow>
          ))}
          {notes.length > 0 && <p className="mt-2 text-sm text-muted">{notes.join('. ')}.</p>}

          <div className="mt-6">
            <Exercises sets={own.sets} names={exercises} sort={sort} onSort={(uebungen) => choose({ uebungen })} {...fold('uebungen')} {...expand('uebungen')} />
            {muscles.length > 0 && (
              <Fold title="Muskelgruppen" fact={muscles[0]!.muscle} {...fold('muskeln')}>
                <BarRows rows={muscles.map((m) => ({ label: m.muscle, value: m.count }))} />
                <p className="mt-3 text-sm text-muted">Sätze ohne Aufwärmen</p>
              </Fold>
            )}
            <Improvements sessions={sessions} sets={sets} start={start} end={end} names={exercises} today={today} {...fold('steigerungen')} {...expand('steigerungen')} />
            <Records sessions={own.sessions} sets={own.sets} names={exercises} today={today} {...fold('rekorde')} />
            <Fold title="Trainingspläne" fact={`${plans[0]!.name}, ${plans[0]!.count}-mal`} {...fold('plaene')}>
              <BarRows rows={plans.map(({ name, count }) => ({ label: name, value: count }))} />
            </Fold>
            {kind !== 'woche' && (
              <Fold title="Trainingstage" fact={WEEKDAYS[weekdays.indexOf(Math.max(...weekdays))]!} {...fold('tage')}>
                <BarRows rows={weekdays.map((value, i) => ({ label: WEEKDAYS[i]!, value }))} />
              </Fold>
            )}
            <Details
              totals={totals}
              perWeek={kind === 'woche' ? null : sessionsPerWeek(totals.trainings, period, first, today)}
              streak={kind === 'jahr' || kind === 'gesamt' ? longestStreak(own.sessions) : 0}
              bodyweights={own.sessions.flatMap((s) => s.bodyweight ?? [])}
              {...fold('mehr')}
            />
          </div>
        </>
      )}
    </>
  )
}

function sameDay(kind: PeriodKind, day: DateKey): string {
  if (kind === 'woche') return WEEKDAYS[weekdayOf(day) - 1]!
  const d = fromDateKey(day)
  return `zum ${d.getDate()}. ${MONTHS[d.getMonth()]}`
}

/** Eine der vier wichtigsten Zahlen. Die gewählte liegt auf der hervorgehobenen Fläche und zeigt ihr Diagramm. */
function MeasureRow({ measure, open, value, before, onOpen, children }: {
  measure: Measure
  open: boolean
  value: number
  /** „Vormonat 11“ */
  before: string | null
  onOpen: () => void
  children: ReactNode
}) {
  return (
    <section className={open ? 'stage -mx-4 my-1 rounded-[1.125rem] px-4 pb-3.5' : ''}>
      <h2>
        <button type="button" aria-expanded={open} onClick={onOpen} className="press-row flex min-h-17 w-full items-center justify-between gap-3 text-left">
          <span className="min-w-0">
            <span className="block text-lg leading-tight font-semibold">{measure.label}</span>
            {before && <span className="figures block text-[0.9375rem] text-muted">{before}</span>}
          </span>
          <span className="figures shrink-0 text-[clamp(1.25rem,6.2vw,1.5625rem)] font-bold whitespace-nowrap">{measure.format(value)}</span>
        </button>
      </h2>
      {open && children}
    </section>
  )
}

const SHORT = 5

interface FoldProps {
  open: boolean
  onToggle: () => void
}

interface ExpandProps {
  all: boolean
  onAll: () => void
}

/** Zeigt die ersten fünf Zeilen, der Rest klappt auf. */
function ShortList({ items, more, all, onAll }: { items: ReactNode[]; more: string } & ExpandProps) {
  return (
    <>
      <ul>{all ? items : items.slice(0, SHORT)}</ul>
      {items.length > SHORT && <Button variant="quiet" aria-expanded={all} onClick={onAll}>{all ? 'Weniger zeigen' : more}</Button>}
    </>
  )
}

function StatRow({ to, title, hint, value, valueHint }: { to: string; title: string; hint: string; value: string; valueHint?: string }) {
  return (
    <li>
      <Link to={to} className="press-row flex min-h-14 items-center justify-between gap-4 py-1.5 leading-snug">
        <span className="min-w-0">
          <span className="block text-[1.0625rem] font-medium break-words hyphens-auto">{title}</span>
          <span className="block text-[0.9375rem] text-muted">{hint}</span>
        </span>
        <span className="figures shrink-0 text-right">
          <span className="block text-[1.0625rem] font-semibold">{value}</span>
          {valueHint && <span className="block text-[0.9375rem] text-muted">{valueHint}</span>}
        </span>
      </Link>
    </li>
  )
}

function Exercises({ sets, names, sort, onSort, open, onToggle, all, onAll }: {
  sets: SetEntry[]
  names: Data['exercises']
  sort: 'sets' | 'volume'
  onSort: (sort: 'sets' | 'volume') => void
} & FoldProps & ExpandProps) {
  const list = exerciseStats(sets, sort)
  if (list.length === 0) return null
  return (
    <Fold title="Häufigste Übungen" fact={names.get(list[0]!.id) ?? list[0]!.name} open={open} onToggle={onToggle}>
      <Tabs label="Reihenfolge" options={SORTS} value={sort} onChange={onSort} />
      <ShortList
        all={all}
        onAll={onAll}
        more={`Alle ${list.length} Übungen zeigen`}
        items={list.map((e) => (
          <StatRow
            key={e.id}
            to={`/uebung/${e.id}`}
            title={names.get(e.id) ?? e.name}
            hint={`in ${plural(e.trainings, 'Training', 'Trainings')}`}
            value={sort === 'sets' ? plural(e.sets, 'Satz', 'Sätze') : kilos(e.volume)}
            valueHint={sort === 'sets' ? (e.volume > 0 ? kilos(e.volume) : 'ohne Gewicht') : plural(e.sets, 'Satz', 'Sätze')}
          />
        ))}
      />
    </Fold>
  )
}

function Improvements({ sessions, sets, start, end, names, today, open, onToggle, all, onAll }: {
  sessions: Session[]
  sets: SetEntry[]
  start: DateKey
  end: DateKey
  names: Data['exercises']
  today: DateKey
} & FoldProps & ExpandProps) {
  const list = useMemo(() => improvements(sessions, sets, { start, end }), [sessions, sets, start, end])
  if (list.length === 0) return null
  return (
    <Fold title="Neue Bestgewichte" fact={formatNumber(list.length)} open={open} onToggle={onToggle}>
      <ShortList
        all={all}
        onAll={onAll}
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
    </Fold>
  )
}

function Records({ sessions, sets, names, today, open, onToggle }: { sessions: Session[]; sets: SetEntry[]; names: Data['exercises']; today: DateKey } & FoldProps) {
  const { heaviest, longest, mostVolume } = records(sessions, sets)
  if (!heaviest && !longest && !mostVolume) return null
  const training = (s: Session) => `${s.planName}, ${formatDay(s.date, today)}`
  return (
    <Fold title="Rekorde" fact={heaviest ? `${formatNumber(heaviest.set.weight)} kg` : mostVolume ? kilos(mostVolume.volume) : formatDuration(longest!.durationSec!)} open={open} onToggle={onToggle}>
      <ul>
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
      </ul>
    </Fold>
  )
}

function Details({ totals, perWeek, streak, bodyweights, open, onToggle }: { totals: Totals; perWeek: number | null; streak: number; bodyweights: number[] } & FoldProps) {
  const { trainings, timed, durationSec, volume, sets, reps, warmups } = totals
  const tenth = (n: number) => formatNumber(Math.round(n * 10) / 10)
  const [from, to] = [bodyweights[0], bodyweights.at(-1)]
  const rows: [label: string, value: string | false][] = [
    ['Trainings pro Woche', perWeek !== null && tenth(perWeek)],
    ['Längste Serie', streak > 1 && `${streak} Wochen in Folge`],
    ['Dauer pro Training', timed > 0 && formatDuration(durationSec / timed)],
    ['Gewicht pro Training', sets > 0 && kilos(volume / trainings)],
    ['Sätze pro Training', sets > 0 && tenth(sets / trainings)],
    ['Wiederholungen', sets > 0 && formatNumber(reps)],
    ['Wiederholungen pro Satz', sets > 0 && tenth(reps / sets)],
    ['Aufwärmsätze', warmups > 0 && formatNumber(warmups)],
    ['Körpergewicht', from !== undefined && to !== undefined && (from === to ? `${formatNumber(to)} kg` : `${formatNumber(from)} auf ${formatNumber(to)} kg`)],
  ]
  return (
    <Fold
      title="Durchschnitt und mehr"
      fact={timed > 0 ? formatDuration(durationSec / timed) : sets > 0 ? kilos(volume / trainings) : ''}
      open={open}
      onToggle={onToggle}
    >
      <dl className="space-y-2.5 text-[1.0625rem]">
        {rows.map(([label, value]) => value && (
          <div key={label} className="flex items-baseline justify-between gap-4">
            <dt className="min-w-0">{label}</dt>
            <dd className="figures shrink-0 text-right font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-muted">Gewicht, Sätze und Wiederholungen zählen ohne Aufwärmsätze.</p>
    </Fold>
  )
}
