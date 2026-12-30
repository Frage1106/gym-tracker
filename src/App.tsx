import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { BottomDock } from './components/BottomDock'
import { Toast } from './components/Toast'
import { CalendarPage } from './pages/CalendarPage'
import { ExercisePage } from './pages/ExercisePage'
import { ImportPage } from './pages/ImportPage'
import { PlanDayPage } from './pages/PlanDayPage'
import { PlanPage } from './pages/PlanPage'
import { SessionPage } from './pages/SessionPage'
import { SettingsPage } from './pages/SettingsPage'
import { StatsPage } from './pages/StatsPage'
import { SummaryPage } from './pages/SummaryPage'
import { TodayPage } from './pages/TodayPage'
import { WidgetPage } from './pages/WidgetPage'
import { WorkoutPage } from './pages/WorkoutPage'

export function App() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  // Training und Zusammenfassung nutzen den ganzen Bildschirm und haben oben ihren eigenen Rückweg.
  const fullScreen = pathname.startsWith('/training/') || pathname.endsWith('/fertig')

  return (
    <>
      <Routes>
        <Route path="/" element={<TodayPage />} />
        <Route path="/kalender" element={<CalendarPage />} />
        <Route path="/plan" element={<PlanPage />} />
        <Route path="/plan/:id" element={<PlanDayPage />} />
        <Route path="/statistiken" element={<StatsPage />} />
        <Route path="/verlauf" element={<Navigate to="/statistiken" replace />} />
        <Route path="/uebung/:id" element={<ExercisePage />} />
        <Route path="/einheit/:id" element={<SessionPage />} />
        <Route path="/einheit/:id/fertig" element={<SummaryPage />} />
        <Route path="/training/:date/:planDayId" element={<WorkoutPage />} />
        <Route path="/einstellungen" element={<SettingsPage />} />
        <Route path="/import" element={<ImportPage />} />
        <Route path="/widget" element={<WidgetPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {!fullScreen && <BottomDock />}
      <Toast />
    </>
  )
}
