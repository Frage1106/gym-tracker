import { useLiveQuery } from 'dexie-react-hooks'
import { Star } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MoveButtons } from '../components/MoveButtons'
import { SwipeRow } from '../components/SwipeRow'
import { attempt } from '../components/Toast'
import { WidgetNotice } from '../components/WidgetNotice'
import { NewTraining } from '../components/TrainingChoice'
import { List, Page, PageTitle } from '../components/ui'
import { deletePlanDay, isFavorite, movePlanDay, planDaysSorted, togglePlanDayFavorite } from '../db/actions'
import { db, type PlanDay } from '../db/schema'
import { WEEKDAYS_SHORT } from '../logic/date'
import { plural } from '../logic/format'
import { widgetDays } from '../widget/widget'

const sameGroup = (a: PlanDay, b: PlanDay | undefined) => b !== undefined && isFavorite(a) === isFavorite(b)

export function PlanPage() {
  const data = useLiveQuery(async () => ({ planDays: await planDaysSorted(), planExercises: await db.planExercises.toArray() }))
  const [openId, setOpenId] = useState<string | null>(null)
  if (!data) return <Page><PageTitle>Trainingspläne</PageTitle></Page>
  const { planDays, planExercises } = data

  return (
    <Page>
      <PageTitle>Trainingspläne</PageTitle>
      {planDays.length > 0 && (
        <div className="mb-3">
          <List>
            {planDays.map((p, i) => (
              <SwipeRow
                key={p.id}
                favorite={isFavorite(p)}
                open={openId === p.id}
                onOpenChange={(open) => setOpenId((current) => (open ? p.id : current === p.id ? null : current))}
                onFavorite={() => attempt(() => togglePlanDayFavorite(p.id))}
                onDelete={async () => {
                  if (!(await attempt(() => deletePlanDay(p.id)))) setOpenId(null)
                }}
              >
                <Link to={`/plan/${p.id}`} draggable={false} className="press flex min-h-16 min-w-0 flex-1 flex-col justify-center py-2 pl-4">
                  <span className="text-lg leading-snug font-bold break-words">
                    {p.name}
                    {isFavorite(p) && <Star role="img" aria-label="Favorit" size={19} className="ml-1.5 inline-block fill-yellow align-[-0.15em] text-accent" />}
                  </span>
                  <span className="text-muted">
                    {p.weekdays.map((w) => WEEKDAYS_SHORT[w - 1]).join(', ') || 'Kein fester Tag'} · {plural(planExercises.filter((x) => x.planDayId === p.id).length, 'Übung', 'Übungen')}
                  </span>
                </Link>
                <MoveButtons name={p.name} first={!sameGroup(p, planDays[i - 1])} last={!sameGroup(p, planDays[i + 1])} onMove={(step) => attempt(() => movePlanDay(p.id, step))} />
              </SwipeRow>
            ))}
          </List>
        </div>
      )}
      <NewTraining />
      <WidgetNotice days={widgetDays(planDays)} />
    </Page>
  )
}
