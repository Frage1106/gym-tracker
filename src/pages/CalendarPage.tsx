import { useSearchParams } from 'react-router-dom'
import { useToday } from '../components/hooks'
import { MonthView } from '../components/MonthView'
import { Page, PageTitle, Segmented } from '../components/ui'
import { WeekView } from '../components/WeekView'
import { YearView } from '../components/YearView'
import { isDateKey, type DateKey } from '../logic/date'

const VIEWS = [
  { value: 'woche' as const, label: 'Woche' },
  { value: 'monat' as const, label: 'Monat' },
  { value: 'jahr' as const, label: 'Jahr' },
]
type View = (typeof VIEWS)[number]['value']

/** Ansicht und Tag stehen in der Adresse, damit „Zurück“ aus einer Einheit wieder an derselben Stelle landet. */
export function CalendarPage() {
  const today = useToday()
  const [params, setParams] = useSearchParams()
  const view = VIEWS.find((v) => v.value === params.get('ansicht'))?.value ?? 'woche'
  const wanted = params.get('tag')
  const date = isDateKey(wanted) && wanted < today ? wanted : today
  const show = (next: View, day: DateKey) => setParams({ ansicht: next, ...(day < today && { tag: day }) }, { replace: true })
  const props = { today, date, onDate: (day: DateKey) => show(view, day) }

  return (
    <Page>
      <PageTitle>Kalender</PageTitle>
      <div className="mb-5 rounded-xl border border-line/70">
        <Segmented label="Ansicht" options={VIEWS} value={view} onChange={(v) => show(v, date)} />
      </div>
      {view === 'woche' && <WeekView {...props} />}
      {view === 'monat' && <MonthView {...props} />}
      {view === 'jahr' && <YearView {...props} onMonth={(month) => show('monat', month)} />}
    </Page>
  )
}
