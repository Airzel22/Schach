import type { Timestamp } from 'firebase/firestore'

/**
 * Firestore-Datenmodell für Online-Partien. Regeln: firestore.rules, Indizes: firestore.indexes.json.
 *
 *   games/{gameId}         Partie (siehe OnlineGame)
 *   queue/{uid}            Partiesuche (siehe QueueEntry)
 *   friendships/{a_b}      Freundschaft/Anfrage zwischen zwei Nutzern, a < b (siehe Friendship)
 *   users/{uid}            Öffentliches Profil (features/auth/profile.ts), Ratings vom Ratings-Modul
 */
export type GameStatus = 'waiting' | 'active' | 'finished' | 'aborted'
export type GameMode = 'link' | 'friend' | 'matchmaking'
export type Side = 'w' | 'b'
export type GameResultCode = '1-0' | '0-1' | '1/2-1/2'

export interface TimeControl {
  /** Startzeit in Sekunden. 0 = ohne Uhr. */
  initial: number
  /** Inkrement pro Zug in Sekunden. */
  increment: number
}

export interface OnlineGame {
  id: string
  mode: GameMode
  status: GameStatus
  createdBy: string
  /** Bei Freundes-Herausforderung: wer eingeladen ist (nur der darf beitreten). */
  invited: string | null
  white: string | null
  black: string | null
  players: string[]
  names: { w: string | null; b: string | null }
  /** Gewertete Partie (zählt fürs Rating). */
  rated: boolean
  /** Züge in SAN, ab Grundstellung. */
  moves: string[]
  fen: string
  timeControl: TimeControl
  /** Restzeit in ms, Stand `lastMoveAt`. */
  clocks: { w: number; b: number }
  /** Serverzeit des letzten Zuges (bzw. des Partiebeginns). */
  lastMoveAt: Timestamp | null
  drawOffer: Side | null
  rematchOffer: Side | null
  rematchGameId: string | null
  result: GameResultCode | null
  winner: Side | null
  reason: string | null
  createdAt: Timestamp | null
  updatedAt: Timestamp | null
  endedAt: Timestamp | null
}

export interface QueueEntry {
  uid: string
  name: string
  tcKey: string
  timeControl: TimeControl
  rated: boolean
  rating: number
  gameId: string | null
  createdAt: Timestamp | null
  heartbeat: Timestamp | null
}

export interface Friendship {
  id: string
  users: [string, string]
  from: string
  to: string
  status: 'pending' | 'accepted'
  names: Record<string, string>
  createdAt: Timestamp | null
}
