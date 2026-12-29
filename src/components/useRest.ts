import { useEffect, useState } from 'react'

const KEY = 'gym-tracker-pause'
/** So lange bleibt 0:00 nach dem Ende stehen */
const SHOW_END_MS = 60_000

function read(): number | null {
  try {
    return Number(localStorage.getItem(KEY)) || null
  } catch {
    return null
  }
}

function write(until: number | null) {
  try {
    if (until === null) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, String(until))
  } catch {
    // Ohne Speicher läuft die Pause nur bis zum nächsten Laden.
  }
}

/** Satzpause als Countdown. Rechnet mit der Uhrzeit und stimmt deshalb auch nach gesperrtem Bildschirm. */
export function useRest(): { left: number | null; start: (sec: number) => void; stop: () => void } {
  const [until, setUntil] = useState(read)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (until === null) return
    const update = () => setNow(Date.now())
    update()
    const timer = setInterval(update, 250)
    return () => clearInterval(timer)
  }, [until])
  const set = (value: number | null) => {
    write(value)
    setNow(Date.now())
    setUntil(value)
  }
  const active = until !== null && now < until + SHOW_END_MS
  return {
    left: active ? Math.max(0, Math.ceil((until - now) / 1000)) : null,
    start: (sec) => set(Date.now() + sec * 1000),
    stop: () => set(null),
  }
}
