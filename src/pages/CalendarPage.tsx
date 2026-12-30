import { useSearchParams } from 'react-router-dom'
import { useToday } from '../components/hooks'
import { MonthView } from '../components/MonthView'
import { Page, Tabs } from '../components/ui'
import { WeekView } from '../components/WeekView'
import { YearView } from '../components/YearView'
import { addDays, isDateKey, mondayOf, type DateKey } from '../logic/date'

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
  // Bis zum Ende dieser Woche, so weit steht der Wochenplan fest.
  const date = isDateKey(wanted) && wanted <= addDays(mondayOf(today), 6) ? wanted : today
  const show = (next: View, day: DateKey) => setParams({ ansicht: next, ...(day !== today && { tag: day }) }, { replace: true })
  const props = {
    today, date,
    onDate: (day: DateKey) => show(view, day),
    tabs: <Tabs label="Ansicht" options={VIEWS} value={view} onChange={(v) => show(v, date)} />,
  }

  return (
    <Page>
      {view === 'woche' && <WeekView {...props} />}
      {view === 'monat' && <MonthView {...props} />}
      {view === 'jahr' && <YearView {...props} onMonth={(month) => show('monat', month)} />}
    </Page>
  )
}
