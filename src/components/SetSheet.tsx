import { useState } from 'react'
import type { SetType } from '../db/schema'
import type { SetRow } from '../logic/rows'
import { SetForm, setTypeLabel, type SetTexts } from './SetForm'
import { Button, ConfirmButton, Sheet, TextField } from './ui'

/** Ein Satz mit großen Tasten: Satzart wechseln, Werte ändern oder entfernen. */
export function SetSheet({
  row, initial, note, exercise, onClose, onType, onEdit, onNote, onSave, onRemove,
}: {
  row: SetRow | null
  initial: SetTexts
  note: string
  exercise: string
  onClose: () => void
  /** Nur bei offenen Sätzen: gilt sofort, gespeicherte ändern sich erst mit dem Knopf */
  onType: (type: SetType) => void
  onEdit: (texts: SetTexts) => void
  /** Gilt bei jedem Buchstaben, ein App-Wechsel darf nichts löschen */
  onNote: (note: string) => void
  onSave: (values: { type: SetType; weight: number; reps: number }) => Promise<boolean>
  onRemove: () => void
}) {
  return (
    <Sheet open={row !== null} onClose={onClose} title={exercise}>
      {row && <Content key={`${row.position}${row.logged?.id}`} {...{ row, initial, note, onClose, onType, onEdit, onNote, onSave, onRemove }} />}
    </Sheet>
  )
}

function Content({ row, initial, note, onClose, onType, onEdit, onNote, onSave, onRemove }: Omit<Parameters<typeof SetSheet>[0], 'row' | 'exercise'> & { row: SetRow }) {
  const [type, setType] = useState(row.type)
  const [text, setText] = useState(note)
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
      >
        <TextField
          label="Notiz"
          value={text}
          maxLength={200}
          enterKeyHint="done"
          placeholder={row.previous?.note && `Letztes Mal: ${row.previous.note}`}
          onChange={(e) => {
            setText(e.target.value)
            onNote(e.target.value)
          }}
        />
      </SetForm>
      <div className="mt-2">
        {row.logged ? (
          <ConfirmButton label="Satz entfernen" confirmLabel="Wirklich entfernen?" onConfirm={onRemove} />
        ) : (
          <Button variant="quiet" className="w-full justify-center" onClick={onRemove}>Satz entfernen</Button>
        )}
      </div>
    </>
  )
}
