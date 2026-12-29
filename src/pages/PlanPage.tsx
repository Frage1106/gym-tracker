import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MoveButtons } from '../components/MoveButtons'
import { attempt } from '../components/Toast'
import { WidgetNotice } from '../components/WidgetNotice'
import { NewTraining, TrainingChoice } from '../components/TrainingChoice'
import { List, Page, PageTitle, SectionTitle, Sheet } from '../components/ui'
import { assignWeekday, movePlanDay, planDaysSorted } from '../db/actions'
import { db } from '../db/schema'
import { WEEKDAYS } from '../logic/date'
import { plural } from '../logic/format'
import { widgetDays } from '../widget/widget'

export function PlanPage() {
  const data = useLiveQuery(async () => ({ planDays: await planDaysSorted(), planExercises: await db.planExercises.toArray() }))
  const [weekday, setWeekday] = useState<number | null>(null)
  if (!data) return <Page><PageTitle>Plan</PageTitle></Page>
  const { planDays, planExercises } = data
  const onDay = (w: number) => planDays.find((p) => p.weekdays.includes(w)) ?? null

  return (
    <Page>
      <PageTitle>Plan</PageTitle>

      <h2 className="mb-3 text-lg font-bold">Wochenplan</h2>
      <List>
        {WEEKDAYS.map((name, i) => {
          const plan = onDay(i + 1)
          return (
            <li key={name}>
              <button type="button" onClick={() => setWeekday(i + 1)} aria-haspopup="dialog" className="press flex min-h-14 w-full items-center gap-3 px-4 text-left">
                <span className="w-28 shrink-0 text-muted">{name}</span>
                <span className={`min-w-0 flex-1 truncate ${plan ? 'font-bold' : 'text-muted'}`}>{plan?.name ?? 'Ruhetag'}</span>
                <ChevronRight aria-hidden size={22} className="shrink-0 text-muted" />
              </button>
            </li>
          )
        })}
      </List>
      <WidgetNotice days={widgetDays(planDays)} />

      <SectionTitle>Trainingspläne</SectionTitle>
      {planDays.length > 0 && (
        <div className="mb-3">
          <List>
            {planDays.map((p, i) => (
              <li key={p.id} className="flex items-center">
                <Link to={`/plan/${p.id}`} className="press flex min-h-16 min-w-0 flex-1 flex-col justify-center py-2 pl-4">
                  <span className="text-lg leading-snug font-bold break-words">{p.name}</span>
                  <span className="text-muted">{plural(planExercises.filter((x) => x.planDayId === p.id).length, 'Übung', 'Übungen')}</span>
                </Link>
                <MoveButtons name={p.name} first={i === 0} last={i === planDays.length - 1} onMove={(step) => attempt(() => movePlanDay(p.id, step))} />
              </li>
            ))}
          </List>
        </div>
      )}
      <NewTraining />

      <Sheet open={weekday !== null} onClose={() => setWeekday(null)} title={weekday ? WEEKDAYS[weekday - 1]! : ''}>
        <TrainingChoice
          planDays={planDays}
          restOption
          weekday={weekday}
          selected={weekday ? onDay(weekday)?.id ?? null : null}
          onChoose={async (id) => {
            if (await attempt(() => assignWeekday(weekday!, id || null))) setWeekday(null)
          }}
        />
      </Sheet>
    </Page>
  )
}
