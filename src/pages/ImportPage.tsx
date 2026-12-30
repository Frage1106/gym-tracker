import { Download, FileUp } from 'lucide-react'
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToday } from '../components/hooks'
import { saveFile } from '../components/saveFile'
import { attempt, showMessage } from '../components/Toast'
import { BackHeader, Button, Page, SectionTitle, Sheet } from '../components/ui'
import { UserError } from '../db/actions'
import { importSessions, previewImport, type ImportPreview } from '../db/importSessions'
import { MUSCLE_GROUPS } from '../db/schema'
import { formatDate } from '../logic/date'
import { plural } from '../logic/format'
import { decodeText, parseImport, TEMPLATE, type ImportTable } from '../logic/importTable'

const EXAMPLE = [
  ['3.11.2025', 'Push', 'Bankdrücken', '80', '8'],
  ['3.11.2025', 'Push', 'Bankdrücken', '82,5', '6'],
  ['3.11.2025', 'Push', 'Dips', '', '3x12'],
]

export function ImportPage() {
  const today = useToday()
  const navigate = useNavigate()
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [preview, setPreview] = useState<(ImportPreview & Pick<ImportTable, 'problems' | 'missing'>) | null>(null)

  const check = (content: string) =>
    attempt(async () => {
      if (content.trimStart().startsWith('{')) throw new UserError('Das ist ein Backup. Lies es unter „Einstellungen“ mit „Backup einlesen“ ein.')
      const { sessions, problems, missing } = parseImport(content, today)
      if (sessions.length === 0 && problems.length === 0 && !missing) throw new UserError('Darin stehen keine Einheiten.')
      setPreview({ ...(await previewImport(sessions)), problems, missing })
    })

  return (
    <Page>
      <BackHeader title="Alte Einheiten importieren" fallback="/einstellungen" />
      <p>Schreib deine alten Einheiten in eine Tabelle, zum Beispiel in Excel oder Numbers. Jede Zeile ist ein Satz:</p>
      <div className="mt-4 overflow-x-auto">
        <table className="figures w-full text-left text-[0.9375rem]">
          <thead>
            <tr className="text-muted">{TEMPLATE.slice(0, 5).map(({ label }) => <th key={label} className="py-1.5 pr-2 font-semibold last:pr-0">{label}</th>)}</tr>
          </thead>
          <tbody>
            {EXAMPLE.map((row, i) => (
              <tr key={i} className="border-t border-raised">{row.map((c, j) => <td key={j} className="py-1.5 pr-2 last:pr-0">{c}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-4 list-disc space-y-1.5 pl-5">
        <li>„3x12“ bei Wdh. zählt als drei Sätze. Ohne Gewicht bleibt das Feld leer.</li>
        <li>Wenn du magst, ergänz die Spalten Satzart (Aufwärmsatz oder Arbeitssatz), Dauer in Minuten, Muskelgruppe und Notiz.</li>
      </ul>

      <SectionTitle>Datei</SectionTitle>
      <div className="flex flex-col gap-2">
        <Button variant="primary" onClick={() => input.current?.click()}><FileUp aria-hidden size={20} /> CSV-Datei auswählen</Button>
        <Button onClick={() => attempt(() => saveFile('gym-tracker-vorlage.csv', 'text/csv', `\uFEFF${TEMPLATE.map((t) => t.label).join(';')}\r\n`))}>
          <Download aria-hidden size={20} /> Leere Vorlage speichern
        </Button>
      </div>
      <input
        ref={input}
        type="file"
        accept=".csv,.tsv,.txt,text/csv,text/plain,text/tab-separated-values"
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          if (/\.(xlsx?|numbers|ods)$/i.test(file.name)) return showMessage('Speichere die Tabelle zuerst als CSV-Datei.')
          await check(decodeText(await file.arrayBuffer()))
        }}
      />

      <SectionTitle>Oder einfügen</SectionTitle>
      <label className="block">
        <span className="mb-1.5 block">Kopier die Zellen aus deiner Tabelle und füg sie hier ein.</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={5}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          className="w-full rounded-xl border-2 border-line bg-floor px-4 py-3 outline-none focus:border-chalk"
        />
      </label>
      <Button className="mt-2 w-full" disabled={!text.trim()} onClick={() => check(text)}>Eingefügtes prüfen</Button>

      <Sheet open={preview !== null} onClose={() => setPreview(null)} title="Import prüfen">
        {preview && (
          <Preview
            preview={preview}
            onMuscle={(name, muscleGroup) =>
              setPreview({ ...preview, newExercises: preview.newExercises.map((e) => (e.name === name ? { ...e, muscleGroup } : e)) })}
            onCancel={() => setPreview(null)}
            onImport={async () => {
              let count = 0
              if (!(await attempt(async () => { count = await importSessions(preview.sessions, preview.newExercises) }))) return
              showMessage(`${plural(count, 'Einheit', 'Einheiten')} importiert`)
              navigate(`/kalender?ansicht=monat&tag=${preview.sessions.at(-1)!.date}`)
            }}
          />
        )}
      </Sheet>
    </Page>
  )
}

const MAX_PROBLEMS = 8

function Preview({ preview, onMuscle, onCancel, onImport }: {
  preview: ImportPreview & Pick<ImportTable, 'problems' | 'missing'>
  onMuscle: (name: string, muscleGroup: string) => void
  onCancel: () => void
  onImport: () => Promise<void>
}) {
  const [busy, setBusy] = useState(false)
  const { sessions, existing, newExercises, problems, missing } = preview
  const sets = sessions.reduce((sum, s) => sum + s.sets.length, 0)
  const open = newExercises.filter((e) => e.muscleGroup === null).length
  if (missing) {
    return (
      <>
        <p className="font-bold">{missing.columns.length === 1 ? 'Diese Spalte fehlt' : 'Diese Spalten fehlen'} in deiner Tabelle: {missing.columns.join(', ')}</p>
        {missing.found.length > 0 && <p className="mt-2 break-words">Gefunden: {missing.found.map((f) => `„${f}“`).join(', ')}</p>}
        <p className="mt-2 mb-5 text-muted">
          In der ersten Zeile müssen die Überschriften stehen.
          {missing.columns.includes('Datum') && ' Schreib das Datum mit Jahr, zum Beispiel 3.11.2025.'}
        </p>
        <Button className="w-full" onClick={onCancel}>Schließen</Button>
      </>
    )
  }
  return (
    <>
      {sessions.length > 0 ? (
        <p>
          <strong>{plural(sessions.length, 'neue Einheit', 'neue Einheiten')} mit {plural(sets, 'Satz', 'Sätzen')}</strong>, {sessions.length === 1
            ? `vom ${formatDate(sessions[0]!.date)}`
            : `vom ${formatDate(sessions[0]!.date)} bis ${formatDate(sessions.at(-1)!.date)}`}.
        </p>
      ) : (
        <p className="font-bold">Es gibt nichts Neues zu importieren.</p>
      )}
      {existing > 0 && <p className="mt-2 text-muted">{plural(existing, 'Einheit ist', 'Einheiten sind')} schon eingetragen und {existing === 1 ? 'bleibt' : 'bleiben'} unverändert.</p>}

      {problems.length > 0 && (
        <div className="mt-4 rounded-xl border-2 border-red-text p-3">
          <p className="font-bold">{plural(problems.length, 'Zeile wird', 'Zeilen werden')} nicht übernommen</p>
          <ul className="mt-1 space-y-0.5">
            {problems.slice(0, MAX_PROBLEMS).map((p) => <li key={p.line} className="break-words">Zeile {p.line}: {p.reason}</li>)}
          </ul>
          {problems.length > MAX_PROBLEMS && <p className="mt-1">und {problems.length - MAX_PROBLEMS} weitere</p>}
          {sessions.length > 0 && <p className="mt-2">Korrigier sie vor dem Import. In schon importierte Einheiten lassen sich fehlende Sätze nicht mehr nachimportieren.</p>}
        </div>
      )}

      {sessions.length > 0 && newExercises.length > 0 && (
        <>
          <h3 className="mt-5 text-lg font-bold">Neue Übungen</h3>
          <p className="mb-2 text-muted">Prüf bitte die Muskelgruppen, sie lassen sich für alte Einheiten später nicht mehr ändern.</p>
          <ul className="space-y-2">
            {newExercises.map((e) => (
              <li key={e.name}>
                <label className="flex items-center gap-3">
                  <span className="min-w-0 flex-1 break-words">{e.name}</span>
                  <select
                    value={e.muscleGroup ?? ''}
                    onChange={(ev) => onMuscle(e.name, ev.target.value)}
                    className={`h-12 w-36 shrink-0 rounded-xl border-2 bg-floor px-2 font-semibold ${e.muscleGroup ? 'border-line' : 'border-chalk'}`}
                  >
                    <option value="" disabled>Auswählen</option>
                    {MUSCLE_GROUPS.map((g) => <option key={g}>{g}</option>)}
                  </select>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-5 flex flex-col gap-2">
        {open > 0 && sessions.length > 0 && <p className="text-muted">Noch {plural(open, 'Muskelgruppe', 'Muskelgruppen')} auswählen.</p>}
        {sessions.length > 0 && (
          <Button
            variant="primary"
            disabled={busy || open > 0}
            onClick={async () => {
              setBusy(true)
              await onImport()
              setBusy(false)
            }}
          >
            {plural(sessions.length, 'Einheit', 'Einheiten')} importieren
          </Button>
        )}
        <Button onClick={onCancel}>{sessions.length > 0 ? 'Abbrechen' : 'Schließen'}</Button>
      </div>
    </>
  )
}
