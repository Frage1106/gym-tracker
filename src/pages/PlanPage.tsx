import { useLiveQuery } from 'dexie-react-hooks'
import { Star } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MoveButtons } from '../components/MoveButtons'
import { SwipeRow } from '../components/SwipeRow'
import { attempt } from '../components/Toast'
import { WidgetNotice } from '../components/WidgetNotice'
import { NewTraining } from '../components/TrainingChoice'
import { useToday } from '../components/hooks'
import { Page, PageTitle, SortButton } from '../components/ui'
import { deletePlanDay, isFavorite, movePlanDay, planDaysSorted, togglePlanDayFavorite } from '../db/actions'
import { db, type PlanDay } from '../db/schema'
import { formatWeekdays } from '../logic/date'
import { plural } from '../logic/format'
import { plannedFor } from '../logic/week'
import { widgetDays } from '../widget/widget'

const sameGroup = (a: PlanDay, b: PlanDay | undefined) => b !== undefined && isFavorite(a) === isFavorite(b)

export function PlanPage() {
  const data = useLiveQuery(async () => ({ planDays: await planDaysSorted(), planExercises: await db.planExercises.toArray() }))
  const today = useToday()
  const [openId, setOpenId] = useState<string | null>(null)
  const [sorting, setSorting] = useState(false)
  if (!data) return <Page><PageTitle>Trainingspläne</PageTitle></Page>
  const { planDays, planExercises } = data
  const todaysId = plannedFor(today, planDays)?.id

  return (
    <Page>
      <PageTitle action={planDays.length > 1 && <SortButton sorting={sorting} onToggle={() => setSorting(!sorting)} />}>Trainingspläne</PageTitle>
      {planDays.length > 0 && (
        <ul className="mb-2">
          {planDays.map((p, i) => (
            <SwipeRow
              key={p.id}
              favorite={isFavorite(p)}
              stage={p.id === todaysId}
              open={openId === p.id}
              onOpenChange={(open) => setOpenId((current) => (open ? p.id : current === p.id ? null : current))}
              onFavorite={() => attempt(() => togglePlanDayFavorite(p.id))}
              onDelete={async () => {
                if (!(await attempt(() => deletePlanDay(p.id)))) setOpenId(null)
              }}
            >
              <Link to={`/plan/${p.id}`} draggable={false} className="press-row flex min-h-21 min-w-0 flex-1 items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block text-[1.5625rem] leading-tight font-bold break-words">{p.name}</span>
                  <span className="mt-0.5 block text-muted">
                    {formatWeekdays(p.weekdays) || 'Kein fester Tag'}, {plural(planExercises.filter((x) => x.planDayId === p.id).length, 'Übung', 'Übungen')}
                  </span>
                </span>
                {isFavorite(p) && <Star role="img" aria-label="Favorit" size={22} className="shrink-0 fill-current text-star" />}
                {p.id === todaysId && !sorting && <span className="shrink-0 text-[1.0625rem] font-bold">Heute</span>}
              </Link>
              {sorting && <MoveButtons name={p.name} first={!sameGroup(p, planDays[i - 1])} last={!sameGroup(p, planDays[i + 1])} onMove={(step) => attempt(() => movePlanDay(p.id, step))} />}
            </SwipeRow>
          ))}
        </ul>
      )}
      <NewTraining />
      <WidgetNotice days={widgetDays(planDays)} />
    </Page>
  )
}
