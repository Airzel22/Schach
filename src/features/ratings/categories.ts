/** Zeitkategorien für Online-Partien. */
export type RatingCategory = 'bullet' | 'blitz' | 'rapid'

export const CATEGORIES: { id: RatingCategory; label: string; icon: string }[] = [
  { id: 'bullet', label: 'Bullet', icon: '⚡' },
  { id: 'blitz', label: 'Blitz', icon: '🔥' },
  { id: 'rapid', label: 'Schnellschach', icon: '⏱️' },
]

/**
 * Kategorie aus der Bedenkzeit (Sekunden). Geschätzte Partiedauer = Grundzeit + 40 × Inkrement
 * (wie bei Lichess). Unter 3 Min. Bullet, unter 10 Min. Blitz, sonst Schnellschach.
 */
export function categoryFor(timeControl: { initial: number; increment: number }): RatingCategory {
  const estimate = timeControl.initial + 40 * timeControl.increment
  if (estimate < 180) return 'bullet'
  if (estimate < 600) return 'blitz'
  return 'rapid'
}
