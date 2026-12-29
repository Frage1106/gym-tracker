import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { MoveButtons } from '../components/MoveButtons'
import { attempt } from '../components/Toast'
import { WidgetNotice } from '../components/WidgetNotice'
import { NewTraining } from '../components/TrainingChoice'
import { List, Page, PageTitle } from '../components/ui'
import { movePlanDay, planDaysSorted } from '../db/actions'
import { db } from '../db/schema'
import { WEEKDAYS_SHORT } from '../logic/date'
import { plural } from '../logic/format'
import { widgetDays } from '../widget/widget'

export function PlanPage() {
  const data = useLiveQuery(async () => ({ planDays: await planDaysSorted(), planExercises: await db.planExercises.toArray() }))
  if (!data) return <Page><PageTitle>Trainingspläne</PageTitle></Page>
  const { planDays, planExercises } = data

  return (
    <Page>
      <PageTitle>Trainingspläne</PageTitle>
      {planDays.length > 0 && (
        <div className="mb-3">
          <List>
            {planDays.map((p, i) => (
              <li key={p.id} className="flex items-center">
                <Link to={`/plan/${p.id}`} className="press flex min-h-16 min-w-0 flex-1 flex-col justify-center py-2 pl-4">
                  <span className="text-lg leading-snug font-bold break-words">{p.name}</span>
                  <span className="text-muted">
                    {p.weekdays.map((w) => WEEKDAYS_SHORT[w - 1]).join(', ') || 'Kein fester Tag'} · {plural(planExercises.filter((x) => x.planDayId === p.id).length, 'Übung', 'Übungen')}
                  </span>
                </Link>
                <MoveButtons name={p.name} first={i === 0} last={i === planDays.length - 1} onMove={(step) => attempt(() => movePlanDay(p.id, step))} />
              </li>
            ))}
          </List>
        </div>
      )}
      <NewTraining />
      <WidgetNotice days={widgetDays(planDays)} />
    </Page>
  )
}
