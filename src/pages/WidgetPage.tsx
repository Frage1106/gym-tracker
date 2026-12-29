import { useLiveQuery } from 'dexie-react-hooks'
import { Copy } from 'lucide-react'
import type { ReactNode } from 'react'
import { attempt, showMessage } from '../components/Toast'
import { BackHeader, Button, ButtonLink, Page, SectionTitle } from '../components/ui'
import { planDaysSorted } from '../db/actions'
import { isDemo } from '../db/schema'
import { buildScript, markSent, SCRIPT_NAME, updateLink, webAppUrl, widgetDays } from '../widget/widget'

export function WidgetPage() {
  const planDays = useLiveQuery(planDaysSorted)
  const appUrl = isDemo ? 'webapp://beispiel.de/' : webAppUrl(location)
  if (!planDays) return <Page>{null}</Page>
  const days = widgetDays(planDays)

  const copy = () =>
    attempt(async () => {
      await navigator.clipboard.writeText(buildScript(days, appUrl!))
      markSent(days)
      showMessage('Widget-Code kopiert')
    })

  return (
    <Page>
      <BackHeader title="iPhone-Widget" fallback="/daten" />
      <p>
        Das Widget zeigt deinen Wochenplan auf dem Homescreen, der heutige Tag ist markiert. Ein Tipp darauf öffnet Gym Tracker.
      </p>
      {appUrl === null && (
        <p className="mt-4 rounded-2xl border-2 border-yellow p-4">
          Einrichten kannst du es, sobald Gym Tracker online ist und auf deinem Homescreen liegt. Das Widget braucht die feste Internetadresse, um die App zu öffnen.
        </p>
      )}

      <ol className="mt-6 space-y-3">
        <Step number={1} title="Scriptable installieren">
          <p className="mb-3">Eigene Widgets erlaubt Apple nur Apps aus dem App Store. Die kostenlose App Scriptable zeigt es deshalb für Gym Tracker an.</p>
          <ButtonLink href="https://apps.apple.com/app/scriptable/id1405459188" target="_blank" rel="noreferrer">Im App Store öffnen</ButtonLink>
        </Step>
        <Step number={2} title="Skript anlegen">
          <p className="mb-3">Kopier den Code. Tipp in Scriptable auf das Plus, füg ihn ein und nenn das Skript genau „{SCRIPT_NAME}“.</p>
          <Button variant="primary" className="w-full" disabled={appUrl === null} onClick={copy}><Copy aria-hidden size={20} /> Widget-Code kopieren</Button>
        </Step>
        <Step number={3} title="Widget auf den Homescreen legen">
          <p>
            Halt den Homescreen gedrückt, tipp auf „Bearbeiten“ und „Widget hinzufügen“, such Scriptable und wähl eine Größe. Halt danach das neue Widget gedrückt, tipp auf „Widget bearbeiten“ und wähl bei „Script“ den Eintrag „{SCRIPT_NAME}“.
          </p>
        </Step>
      </ol>

      <SectionTitle>Wochenplan geändert?</SectionTitle>
      <p className="mb-3">Dann schick den neuen Stand ans Widget. Im Bereich „Plan“ erinnert dich Gym Tracker daran.</p>
      {appUrl === null ? (
        <Button className="w-full" disabled>Widget aktualisieren</Button>
      ) : (
        <ButtonLink href={updateLink(days)} onClick={() => markSent(days)}>Widget aktualisieren</ButtonLink>
      )}
    </Page>
  )
}

function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <li className="rounded-2xl bg-mat p-4">
      <h2 className="mb-1.5 text-lg font-bold">{number}. {title}</h2>
      {children}
    </li>
  )
}
