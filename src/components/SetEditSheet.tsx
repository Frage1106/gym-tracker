import { useState } from 'react'
import { deleteSet, updateSet } from '../db/actions'
import type { SetEntry } from '../db/schema'
import { weightToInput } from '../logic/format'
import { SetForm } from './SetForm'
import { attempt } from './Toast'
import { ConfirmButton, Sheet } from './ui'

/** Einen gespeicherten Satz korrigieren oder löschen. */
export function SetEditSheet({ entry, onClose }: { entry: SetEntry | null; onClose: () => void }) {
  return (
    <Sheet open={entry !== null} onClose={onClose} title={entry?.exerciseName ?? ''}>
      {entry && <EditForm key={entry.id} entry={entry} onClose={onClose} />}
    </Sheet>
  )
}

function EditForm({ entry, onClose }: { entry: SetEntry; onClose: () => void }) {
  const [type, setType] = useState(entry.type)
  return (
    <>
      <SetForm
        type={type}
        onTypeChange={setType}
        initial={{ weight: weightToInput(entry.weight), reps: String(entry.reps) }}
        submitLabel="Änderung speichern"
        onSubmit={async (weight, reps) => {
          if (await attempt(() => updateSet(entry.id, { type, weight, reps }))) onClose()
        }}
      />
      <div className="mt-2">
        <ConfirmButton
          label="Satz löschen"
          confirmLabel="Wirklich löschen?"
          onConfirm={async () => {
            if (await attempt(() => deleteSet(entry.id))) onClose()
          }}
        />
      </div>
    </>
  )
}
