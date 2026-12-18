import { useSyncExternalStore } from 'react'
import { detectOpening } from './openingNames'
import { START_FEN } from '../../game/useChessGame'
import type { GameAnalysis, SavedGame } from './types'

/**
 * Gespeicherte Partien in localStorage (wie der Eröffnungsfortschritt; später evtl. Firestore).
 * Neueste zuerst. Bei Platzmangel werden zuerst alte Analysen, dann alte Partien entfernt.
 */
const KEY = 'zugzwang.games.v1'
const MAX_GAMES = 150

let cache: SavedGame[] | null = null
const listeners = new Set<() => void>()

function read(): SavedGame[] {
  if (cache) return cache
  try {
    cache = JSON.parse(localStorage.getItem(KEY) ?? '[]') as SavedGame[]
  } catch {
    cache = []
  }
  return cache
}

function compact(a: GameAnalysis): GameAnalysis {
  return { ...a, evals: a.evals.map((e) => ({ ...e, pv: e.pv.slice(0, 8) })) }
}

function write(games: SavedGame[]) {
  let list = games.slice(0, MAX_GAMES)
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      localStorage.setItem(KEY, JSON.stringify(list))
      break
    } catch {
      // Speicher voll: älteste Analyse entfernen, sonst älteste Partie
      const idx = list.findLastIndex((g) => g.analysis)
      if (idx > 5) list = list.map((g, i) => (i === idx ? { ...g, analysis: undefined } : g))
      else list = list.slice(0, -5)
    }
  }
  cache = list
  listeners.forEach((l) => l())
}

export function listGames(): SavedGame[] {
  return read()
}

export function getGame(id: string): SavedGame | undefined {
  return read().find((g) => g.id === id)
}

/** Legt eine Partie an oder aktualisiert sie (gleiche id). Eine vorhandene Analyse bleibt nur, wenn sich die Züge nicht geändert haben. */
export function saveGame(game: Omit<SavedGame, 'opening'> & { opening?: SavedGame['opening'] }): SavedGame {
  const list = read()
  const prev = list.find((g) => g.id === game.id)
  const sameMoves = prev && prev.moves.join(' ') === game.moves.join(' ') && prev.startFen === game.startFen
  const full: SavedGame = {
    ...game,
    opening: game.opening ?? (game.startFen === START_FEN ? detectOpening(game.moves) : undefined),
    analysis: game.analysis ?? (sameMoves ? prev?.analysis : undefined),
    createdAt: prev?.createdAt ?? game.createdAt,
  }
  write([full, ...list.filter((g) => g.id !== game.id)].sort((a, b) => b.createdAt - a.createdAt))
  return full
}

export function saveAnalysis(id: string, analysis: GameAnalysis) {
  write(read().map((g) => (g.id === id ? { ...g, analysis: compact(analysis) } : g)))
}

export function deleteGame(id: string) {
  write(read().filter((g) => g.id !== id))
}

export function newGameId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

function subscribe(l: () => void) {
  listeners.add(l)
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null
      l()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(l)
    window.removeEventListener('storage', onStorage)
  }
}

/** Reaktive Liste aller gespeicherten Partien. */
export function useSavedGames(): SavedGame[] {
  return useSyncExternalStore(subscribe, read, read)
}
