import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { BottomDock } from './components/BottomDock'
import { Toast } from './components/Toast'
import { DataPage } from './pages/DataPage'
import { ExercisePage } from './pages/ExercisePage'
import { HistoryPage } from './pages/HistoryPage'
import { PlanDayPage } from './pages/PlanDayPage'
import { PlanPage } from './pages/PlanPage'
import { SessionPage } from './pages/SessionPage'
import { TodayPage } from './pages/TodayPage'
import { WeekPage } from './pages/WeekPage'
import { WidgetPage } from './pages/WidgetPage'
import { WorkoutPage } from './pages/WorkoutPage'

export function App() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  // Beim Training sitzt unten der Timer statt der Navigation.
  const inWorkout = pathname.startsWith('/training/')

  return (
    <>
      <Routes>
        <Route path="/" element={<TodayPage />} />
        <Route path="/woche" element={<WeekPage />} />
        <Route path="/plan" element={<PlanPage />} />
        <Route path="/plan/:id" element={<PlanDayPage />} />
        <Route path="/verlauf" element={<HistoryPage />} />
        <Route path="/uebung/:id" element={<ExercisePage />} />
        <Route path="/einheit/:id" element={<SessionPage />} />
        <Route path="/training/:date/:planDayId" element={<WorkoutPage />} />
        <Route path="/daten" element={<DataPage />} />
        <Route path="/widget" element={<WidgetPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {!inWorkout && <BottomDock />}
      <Toast />
    </>
  )
}
