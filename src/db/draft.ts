import type { SetType } from './schema'

/** Getippte Werte eines Satzes, der noch nicht abgehakt ist */
export interface SetTexts {
  weight?: string
  reps?: string
  note?: string
}

/** Was an einer Übung vom Plan abweicht, aber noch nicht als Satz in der Datenbank steht */
export interface ExerciseDraft {
  /** Satzreihen nach Hinzufügen, Entfernen oder Ändern der Satzart. null = Platz ohne Reihe */
  rows?: (SetType | null)[]
  /** Nach Platz der Reihe, ab 1 */
  texts?: Record<number, SetTexts>
}

/** Nach Übung */
export type Draft = Record<string, ExerciseDraft>

const storageKey = (key: string) => `gym-tracker-entwurf:${key}`

/** Entwürfe überstehen Reload und App-Wechsel. Jede Einheit hat ihren eigenen. */
export function readDraft(key: string): Draft {
  try {
    return (JSON.parse(localStorage.getItem(storageKey(key)) ?? 'null') as Draft | null) ?? {}
  } catch {
    return {}
  }
}

export function saveDraft(key: string, draft: Draft) {
  try {
    localStorage.setItem(storageKey(key), JSON.stringify(draft))
  } catch {
    // Der Entwurf ist nur ein Komfort, gespeicherte Sätze liegen in der Datenbank.
  }
}

export function clearDraft(key: string) {
  try {
    localStorage.removeItem(storageKey(key))
  } catch {
    // siehe oben
  }
}
