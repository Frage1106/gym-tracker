import type { DateKey } from '../logic/date'
import type { SetType } from './schema'

/** Getippte, noch nicht gespeicherte Werte. Überstehen Reload und App-Wechsel. */
export interface Draft {
  date: DateKey
  planDayId: string
  exerciseId: string
  type: SetType
  number: number
  weight: string
  reps: string
}

const KEY = 'gym-tracker-draft'

export function readDraft(date: DateKey, planDayId: string): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Draft | null
    return d && d.date === date && d.planDayId === planDayId ? d : null
  } catch {
    return null
  }
}

export function saveDraft(draft: Draft) {
  try {
    localStorage.setItem(KEY, JSON.stringify(draft))
  } catch {
    // Der Entwurf ist nur ein Komfort, gespeicherte Sätze liegen in der Datenbank.
  }
}

export function clearDraft() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // siehe oben
  }
}
