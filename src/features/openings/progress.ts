import { useCallback, useEffect, useState } from 'react'
import { OPENINGS } from './data'

/**
 * Lernfortschritt und Wiederholungsplan (Spaced Repetition) im Eröffnungstrainer.
 *
 * Jede Variante, die man einmal durchgespielt hat, bekommt eine "Karte":
 * - fehlerfrei gespielt → das Intervall wächst (1 → 3 → 7 → 17 → 40 … Tage)
 * - mit Fehlern gespielt → Intervall zurück auf 0, die Variante ist sofort wieder fällig
 * So kommen Varianten, die man zu vergessen droht, automatisch wieder dran.
 * Gespeichert wird lokal im Browser (später ggf. pro Nutzer in Firestore).
 */
const KEY = 'zugzwang.openings.srs.v2'
const LEGACY_KEY = 'zugzwang.openings.progress.v1'
const DAY = 24 * 60 * 60 * 1000

export interface ReviewCard {
  /** Mindestens einmal fehlerfrei gespielt */
  learned: boolean
  /** Aktuelles Intervall in Tagen (0 = sofort wieder fällig) */
  interval: number
  /** Zeitpunkt (ms), ab dem die Variante wieder fällig ist */
  due: number
  /** Fehlerfreie Durchgänge in Folge */
  streak: number
  /** Wie oft die Variante nach dem Lernen wieder vergessen wurde */
  lapses: number
  lastReviewed: number
}

/** Schlüssel: `${openingId}/${lineId}` */
type Store = Record<string, ReviewCard>

export const cardKey = (openingId: string, lineId: string) => `${openingId}/${lineId}`

function read(): Store {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as Store
    const migrated = migrateLegacy()
    localStorage.setItem(KEY, JSON.stringify(migrated))
    localStorage.removeItem(LEGACY_KEY)
    return migrated
  } catch {
    return {}
  }
}

/** Übernimmt den alten Fortschritt (nur "gemeistert ja/nein"): fällig ab morgen. */
function migrateLegacy(): Store {
  const store: Store = {}
  try {
    const old = JSON.parse(localStorage.getItem(LEGACY_KEY) ?? '{}') as Record<string, string[]>
    const now = Date.now()
    for (const [openingId, lineIds] of Object.entries(old)) {
      for (const lineId of lineIds) {
        store[cardKey(openingId, lineId)] = { learned: true, interval: 1, due: now + DAY, streak: 1, lapses: 0, lastReviewed: now }
      }
    }
  } catch {
    /* alter Stand unlesbar → leer starten */
  }
  return store
}

/** Nächstes Intervall in Tagen nach einem Durchgang. */
export function nextInterval(card: ReviewCard | undefined, clean: boolean): number {
  if (!clean) return 0
  if (!card || card.interval === 0) return 1
  return Math.ceil(card.interval * 2.3)
}

export function schedule(card: ReviewCard | undefined, clean: boolean, now = Date.now()): ReviewCard {
  const interval = nextInterval(card, clean)
  return {
    learned: (card?.learned ?? false) || clean,
    interval,
    due: now + interval * DAY,
    streak: clean ? (card?.streak ?? 0) + 1 : 0,
    lapses: (card?.lapses ?? 0) + (!clean && card?.learned ? 1 : 0),
    lastReviewed: now,
  }
}

export interface DueItem {
  openingId: string
  lineId: string
  card: ReviewCard
}

/** Alle fälligen Varianten, die am längsten überfälligen zuerst. */
export function dueItems(store: Store, now = Date.now()): DueItem[] {
  const valid = new Set(OPENINGS.flatMap((o) => o.lines.map((l) => cardKey(o.id, l.id))))
  return Object.entries(store)
    .filter(([key, card]) => valid.has(key) && card.due <= now)
    .map(([key, card]) => {
      const [openingId, lineId] = key.split('/')
      return { openingId, lineId, card }
    })
    .sort((a, b) => a.card.due - b.card.due)
}

/** "heute", "morgen", "in 5 Tagen" */
export function formatDue(due: number, now = Date.now()): string {
  const days = Math.ceil((due - now) / DAY)
  if (days <= 0) return 'jetzt fällig'
  if (days === 1) return 'morgen'
  return `in ${days} Tagen`
}

const listeners = new Set<() => void>()

export function useOpeningProgress() {
  const [store, setStore] = useState<Store>(read)

  useEffect(() => {
    const update = () => setStore(read())
    listeners.add(update)
    return () => {
      listeners.delete(update)
    }
  }, [])

  /** Ergebnis eines Durchgangs eintragen (fehlerfrei oder nicht). */
  const recordResult = useCallback((openingId: string, lineIds: string[], clean: boolean) => {
    const current = read()
    for (const lineId of lineIds) {
      const key = cardKey(openingId, lineId)
      current[key] = schedule(current[key], clean)
    }
    localStorage.setItem(KEY, JSON.stringify(current))
    listeners.forEach((l) => l())
  }, [])

  const mastered = useCallback(
    (openingId: string) =>
      new Set(
        Object.entries(store)
          .filter(([key, c]) => c.learned && key.startsWith(`${openingId}/`))
          .map(([key]) => key.split('/')[1]),
      ),
    [store],
  )

  const card = useCallback((openingId: string, lineId: string) => store[cardKey(openingId, lineId)], [store])

  /** Fällige Varianten, optional nur für eine Eröffnung */
  const due = useCallback(
    (openingId?: string) => dueItems(store).filter((d) => !openingId || d.openingId === openingId),
    [store],
  )

  return { mastered, card, due, recordResult }
}
