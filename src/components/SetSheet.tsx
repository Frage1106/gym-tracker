import { useState } from 'react'
import type { SetType } from '../db/schema'
import type { SetRow } from '../logic/rows'
import { SetForm, setTypeLabel, type SetTexts } from './SetForm'
import { Button, ConfirmButton, Sheet } from './ui'

/** Ein Satz mit großen Tasten: Satzart wechseln, Werte ändern oder entfernen. */
export function SetSheet({
  row, initial, exercise, onClose, onType, onEdit, onSave, onRemove,
}: {
  row: SetRow | null
  initial: SetTexts
  exercise: string
  onClose: () => void
  /** Nur bei offenen Sätzen: gilt sofort, gespeicherte ändern sich erst mit dem Knopf */
  onType: (type: SetType) => void
  onEdit: (texts: SetTexts) => void
  onSave: (values: { type: SetType; weight: number; reps: number }) => Promise<boolean>
  onRemove: () => void
}) {
  return (
    <Sheet open={row !== null} onClose={onClose} title={exercise}>
      {row && <Content key={`${row.position}${row.logged?.id}`} {...{ row, initial, onClose, onType, onEdit, onSave, onRemove }} />}
    </Sheet>
  )
}

function Content({ row, initial, onClose, onType, onEdit, onSave, onRemove }: Omit<Parameters<typeof SetSheet>[0], 'row' | 'exercise'> & { row: SetRow }) {
  const [type, setType] = useState(row.type)
  const name = `${setTypeLabel(row.type)} ${row.number}`
  return (
    <>
      <SetForm
        type={type}
        onTypeChange={(t) => {
          setType(t)
          if (!row.logged) onType(t)
        }}
        initial={initial}
        onEdit={row.logged ? undefined : onEdit}
        submitLabel={row.logged ? 'Änderung speichern' : `${name} speichern`}
        onSubmit={async (weight, reps) => {
          if (await onSave({ type, weight, reps })) onClose()
        }}
      />
      <div className="mt-2">
        {row.logged ? (
          <ConfirmButton label="Satz entfernen" confirmLabel="Wirklich entfernen?" onConfirm={onRemove} />
        ) : (
          <Button variant="quiet" className="w-full" onClick={onRemove}>Satz entfernen</Button>
        )}
      </div>
    </>
  )
}
