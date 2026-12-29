import { useState } from 'react'
import { isOutdated, markSent, updateLink, type WidgetDays } from '../widget/widget'
import { ButtonLink } from './ui'

/** Erscheint nur, wenn ein Widget eingerichtet ist und noch den alten Wochenplan zeigt. */
export function WidgetNotice({ days }: { days: WidgetDays }) {
  const [, setSent] = useState(0)
  if (!isOutdated(days)) return null
  return (
    <div className="mt-3 rounded-2xl bg-mat p-4">
      <p className="mb-3">Dein iPhone-Widget zeigt noch den alten Wochenplan.</p>
      <ButtonLink
        href={updateLink(days)}
        onClick={() => {
          markSent(days)
          setSent((n) => n + 1)
        }}
      >
        Widget aktualisieren
      </ButtonLink>
    </div>
  )
}
