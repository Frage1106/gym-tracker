import { useLiveQuery } from 'dexie-react-hooks'
import { Share } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { useBack, useToday } from '../components/hooks'
import { attempt, showMessage } from '../components/Toast'
import { BackHeader, Button, Page, Stage } from '../components/ui'
import { resumeTraining } from '../db/actions'
import { db, type Session } from '../db/schema'
import { formatLong, mondayOf } from '../logic/date'
import { formatDuration, formatNumber } from '../logic/format'
import { formatSet, summarize, summaryText, trainingCount, type Summary } from '../logic/summary'

/** So lange nach dem Ende lässt sich das Training noch fortsetzen. */
const RESUME_MS = 6 * 3_600_000

async function load(id: string) {
  const session = await db.sessions.get(id)
  if (!session) return null
  return {
    session,
    count: trainingCount(session, await db.sessions.toArray()),
    summary: summarize(await db.setEntries.where('sessionId').equals(id).toArray()),
    resumable: session.start !== null && session.end !== null && Date.now() - session.end < RESUME_MS,
  }
}

/** Zusammenfassung nach dem Beenden, für frühere Einheiten auch später aufrufbar. */
export function SummaryPage() {
  const { id = '' } = useParams()
  const data = useLiveQuery(() => load(id), [id])
  if (data === undefined) return <Page>{null}</Page>
  if (!data) return <Page><BackHeader title="Einheit nicht gefunden" fallback="/" /></Page>
  return <Content {...data} />
}

async function share(text: string) {
  try {
    if (navigator.share) await navigator.share({ text })
    else {
      await navigator.clipboard.writeText(text)
      showMessage('Zusammenfassung kopiert.')
    }
  } catch (e) {
    if (!(e instanceof DOMException && e.name === 'AbortError')) showMessage('Teilen hat nicht geklappt.')
  }
}

function Content({ session, count, summary, resumable }: { session: Session; count: { total: number; week: number }; summary: Summary; resumable: boolean }) {
  const today = useToday()
  const navigate = useNavigate()
  const back = useBack('/')
  const year = session.date.slice(0, 4) === today.slice(0, 4) ? '' : ` ${session.date.slice(0, 4)}`

  const facts: [label: string, value: string | false][] = [
    ['Dauer', session.durationSec !== null && formatDuration(session.durationSec)],
    ['Bewegtes Gewicht', `${formatNumber(Math.round(summary.volume))} kg`],
    ['Sätze', formatNumber(summary.sets)],
    ['Wiederholungen', formatNumber(summary.reps)],
  ]

  return (
    <main className="mx-auto flex min-h-dvh max-w-[30rem] flex-col px-6 pt-safe pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
      <h1 className="title mt-9 text-[clamp(1.875rem,9.4vw,2.375rem)]">Stark gemacht!</h1>
      <p className="mt-2 mb-6 text-lg text-muted">
        Dein {formatNumber(count.total)}. Training, das {count.week}. {mondayOf(session.date) === mondayOf(today) ? 'diese Woche' : 'in der Woche'}
      </p>

      <Stage aria-label="Zusammenfassung" className="px-4 py-5">
        <h2 className="title text-[1.75rem] break-words">{session.planName}</h2>
        <p className="mt-1 text-muted">{formatLong(session.date)}{year}</p>
        <dl className="mt-4.5 space-y-2 text-lg">
          {facts.map(([label, value]) => value && (
            <div key={label} className="flex items-baseline justify-between gap-4">
              <dt>{label}</dt>
              <dd className="figures text-[1.375rem] leading-tight font-bold whitespace-nowrap">{value}</dd>
            </div>
          ))}
        </dl>
      </Stage>

      <h2 className="mt-7 mb-3 text-lg font-bold">Beste Sätze</h2>
      <ul className="mb-8 space-y-2.5 text-lg leading-snug">
        {summary.exercises.map((e) => (
          <li key={e.id} className="flex items-baseline justify-between gap-4">
            <span className="min-w-0 break-words hyphens-auto">{e.name}</span>
            <span className={`figures shrink-0 whitespace-nowrap ${e.best ? 'font-semibold' : 'text-muted'}`}>{e.best ? formatSet(e.best) : 'nur aufgewärmt'}</span>
          </li>
        ))}
        {summary.exercises.length === 0 && <li className="text-muted">Keine Sätze abgehakt.</li>}
      </ul>

      <div className="mt-auto">
        {resumable && (
          <Button
            variant="quiet"
            className="mb-1"
            onClick={async () => {
              if (await attempt(() => resumeTraining(session.id))) navigate(`/training/${session.date}/${session.planDayId}`, { replace: true })
            }}
          >
            Training fortsetzen
          </Button>
        )}
        <div className="-mx-4 grid grid-cols-2 gap-2">
          <Button variant="quiet" className="justify-center" onClick={() => share(summaryText(session, summary))}><Share aria-hidden size={21} /> Teilen</Button>
          <Button variant="primary" onClick={back}>Fertig</Button>
        </div>
      </div>
    </main>
  )
}
