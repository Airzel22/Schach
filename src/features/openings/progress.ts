import { useCallback, useEffect, useState } from 'react'

/**
 * Lernfortschritt im Eröffnungstrainer: welche Varianten man fehlerfrei durchgespielt hat.
 * Wird lokal im Browser gespeichert (später ggf. pro Nutzer in Firestore).
 */
const KEY = 'zugzwang.openings.progress.v1'

type Progress = Record<string, string[]>

function read(): Progress {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Progress
  } catch {
    return {}
  }
}

const listeners = new Set<() => void>()

export function useOpeningProgress() {
  const [progress, setProgress] = useState<Progress>(read)

  useEffect(() => {
    const update = () => setProgress(read())
    listeners.add(update)
    return () => {
      listeners.delete(update)
    }
  }, [])

  const markMastered = useCallback((openingId: string, lineIds: string[]) => {
    const current = read()
    const set = new Set(current[openingId] ?? [])
    lineIds.forEach((id) => set.add(id))
    current[openingId] = [...set]
    localStorage.setItem(KEY, JSON.stringify(current))
    listeners.forEach((l) => l())
  }, [])

  const mastered = useCallback((openingId: string) => new Set(progress[openingId] ?? []), [progress])

  return { mastered, markMastered }
}
