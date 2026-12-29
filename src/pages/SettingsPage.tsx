import { useLiveQuery } from 'dexie-react-hooks'
import { Download, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { saveFile } from '../components/saveFile'
import { attempt, showMessage } from '../components/Toast'
import { Button, LinkRow, List, Page, PageTitle, SectionTitle, Sheet, SwitchRow } from '../components/ui'
import { createBackup, importBackup, parseBackup, type Backup } from '../db/backup'
import { db } from '../db/schema'
import { toDateKey } from '../logic/date'
import { plural } from '../logic/format'
import { getTheme, setTheme } from '../theme'

const saveBackup = async () =>
  saveFile(`gym-tracker-${toDateKey(new Date())}.json`, 'application/json', JSON.stringify(await createBackup()))

export function SettingsPage() {
  const input = useRef<HTMLInputElement>(null)
  const [backup, setBackup] = useState<Backup | null>(null)
  const [theme, setShown] = useState(getTheme)
  const counts = useLiveQuery(async () => ({ sessions: await db.sessions.count(), sets: await db.setEntries.count() }))

  return (
    <Page>
      <PageTitle>Einstellungen</PageTitle>

      <List>
        <li>
          <SwitchRow
            label="Dunkles Design"
            hint={theme === 'dark' ? 'Ausschalten für helles Design' : 'Helles Design ist aktiv'}
            checked={theme === 'dark'}
            onChange={(dark) => {
              const next = dark ? 'dark' : 'light'
              setTheme(next)
              setShown(next)
            }}
          />
        </li>
        <li><LinkRow to="/import" label="Alte Einheiten importieren" hint="Aus einer Tabelle, zum Beispiel aus Excel" /></li>
        <li><LinkRow to="/widget" label="iPhone-Widget" hint="Wochenplan auf dem Homescreen" /></li>
      </List>

      <SectionTitle>Backup</SectionTitle>
      <p>
        Alle Daten liegen nur auf diesem Gerät{counts && `, bisher ${plural(counts.sessions, 'Einheit', 'Einheiten')} mit ${plural(counts.sets, 'Satz', 'Sätzen')}`}.
        Wenn du die App oder die Browserdaten löschst, sind sie weg. Sichere sie deshalb ab und zu als Datei.
      </p>

      <div className="mt-4 flex flex-col gap-2">
        <Button variant="primary" onClick={() => attempt(saveBackup)}><Download aria-hidden size={20} /> Backup speichern</Button>
        <Button onClick={() => input.current?.click()}><Upload aria-hidden size={20} /> Backup einlesen</Button>
      </div>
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
