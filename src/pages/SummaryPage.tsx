import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Dumbbell, Layers, Repeat, Share } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Celebration } from '../components/Celebration'
import { useBack, useToday } from '../components/hooks'
import { attempt, showMessage } from '../components/Toast'
import { BackHeader, Button, Page } from '../components/ui'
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

  return (
    <main className="mx-auto flex min-h-dvh max-w-[30rem] flex-col px-4 pt-safe pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
      <button type="button" onClick={back} aria-label="Fertig" className="press grid size-12 place-items-center self-end rounded-full bg-yellow text-ink">
        <Check aria-hidden size={26} strokeWidth={3} />
      </button>
      <Celebration />
      <h1 className="title mt-4 text-center text-[2.25rem]">Stark gemacht!</h1>
      <p className="mt-1.5 text-center text-lg text-muted">
        Dein {formatNumber(count.total)}. Training · {count.week}. {mondayOf(session.date) === mondayOf(today) ? 'diese Woche' : 'in der Woche'}
      </p>

      <section aria-label="Zusammenfassung" className="mt-6 mb-8 rounded-2xl bg-mat p-5">
        <h2 className="title text-2xl break-words">{session.planName}</h2>
        <p className="mt-1 text-muted">
          {formatLong(session.date)}{year}{session.durationSec !== null && ` · ${formatDuration(session.durationSec)}`}
        </p>
        <dl className="mt-5 grid grid-cols-[1.3fr_1fr_1fr] gap-3">
          <Stat label="Volumen" value={`${formatNumber(Math.round(summary.volume))} kg`} color="text-accent" icon={<Dumbbell aria-hidden size={20} />} />
          <Stat label="Sätze" value={formatNumber(summary.sets)} color="text-red-text" icon={<Layers aria-hidden size={20} />} />
          <Stat label="Wdh." value={formatNumber(summary.reps)} color="text-blue" icon={<Repeat aria-hidden size={20} />} />
        </dl>
        <table className="mt-5 w-full border-t border-line/70">
          <thead>
            <tr className="text-muted">
              <th scope="col" className="pt-4 pb-1 text-left font-semibold">Übung</th>
              <th scope="col" className="pt-4 pb-1 pl-3 text-right font-semibold whitespace-nowrap">Bester Satz</th>
            </tr>
          </thead>
          <tbody>
            {summary.exercises.map((e) => (
              <tr key={e.id} className="align-baseline">
                <th scope="row" className="py-1.5 text-left font-semibold break-words">{e.name}</th>
                <td className="figures py-1.5 pl-3 text-right text-lg font-bold whitespace-nowrap">{e.best ? formatSet(e.best) : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {summary.exercises.length === 0 && <p className="pt-1 text-muted">Keine Sätze abgehakt.</p>}
      </section>

      <div className="mt-auto">
        <Button className="w-full" onClick={() => share(summaryText(session, summary))}><Share aria-hidden size={20} /> Teilen</Button>
        {resumable && (
          <p className="mt-1 flex flex-wrap items-center justify-center gap-x-1.5 text-muted">
            Noch nicht fertig?
            <button
              type="button"
              className="press min-h-12 font-bold text-accent"
              onClick={async () => {
                if (await attempt(() => resumeTraining(session.id))) navigate(`/training/${session.date}/${session.planDayId}`, { replace: true })
              }}
            >
              Training fortsetzen
            </button>
          </p>
        )}
      </div>
    </main>
  )
}

function Stat({ label, value, color, icon }: { label: string; value: string; color: string; icon: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="order-2 text-sm text-muted">{label}</dt>
      <dd className="figures text-xl font-bold whitespace-nowrap">
        <span className={`mb-2 grid size-10 place-items-center rounded-full bg-current/15 ${color}`}>{icon}</span>
        {value}
      </dd>
    </div>
  )
}
