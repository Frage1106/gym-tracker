import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { saveFile } from '../components/saveFile'
import { attempt, showMessage } from '../components/Toast'
import { Button, LinkRow, Page, PageTitle, Sheet, Stage, SwitchRow } from '../components/ui'
import { createBackup, importBackup, parseBackup, type Backup } from '../db/backup'
import { db } from '../db/schema'
import { toDateKey } from '../logic/date'
import { formatNumber, plural } from '../logic/format'
import { getTheme, setTheme } from '../theme'

const saveBackup = async () =>
  saveFile(`gym-tracker-${toDateKey(new Date())}.json`, 'application/json', JSON.stringify(await createBackup()))

export function SettingsPage() {
  const input = useRef<HTMLInputElement>(null)
  const [backup, setBackup] = useState<Backup | null>(null)
  const [theme, setShown] = useState(getTheme)
  const sessions = useLiveQuery(() => db.sessions.count())

  return (
    <Page>
      <PageTitle>Einstellungen</PageTitle>

      <ul>
        <li>
          <SwitchRow
            label="Dunkles Design"
            checked={theme === 'dark'}
            onChange={(dark) => {
              const next = dark ? 'dark' : 'light'
              setTheme(next)
              setShown(next)
            }}
          />
        </li>
        <li><LinkRow to="/import" label="Alte Einheiten importieren" /></li>
        <li><LinkRow to="/widget" label="iPhone-Widget" /></li>
      </ul>

      <Stage className="mt-6 px-4 pt-5 pb-2">
        <h2 className="text-[1.4375rem] leading-tight font-bold">Backup</h2>
        <p className="mt-1.5 mb-4.5 text-[1.0625rem] text-muted">
          {sessions ? `${sessions === 1 ? 'Deine Einheit liegt' : `Deine ${formatNumber(sessions)} Einheiten liegen`} nur auf diesem Gerät.` : 'Alle Daten liegen nur auf diesem Gerät.'} Löschst du die App oder die Browserdaten, sind sie weg. Speichere deshalb ab und zu eine Kopie als Datei.
        </p>
        <Button variant="primary" className="w-full" onClick={() => attempt(saveBackup)}>Backup speichern</Button>
        <Button variant="quiet" className="mt-1 w-full justify-center" onClick={() => input.current?.click()}>Backup einlesen</Button>
      </Stage>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) await attempt(async () => setBackup(parseBackup(await file.text())))
        }}
      />

      <Sheet open={backup !== null} onClose={() => setBackup(null)} title="Backup einlesen?">
        {backup && (
          <>
            <p>
              Das Backup enthält {plural(backup.data.planDays.length, 'Training', 'Trainings')}, {plural(backup.data.sessions.length, 'Einheit', 'Einheiten')} und {plural(backup.data.setEntries.length, 'Satz', 'Sätze')}.
            </p>
            <p className="mt-2 mb-5 text-muted">
              Es ergänzt deine Daten. Einträge, die schon da sind, bekommen den Stand aus dem Backup. Gelöscht wird nichts.
            </p>
            <div className="flex flex-col gap-2">
              <Button
                variant="primary"
                onClick={async () => {
                  if (await attempt(() => importBackup(backup))) {
                    setBackup(null)
                    showMessage('Backup eingelesen')
                  }
                }}
              >
                Backup einlesen
              </Button>
              <Button onClick={() => setBackup(null)}>Abbrechen</Button>
            </div>
          </>
        )}
      </Sheet>
    </Page>
  )
}
