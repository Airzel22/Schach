import type { Glicko, Score } from './glicko2'
import type { RatingCategory } from './categories'

/**
 * Firestore-Datenmodell (Ratings-Teil):
 *
 *   users/{uid}
 *     displayName, photoURL, createdAt
 *     ratings: { bullet|blitz|rapid: CategoryRating }
 *     lastRatedGame?: gameId              // für die Sicherheitsregeln
 *
 *   users/{uid}/ratingHistory/{gameId}   // eine Zeile pro gewerteter Partie, nur anlegen
 *     RatingHistoryEntry
 */
export interface CategoryRating extends Glicko {
  games: number
  wins: number
  losses: number
  draws: number
}

export type Ratings = Record<RatingCategory, CategoryRating>

export interface UserProfile {
  uid: string
  displayName: string
  photoURL: string | null
  ratings: Ratings
  lastRatedGame?: string
}

export interface RatingHistoryEntry {
  gameId: string
  category: RatingCategory
  color: 'w' | 'b'
  score: Score
  before: Glicko
  after: Glicko
  opponent: string
  opponentName: string
  opponentRating: number
  /** Millisekunden seit 1970 (Date.now()), einfacher zu sortieren und zu zeichnen */
  playedAt: number
}
