import { useState } from 'react'
import { parseWhole } from '../logic/format'
import { attempt } from './Toast'
import { Button, NumberField, Sheet } from './ui'

/** Trainingsdauer von Hand eintragen, in Minuten. */
export function DurationSheet({
  open, onClose, initialSec, onSave,
}: {
  open: boolean
  onClose: () => void
  initialSec: number | null
  onSave: (minutes: number) => Promise<unknown>
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Trainingsdauer">
      <DurationForm initialSec={initialSec} onSave={onSave} onClose={onClose} />
    </Sheet>
  )
}

function DurationForm({ initialSec, onSave, onClose }: { initialSec: number | null; onSave: (m: number) => Promise<unknown>; onClose: () => void }) {
  const [text, setText] = useState(initialSec === null ? '' : String(Math.max(1, Math.round(initialSec / 60))))
  const minutes = parseWhole(text, 1, 1440)
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault()
        if (minutes !== null && (await attempt(() => onSave(minutes)))) onClose()
      }}
    >
      <NumberField
        label="Dauer"
        unit="Minuten"
        value={text}
        onChange={setText}
        onStep={(d) => setText(String(Math.min(1440, Math.max(5, (minutes ?? 55) + d * 5))))}
      />
      <Button type="submit" variant="primary" disabled={minutes === null} className="w-full">Dauer speichern</Button>
    </form>
  )
}
