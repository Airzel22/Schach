import { useCallback, useEffect, useState } from 'react'

/**
 * Fortschritt im Notationstrainer (lokal im Browser):
 * Bestwerte je Modus und wie oft man welches Feld verwechselt hat (für gezieltes Üben).
 */
const KEY = 'zugzwang.notation.v1'

export type DrillMode = 'find' | 'name' | 'play' | 'read'

export interface NotationProgress {
  best: Partial<Record<DrillMode, number>>
  /** Fehler je Feld (wird bei richtigen Antworten langsam wieder abgebaut). */
  squareErrors: Record<string, number>
  /** Verwechslungen „gesucht → geklickt“, z. B. { 'e6→e3': 2 }. */
  confusions: Record<string, number>
  answered: number
  correct: number
}

const EMPTY: NotationProgress = { best: {}, squareErrors: {}, confusions: {}, answered: 0, correct: 0 }

function read(): NotationProgress {
  try {
    return { ...EMPTY, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<NotationProgress>) }
  } catch {
    return EMPTY
  }
}

const listeners = new Set<() => void>()

function write(next: NotationProgress) {
  localStorage.setItem(KEY, JSON.stringify(next))
  listeners.forEach((l) => l())
}

export function useNotationProgress() {
  const [progress, setProgress] = useState<NotationProgress>(read)

  useEffect(() => {
    const update = () => setProgress(read())
    listeners.add(update)
    return () => {
      listeners.delete(update)
    }
  }, [])

  /** Ergebnis einer Feld-Aufgabe merken. `given` ist die falsche Antwort, falls falsch. */
  const recordSquare = useCallback((square: string, ok: boolean, given?: string) => {
    const p = read()
    const errors = { ...p.squareErrors }
    const confusions = { ...p.confusions }
    if (ok) {
      if (errors[square]) errors[square] = Math.max(0, errors[square] - 0.5)
      if (!errors[square]) delete errors[square]
    } else {
      errors[square] = (errors[square] ?? 0) + 1
      if (given) confusions[`${square}→${given}`] = (confusions[`${square}→${given}`] ?? 0) + 1
    }
    write({ ...p, squareErrors: errors, confusions, answered: p.answered + 1, correct: p.correct + (ok ? 1 : 0) })
  }, [])

  const recordAnswer = useCallback((ok: boolean) => {
    const p = read()
    write({ ...p, answered: p.answered + 1, correct: p.correct + (ok ? 1 : 0) })
  }, [])

  /** Speichert eine Punktzahl. Gibt true zurück, wenn es ein neuer Rekord ist. */
  const recordScore = useCallback((mode: DrillMode, score: number) => {
    const p = read()
    const isBest = score > (p.best[mode] ?? 0)
    if (isBest) write({ ...p, best: { ...p.best, [mode]: score } })
    return isBest
  }, [])

  const reset = useCallback(() => write(EMPTY), [])

  return { progress, recordSquare, recordAnswer, recordScore, reset }
}

/** Die häufigsten Verwechslungen, z. B. [['e6', 'e3', 3]]. */
export function topConfusions(p: NotationProgress, n = 3): [string, string, number][] {
  return Object.entries(p.confusions)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k, v]) => {
      const [want, got] = k.split('→')
      return [want, got, v]
    })
}
