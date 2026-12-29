import { useLiveQuery } from 'dexie-react-hooks'
import { Pencil } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { DurationSheet } from '../components/DurationSheet'
import { useBack, useToday } from '../components/hooks'
import { SetEditSheet } from '../components/SetEditSheet'
import { SetDot, setTypeLabel } from '../components/SetForm'
import { attempt } from '../components/Toast'
import { BackHeader, Button, ConfirmButton, List, Page } from '../components/ui'
import { deleteSession, setNote } from '../db/actions'
import { db, type Session, type SetEntry } from '../db/schema'
import { formatRelative } from '../logic/date'
import { formatDuration, formatNumber } from '../logic/format'
import { groupByExercise, volume, workSetCount } from '../logic/sets'

async function load(id: string) {
  const session = (await db.sessions.get(id)) ?? null
  return {
    session,
    sets: await db.setEntries.where('sessionId').equals(id).toArray(),
    planExists: session ? (await db.planDays.get(session.planDayId)) !== undefined : false,
  }
}

export function SessionPage() {
  const { id = '' } = useParams()
  const data = useLiveQuery(() => load(id), [id])
  if (!data) return <Page>{null}</Page>
  if (!data.session) {
    return (
      <Page>
        <BackHeader title="Einheit nicht gefunden" fallback="/verlauf" />
        <p className="text-muted">Sie wurde wahrscheinlich gelöscht.</p>
      </Page>
    )
  }
  return <Detail key={id} session={data.session} sets={data.sets} planExists={data.planExists} />
}

function Detail({ session, sets, planExists }: { session: Session; sets: SetEntry[]; planExists: boolean }) {
  const today = useToday()
  const navigate = useNavigate()
  const back = useBack('/verlauf')
  const [editing, setEditing] = useState<SetEntry | null>(null)
  const [editingTime, setEditingTime] = useState(false)

  return (
    <Page>
      <BackHeader title={session.planName} subtitle={formatRelative(session.date, today)} fallback="/verlauf" />

      <dl className="grid grid-cols-[1.35fr_1fr_1.25fr] gap-2">
        <button type="button" onClick={() => setEditingTime(true)} aria-haspopup="dialog" className="press rounded-2xl bg-mat p-3 text-left">
          <dt className="flex items-center justify-between text-sm text-muted">Dauer <Pencil aria-label="ändern" size={14} /></dt>
          <dd className="figures mt-1 text-xl font-bold">{session.durationSec === null ? '–' : formatDuration(session.durationSec)}</dd>
        </button>
        <Stat label="Arbeitssätze" value={String(workSetCount(sets))} />
        <Stat label="Bewegt" value={`${formatNumber(Math.round(volume(sets)))} kg`} />
      </dl>

      <div className="mt-6 space-y-3">
        {sets.length === 0 && <p className="text-muted">In dieser Einheit sind keine Sätze eingetragen.</p>}
        {groupByExercise(sets).map((g) => (
          <section key={g.exerciseId}>
            <List>
              <li className="px-4 pt-3 pb-2"><h2 className="text-lg font-bold break-words">{g.name}</h2></li>
              {g.sets.map((s, i) => (
                <li key={s.id}>
                  <button type="button" onClick={() => setEditing(s)} aria-haspopup="dialog" className="press flex min-h-12 w-full items-center gap-2 px-4 text-left">
                    <SetDot type={s.type} />
                    <span className="flex-1 text-muted">
                      {setTypeLabel(s.type)} {g.sets.slice(0, i + 1).filter((x) => x.type === s.type).length}
                    </span>
                    <span className="figures text-lg font-bold">{formatNumber(s.weight)} kg × {s.reps}</span>
                  </button>
                </li>
              ))}
            </List>
          </section>
        ))}
      </div>

      {planExists && (
        <Button className="mt-4 w-full" onClick={() => navigate(`/training/${session.date}/${session.planDayId}`)}>Sätze ergänzen</Button>
      )}

      <Note session={session} />

      <div className="mt-6">
        <ConfirmButton
          label="Einheit löschen"
          confirmLabel="Einheit und alle Sätze löschen?"
          onConfirm={async () => {
            if (await attempt(() => deleteSession(session.id))) back()
          }}
        />
      </div>

      <SetEditSheet entry={editing} onClose={() => setEditing(null)} />
      <DurationSheet
        open={editingTime}
        onClose={() => setEditingTime(false)}
        initialSec={session.durationSec}
        onSave={(minutes) => db.sessions.update(session.id, { durationSec: minutes * 60 })}
      />
    </Page>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-mat p-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="figures mt-1 text-xl font-bold">{value}</dd>
    </div>
  )
}

/** Speichert beim Tippen, nicht erst beim Verlassen: ein App-Wechsel darf nichts löschen. */
function Note({ session }: { session: Session }) {
  const [text, setText] = useState(session.note)
  const saved = useRef(session.note)
  useEffect(() => {
    if (text === saved.current) return
    saved.current = text
    void attempt(() => setNote(session.id, text))
  }, [text, session.id])
  return (
    <label className="mt-6 block">
      <span className="mb-1.5 block font-semibold">Notiz</span>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        maxLength={2000}
        className="w-full rounded-xl border-2 border-line bg-floor px-4 py-3 outline-none focus:border-accent"
      />
    </label>
  )
}
