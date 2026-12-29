import { useEffect, useRef, useSyncExternalStore } from 'react'
import { UserError } from '../db/actions'

let message: string | null = null
const listeners = new Set<() => void>()

export function showMessage(text: string | null) {
  message = text
  listeners.forEach((l) => l())
}

/** Führt eine Änderung aus und zeigt Fehler an, statt sie zu verschlucken. */
export async function attempt(action: () => Promise<unknown>): Promise<boolean> {
  showMessage(null)
  try {
    await action()
    return true
  } catch (e) {
    console.error(e)
    showMessage(e instanceof UserError ? e.message : 'Das konnte nicht gespeichert werden. Bitte versuche es noch einmal.')
    return false
  }
}

export function Toast() {
  const text = useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => message)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!text) return
    // Als Popover liegt die Meldung auch über geöffneten Dialogen.
    ref.current?.showPopover?.()
    const timer = setTimeout(() => showMessage(null), 5000)
    return () => clearTimeout(timer)
  }, [text])
  return (
    <div role="alert">
      {text && (
        <div
          ref={ref}
          popover="manual"
          className="fixed inset-x-4 top-[calc(1rem+env(safe-area-inset-top,0px))] bottom-auto m-0 mx-auto w-auto max-w-md rounded-xl bg-chalk px-4 py-3 font-semibold text-floor"
        >
          {text}
        </div>
      )}
    </div>
  )
}
