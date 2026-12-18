/**
 * Adaptiver Bot: schätzt die Spielstärke des Nutzers aus seinen Bot-Partien (Elo-Formel)
 * und lässt den Bot auf genau diesem Niveau spielen. Gespeichert lokal im Browser.
 */
import { MAX_ELO, MIN_ELO } from '../../engine/strength.ts'

export interface AdaptiveGame {
  date: number
  botElo: number
  /** 1 = gewonnen, 0.5 = Remis, 0 = verloren (aus Sicht des Nutzers). */
  score: number
  ratingAfter: number
}

export interface AdaptiveState {
  rating: number
  games: number
  history: AdaptiveGame[]
}

const KEY = 'schach.adaptiveBot.v1'
export const START_RATING = 800

export function loadAdaptive(): AdaptiveState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const s = JSON.parse(raw) as AdaptiveState
      if (typeof s.rating === 'number' && Array.isArray(s.history)) return s
    }
  } catch {
    /* kaputte Daten ignorieren */
  }
  return { rating: START_RATING, games: 0, history: [] }
}

function save(s: AdaptiveState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    /* Speicher voll / privat: dann eben nur für diese Sitzung */
  }
}

/** Anfangs große Schritte, damit sich das Niveau schnell einpendelt, danach feiner. */
export function kFactor(games: number): number {
  if (games < 5) return 120
  if (games < 15) return 64
  if (games < 40) return 40
  return 28
}

export function expectedScore(rating: number, opponent: number): number {
  return 1 / (1 + 10 ** ((opponent - rating) / 400))
}

/** Neue Wertung nach einer Partie (pure Funktion, testbar). */
export function nextRating(state: AdaptiveState, botElo: number, score: number): number {
  const r = state.rating + kFactor(state.games) * (score - expectedScore(state.rating, botElo))
  return Math.round(Math.min(MAX_ELO, Math.max(MIN_ELO, r)))
}

export function recordAdaptiveGame(botElo: number, score: number): AdaptiveState {
  const s = loadAdaptive()
  const rating = nextRating(s, botElo, score)
  const next: AdaptiveState = {
    rating,
    games: s.games + 1,
    history: [...s.history, { date: Date.now(), botElo, score, ratingAfter: rating }].slice(-50),
  }
  save(next)
  return next
}

export function resetAdaptive(): AdaptiveState {
  const s = { rating: START_RATING, games: 0, history: [] }
  save(s)
  return s
}

/**
 * Stärke des Bots während der Partie: Grundwert = geschätzte Wertung.
 * Liegt der Nutzer klar zurück, nimmt der Bot leicht Tempo raus; liegt er klar vorne, zieht er an.
 * So bleiben Partien spannend, ohne dass der Bot absichtlich verschenkt.
 * @param playerAdvantage Materialvorteil des Nutzers in Bauerneinheiten
 */
export function liveBotElo(rating: number, playerAdvantage: number): number {
  const swing = Math.max(-1, Math.min(1, playerAdvantage / 6)) * 120
  return Math.round(Math.min(MAX_ELO, Math.max(MIN_ELO, rating + swing)))
}
