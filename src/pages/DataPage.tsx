import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, Download, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { attempt, showMessage } from '../components/Toast'
import { BackHeader, Button, List, Page, SectionTitle, Sheet } from '../components/ui'
import { createBackup, importBackup, parseBackup, type Backup } from '../db/backup'
import { db } from '../db/schema'
import { toDateKey } from '../logic/date'
import { plural } from '../logic/format'

async function saveFile() {
  const name = `gym-tracker-${toDateKey(new Date())}.json`
  const file = new File([JSON.stringify(await createBackup())], name, { type: 'application/json' })
  // Auf dem Handy ist das Teilen-Menü der zuverlässige Weg zu Dateien oder Cloud.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export function DataPage() {
  const input = useRef<HTMLInputElement>(null)
  const [backup, setBackup] = useState<Backup | null>(null)
  const counts = useLiveQuery(async () => ({ sessions: await db.sessions.count(), sets: await db.setEntries.count() }))

  return (
    <Page>
      <BackHeader title="Einstellungen" fallback="/" />
      <List>
        <li>
          <Link to="/widget" className="press flex min-h-16 items-center gap-3 px-4 py-2">
            <span className="min-w-0 flex-1">
              <span className="block text-lg leading-snug font-bold">iPhone-Widget</span>
              <span className="block text-muted">Wochenplan auf dem Homescreen</span>
            </span>
            <ChevronRight aria-hidden size={22} className="shrink-0 text-muted" />
          </Link>
        </li>
      </List>

      <SectionTitle>Daten</SectionTitle>
      <p>
        Alle Daten liegen nur auf diesem Gerät{counts && `, bisher ${plural(counts.sessions, 'Einheit', 'Einheiten')} mit ${plural(counts.sets, 'Satz', 'Sätzen')}`}.
        Wenn du die App oder die Browserdaten löschst, sind sie weg. Sichere sie deshalb ab und zu als Datei.
      </p>

      <SectionTitle>Sichern</SectionTitle>
      <Button variant="primary" className="w-full" onClick={() => attempt(saveFile)}><Download aria-hidden size={20} /> Backup speichern</Button>

      <SectionTitle>Wiederherstellen</SectionTitle>
      <Button className="w-full" onClick={() => input.current?.click()}><Upload aria-hidden size={20} /> Backup einlesen</Button>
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
