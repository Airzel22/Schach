import type { GameMode, GameResultCode, Side, TimeControl } from './types'

/**
 * Hook für andere Module: wird aufgerufen, sobald eine Online-Partie endet.
 * (Ratings trägt die Spielseite selbst über recordGameResult ein.)
 *
 * Feuert im Browser jedes Spielers genau einmal pro Partie (dedupliziert über die gameId),
 * sobald der Client sieht, dass die Partie von 'active' nach 'finished' wechselt.
 * Abgebrochene Partien (weniger als zwei Züge) feuern nicht.
 *
 *   import { onOnlineGameFinished } from '../multiplayer/events'
 *   onOnlineGameFinished((g) => { if (g.rated) ... })
 */
export interface FinishedOnlineGame {
  gameId: string
  mode: GameMode
  rated: boolean
  timeControl: TimeControl
  white: string
  black: string
  result: GameResultCode
  winner: Side | null
  reason: string
  moves: string[]
  /** Farbe des Spielers in diesem Browser. */
  myColor: Side
  myUid: string
}

type Listener = (game: FinishedOnlineGame) => void | Promise<void>

const listeners = new Set<Listener>()
const emitted = new Set<string>()

export function onOnlineGameFinished(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Intern: von der Spielseite aufgerufen. */
export function emitOnlineGameFinished(game: FinishedOnlineGame): void {
  if (emitted.has(game.gameId)) return
  emitted.add(game.gameId)
  for (const l of listeners) {
    Promise.resolve()
      .then(() => l(game))
      .catch((e) => console.error('onOnlineGameFinished-Listener fehlgeschlagen', e))
  }
}
