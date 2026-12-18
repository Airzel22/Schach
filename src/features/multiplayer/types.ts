/**
 * Firestore-Datenmodell für Online-Partien (eigener Thread).
 *
 *   games/{gameId}
 *     white, black: uid | null
 *     status: 'waiting' | 'active' | 'finished'
 *     moves: string[]       // SAN
 *     fen: string
 *     timeControl: { initial: number, increment: number }  // Sekunden
 *     clocks: { w: number, b: number }  // ms
 *     result?: '1-0' | '0-1' | '1/2-1/2'
 *     createdAt, updatedAt
 *
 *   queue/{uid}   – Spielersuche (Matchmaking)
 *   users/{uid}   – Profil, Ratings, Freundesliste
 */
export type GameStatus = 'waiting' | 'active' | 'finished'

export interface OnlineGame {
  id: string
  white: string | null
  black: string | null
  status: GameStatus
  moves: string[]
  fen: string
  timeControl: { initial: number; increment: number }
  clocks: { w: number; b: number }
  result?: '1-0' | '0-1' | '1/2-1/2'
}
