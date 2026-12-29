import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { isDateKey, toDateKey, type DateKey } from '../logic/date'

/** Heutiger Tag. Springt um, wenn die App über Mitternacht offen bleibt. */
export function useToday(): DateKey {
  const [today, setToday] = useState(() => toDateKey(new Date()))
  useEffect(() => {
    const update = () => setToday(toDateKey(new Date()))
    const timer = setInterval(update, 30_000)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  return today
}

/** Welchen Tag die Seite „Heute“ zeigt. Steht in der Adresse, damit man aus einem Training zu diesem Tag zurückkommt. */
export function useShownDay(): { day: DateKey; today: DateKey; show: (day: DateKey) => void } {
  const today = useToday()
  const [params, setParams] = useSearchParams()
  const chosen = params.get('tag')
  return {
    day: isDateKey(chosen) ? chosen : today,
    today,
    show: (day) => setParams(day === today ? {} : { tag: day }, { replace: true }),
  }
}

/** Sekunden seit dem Start. Rechnet mit der Uhrzeit und stimmt deshalb auch nach gesperrtem Bildschirm. */
export function useElapsed(start: number | null): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (start === null) return
    const update = () => setNow(Date.now())
    update()
    const timer = setInterval(update, 1000)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [start])
  return start === null ? 0 : Math.max(0, (now - start) / 1000)
}

/** Zurück in der App, bei direktem Einstieg zur angegebenen Seite. */
export function useBack(fallback: string): () => void {
  const navigate = useNavigate()
  return () => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate(fallback, { replace: true }))
}
