import type { PlanDay } from '../db/schema'
import template from './scriptable.js?raw'

/** So muss das Skript in Scriptable heißen, damit der Link zum Aktualisieren es findet. */
export const SCRIPT_NAME = 'Gym Tracker'

/** Montag bis Sonntag, null = Ruhetag */
export type WidgetDays = (string | null)[]

export function widgetDays(planDays: PlanDay[]): WidgetDays {
  return Array.from({ length: 7 }, (_, i) => planDays.find((p) => p.weekdays.includes(i + 1))?.name ?? null)
}

/**
 * Adresse, die auf dem iPhone die installierte Web-App öffnet statt Safari. Sie startet damit auf „Heute“.
 * Apple dokumentiert webapp:// nicht. null, solange die App nicht über HTTPS läuft: dann ist sie nicht installierbar.
 */
export function webAppUrl({ protocol, host, pathname }: Pick<Location, 'protocol' | 'host' | 'pathname'>): string | null {
  return protocol === 'https:' ? `webapp://${host}${pathname.replace(/index\.html$/, '')}` : null
}

export function buildScript(days: WidgetDays, appUrl: string, at = Date.now()): string {
  return template
    .replace("'__APP_URL__'", () => JSON.stringify(appUrl))
    .replace("'__PLAN__'", () => JSON.stringify({ at, days }))
}

/** Öffnet Scriptable und übergibt den aktuellen Plan an das Skript. */
export function updateLink(days: WidgetDays, at = Date.now()): string {
  return `scriptable:///run/${encodeURIComponent(SCRIPT_NAME)}?plan=${encodeURIComponent(JSON.stringify({ at, days }))}`
}

const KEY = 'gym-tracker-widget'

/** Merkt sich, welchen Plan das Widget zuletzt bekommen hat. */
export function markSent(days: WidgetDays) {
  try {
    localStorage.setItem(KEY, JSON.stringify(days))
  } catch {
    // Dann fehlt nur der Hinweis auf einen veralteten Stand.
  }
}

/** Es gibt ein Widget, aber es zeigt noch einen älteren Plan. */
export function isOutdated(days: WidgetDays): boolean {
  try {
    const sent = localStorage.getItem(KEY)
    return sent !== null && sent !== JSON.stringify(days)
  } catch {
    return false
  }
}
