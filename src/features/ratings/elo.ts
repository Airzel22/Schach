/** Elo-Grundfunktionen. Das Rating-Modul (eigener Thread) baut darauf auf, ggf. später Glicko-2. */
export const DEFAULT_RATING = 1200

export function expectedScore(rating: number, opponent: number): number {
  return 1 / (1 + 10 ** ((opponent - rating) / 400))
}

/** score: 1 = Sieg, 0.5 = Remis, 0 = Niederlage */
export function updateRating(rating: number, opponent: number, score: 0 | 0.5 | 1, k = 32): number {
  return Math.round(rating + k * (score - expectedScore(rating, opponent)))
}
