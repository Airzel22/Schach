import { useSyncExternalStore } from 'react'
import { GLICKO_DEFAULT, glickoUpdate, type Glicko } from '../ratings/glicko2'
import type { ParsedPuzzle } from './logic'
import { isSpecificTheme } from './themes'

/**
 * Puzzle-Fortschritt: Puzzle-Rating (Glicko-2), Verlauf, Tagespuzzles, Mattübungen.
 * Wird lokal im Browser gespeichert (später ggf. pro Nutzer in Firestore).
 */
const KEY = 'zugzwang.puzzles.v1'
const MAX_HISTORY = 3000

export interface Attempt {
  id: string
  /** Puzzle-Rating */
  r: number
  themes: string[]
  ok: boolean
  at: number
  /** eigenes Rating nach dem Versuch (nur gewertet) */
  after?: number
}

export interface BasicMateRecord {
  /** wenigste Züge bis zum Matt */
  best: number
  stars: number
  wins: number
}

export interface PuzzleState {
  rating: Glicko | null
  history: Attempt[]
  streak: number
  bestStreak: number
  /** Tagesnummer → gelöst ja/nein */
  daily: Record<number, boolean>
  /** gelöste Mattaufgaben (Matt in N) */
  mates: string[]
  basic: Record<string, BasicMateRecord>
}

const EMPTY: PuzzleState = { rating: null, history: [], streak: 0, bestStreak: 0, daily: {}, mates: [], basic: {} }

function read(): PuzzleState {
  try {
    return { ...EMPTY, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<PuzzleState>) }
  } catch {
    return EMPTY
  }
}

let state: PuzzleState = typeof localStorage === 'undefined' ? EMPTY : read()
const listeners = new Set<() => void>()

function write(next: PuzzleState) {
  state = next
  localStorage.setItem(KEY, JSON.stringify(next))
  listeners.forEach((l) => l())
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      state = read()
      listeners.forEach((l) => l())
    }
  })
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

export function usePuzzleState(): PuzzleState {
  return useSyncExternalStore(subscribe, () => state)
}

export const getPuzzleState = () => state

/** Startwert für Einsteiger wählen (Glicko mit hoher Unsicherheit, passt sich schnell an). */
export function setStartRating(rating: number) {
  // Mit Selbsteinschätzung etwas sicherer als ganz ohne Wissen (RD 350)
  write({ ...state, rating: { ...GLICKO_DEFAULT, rating, rd: 220 } })
}

export const PUZZLE_RD = 80

/**
 * Ergebnis eintragen. Gewertet wird nur der erste Versuch eines Puzzles.
 * Gibt die Ratingänderung zurück (oder null, wenn ungewertet).
 */
export function recordAttempt(p: ParsedPuzzle, ok: boolean, rated: boolean): number | null {
  const seenBefore = state.history.some((h) => h.id === p.id)
  const before = state.rating ?? GLICKO_DEFAULT
  const doRate = rated && !seenBefore
  const after = doRate ? glickoUpdate(before, { rating: p.rating, rd: PUZZLE_RD, vol: 0.06 }, ok ? 1 : 0) : before
  const attempt: Attempt = { id: p.id, r: p.rating, themes: p.themes, ok, at: Date.now(), after: doRate ? Math.round(after.rating) : undefined }
  const streak = ok ? state.streak + 1 : 0
  write({
    ...state,
    rating: after,
    history: [...state.history, attempt].slice(-MAX_HISTORY),
    streak,
    bestStreak: Math.max(state.bestStreak, streak),
  })
  return doRate ? Math.round(after.rating) - Math.round(before.rating) : null
}

export function markDaily(day: number, ok: boolean) {
  if (day in state.daily) return
  write({ ...state, daily: { ...state.daily, [day]: ok } })
}

export function markMateSolved(id: string) {
  if (state.mates.includes(id)) return
  write({ ...state, mates: [...state.mates, id] })
}

export function recordBasicMate(id: string, moves: number, stars: number) {
  const prev = state.basic[id]
  write({
    ...state,
    basic: {
      ...state.basic,
      [id]: {
        best: prev ? Math.min(prev.best, moves) : moves,
        stars: Math.max(prev?.stars ?? 0, stars),
        wins: (prev?.wins ?? 0) + 1,
      },
    },
  })
}

export interface ThemeStat {
  theme: string
  tries: number
  solved: number
  rate: number
}

/** Erfolgsquote je Thema (nur erste Versuche, nur aussagekräftige Themen). */
export function themeStats(history: Attempt[], minTries = 4): ThemeStat[] {
  const firstTries = new Map<string, Attempt>()
  for (const h of history) if (!firstTries.has(h.id)) firstTries.set(h.id, h)
  const map = new Map<string, { tries: number; solved: number }>()
  for (const h of firstTries.values()) {
    for (const t of h.themes) {
      if (!isSpecificTheme(t)) continue
      const s = map.get(t) ?? { tries: 0, solved: 0 }
      s.tries++
      if (h.ok) s.solved++
      map.set(t, s)
    }
  }
  return [...map.entries()]
    .filter(([, s]) => s.tries >= minTries)
    .map(([theme, s]) => ({ theme, ...s, rate: s.solved / s.tries }))
    .sort((a, b) => a.rate - b.rate)
}
