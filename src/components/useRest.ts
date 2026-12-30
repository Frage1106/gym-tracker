import { useEffect, useState } from 'react'

const KEY = 'gym-tracker-pause'
/** So lange bleibt 0:00 nach dem Ende stehen */
const SHOW_END_MS = 60_000

interface Rest {
  until: number
  /** Ganze Länge in Sekunden */
  total: number
}

function read(): Rest | null {
  try {
    const [until, total] = (localStorage.getItem(KEY) ?? '').split('/').map(Number)
    return until ? { until, total: total || 1 } : null
  } catch {
    return null
  }
}

function write(rest: Rest | null) {
  try {
    if (rest === null) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, `${rest.until}/${rest.total}`)
  } catch {
    // Ohne Speicher läuft die Pause nur bis zum nächsten Laden.
  }
}

/** Satzpause als Countdown. Rechnet mit der Uhrzeit und stimmt deshalb auch nach gesperrtem Bildschirm. */
export function useRest(): { left: number | null; /** 1 = gerade begonnen, 0 = vorbei */ share: number; start: (sec: number) => void; stop: () => void } {
  const [rest, setRest] = useState(read)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (rest === null) return
    const update = () => setNow(Date.now())
    update()
    const timer = setInterval(update, 250)
    return () => clearInterval(timer)
  }, [rest])
  const set = (value: Rest | null) => {
    write(value)
    setNow(Date.now())
    setRest(value)
  }
  const active = rest !== null && now < rest.until + SHOW_END_MS
  const left = active ? Math.max(0, (rest.until - now) / 1000) : null
  return {
    left: left === null ? null : Math.ceil(left),
    share: active ? Math.min(1, left! / rest.total) : 0,
    start: (total) => set({ until: Date.now() + total * 1000, total }),
    stop: () => set(null),
  }
}
