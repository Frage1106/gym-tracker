import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useToday } from '../components/hooks'
import { SessionList } from '../components/SessionList'
import { Empty, List, Page, PageTitle, Segmented } from '../components/ui'
import { db, type Session, type SetEntry } from '../db/schema'
import { formatMonth } from '../logic/date'
import { formatNumber } from '../logic/format'
import { groupBy } from '../logic/group'
import { topSet } from '../logic/sets'

const TABS = [
  { value: 'einheiten' as const, label: 'Einheiten' },
  { value: 'uebungen' as const, label: 'Übungen' },
]

async function load() {
  return {
    sessions: await db.sessions.orderBy('date').reverse().toArray(),
    sets: await db.setEntries.toArray(),
    exercises: await db.exercises.orderBy('name').toArray(),
  }
}

export function HistoryPage() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('ansicht') === 'uebungen' ? 'uebungen' : 'einheiten'
  const data = useLiveQuery(load)
  return (
    <Page>
      <PageTitle>Verlauf</PageTitle>
      <div className="mb-5 rounded-xl border border-line/70">
        <Segmented label="Ansicht" options={TABS} value={tab} onChange={(v) => setParams({ ansicht: v }, { replace: true })} />
      </div>
      {data && (data.sessions.length === 0 ? (
        <Empty title="Noch keine Einheiten">
          <p>Hier findest du später jedes Training mit Dauer, Gewichten und Wiederholungen.</p>
        </Empty>
      ) : tab === 'einheiten' ? <Sessions {...data} /> : <Exercises {...data} />)}
    </Page>
  )
}

function Sessions({ sessions, sets }: { sessions: Session[]; sets: SetEntry[] }) {
  const today = useToday()
  const months = [...groupBy(sessions, (s) => formatMonth(s.date))]
  return months.map(([month, list]) => (
    <section key={month} className="mb-7">
      <h2 className="mb-3 text-lg font-bold">{month}</h2>
      <SessionList today={today} sessions={list} sets={sets} />
    </section>
  ))
}

function Exercises({ exercises, sets }: Awaited<ReturnType<typeof load>>) {
  const bySets = groupBy(sets, (s) => s.exerciseId)
  return (
    <List>
      {exercises.map((e) => {
        const best = topSet(bySets.get(e.id) ?? [])
        return (
          <li key={e.id}>
            <Link to={`/uebung/${e.id}`} className="press flex min-h-16 items-center gap-3 px-4 py-2">
              <span className="min-w-0 flex-1">
                <span className="block text-lg leading-snug font-bold break-words">{e.name}</span>
                <span className="block text-muted">{e.muscleGroup}</span>
              </span>
              <span className="figures shrink-0 text-right font-bold">{best ? `${formatNumber(best.weight)} kg × ${best.reps}` : '–'}</span>
              <ChevronRight aria-hidden size={22} className="shrink-0 text-muted" />
            </Link>
          </li>
        )
      })}
    </List>
  )
}
