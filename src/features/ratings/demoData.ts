import { glickoUpdate, GLICKO_DEFAULT, type Glicko, type Score } from './glicko2'
import { CATEGORIES, type RatingCategory } from './categories'
import type { CategoryRating, RatingHistoryEntry, Ratings, UserProfile } from './types'

/**
 * Beispieldaten für die Vorschau, solange Firebase nicht eingerichtet ist.
 * Deterministisch (fester Seed), damit die Vorschau immer gleich aussieht.
 */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

const NAMES = ['Magnus K.', 'Lena S.', 'Tom R.', 'Aylin D.', 'Jonas W.', 'Mia F.', 'Paul H.', 'Sara B.', 'Ben T.', 'Nora L.']

function simulate(category: RatingCategory, games: number, skill: number, seed: number) {
  const rand = rng(seed)
  let r: Glicko = { ...GLICKO_DEFAULT }
  const history: RatingHistoryEntry[] = []
  const stats = { wins: 0, losses: 0, draws: 0 }
  const now = Date.UTC(2026, 11, 18)
  for (let i = 0; i < games; i++) {
    const oppRating = Math.round(r.rating + (rand() - 0.5) * 300)
    const p = 1 / (1 + 10 ** ((oppRating - skill) / 400))
    const roll = rand()
    const score: Score = roll < p * 0.9 ? 1 : roll < p * 0.9 + 0.1 ? 0.5 : 0
    const after = glickoUpdate(r, { rating: oppRating, rd: 80, vol: 0.06 }, score)
    stats[score === 1 ? 'wins' : score === 0 ? 'losses' : 'draws']++
    history.push({
      gameId: `demo-${category}-${i}`,
      category,
      color: i % 2 ? 'b' : 'w',
      score,
      before: r,
      after,
      opponent: `demo-${i % NAMES.length}`,
      opponentName: NAMES[i % NAMES.length],
      opponentRating: oppRating,
      playedAt: now - (games - i) * 86_400_000 * 0.7,
    })
    r = after
  }
  const rating: CategoryRating = { ...r, games, ...stats }
  return { rating, history }
}

const sims = {
  bullet: simulate('bullet', 18, 1380, 7),
  blitz: simulate('blitz', 64, 1620, 42),
  rapid: simulate('rapid', 0, 1500, 3),
}

export const demoProfile: UserProfile = {
  uid: 'demo',
  displayName: 'Du (Vorschau)',
  photoURL: null,
  ratings: {
    bullet: sims.bullet.rating,
    blitz: sims.blitz.rating,
    rapid: { ...GLICKO_DEFAULT, games: 0, wins: 0, losses: 0, draws: 0 },
  } satisfies Ratings,
}

export const demoHistory: RatingHistoryEntry[] = CATEGORIES.flatMap((c) => sims[c.id].history)

export function demoLeaderboard(category: RatingCategory): UserProfile[] {
  const rand = rng(category.length * 31)
  return NAMES.map((name, i) => {
    const games = 10 + Math.round(rand() * 200)
    const rating = 2100 - i * 70 - Math.round(rand() * 60)
    const c: CategoryRating = {
      rating,
      rd: games > 30 ? 55 + rand() * 20 : 130,
      vol: 0.06,
      games,
      wins: Math.round(games * 0.5),
      losses: Math.round(games * 0.4),
      draws: games - Math.round(games * 0.5) - Math.round(games * 0.4),
    }
    return { uid: `demo-${i}`, displayName: name, photoURL: null, ratings: { ...demoProfile.ratings, [category]: c } }
  })
}
