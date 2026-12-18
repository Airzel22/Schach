/**
 * Glicko-2 (Mark Glickman, http://www.glicko.net/glicko/glicko2.pdf).
 * Jede Partie wird als eigene Bewertungsperiode behandelt (wie bei Lichess/Chess.com üblich).
 * Reine Funktionen ohne Abhängigkeiten, damit sie mit `node --test` geprüft werden können.
 */

export interface Glicko {
  /** Wertungszahl (Glicko-Skala, ~ Elo) */
  rating: number
  /** Rating Deviation: Unsicherheit. Hoch = wenige/alte Partien. */
  rd: number
  /** Volatilität */
  vol: number
}

export const GLICKO_DEFAULT: Glicko = { rating: 1500, rd: 350, vol: 0.06 }
/** Systemkonstante τ: begrenzt, wie schnell sich die Volatilität ändert (0.3–1.2). */
const TAU = 0.5
const SCALE = 173.7178
const EPS = 0.000001
/** RD-Grenzen: nie sicherer als 45, nie unsicherer als der Startwert. */
const MIN_RD = 45
const MAX_RD = 350
/** Ab dieser RD gilt ein Rating als vorläufig (wird mit „?“ angezeigt). */
export const PROVISIONAL_RD = 110

export type Score = 0 | 0.5 | 1

const g = (phi: number) => 1 / Math.sqrt(1 + (3 * phi * phi) / (Math.PI * Math.PI))
const E = (mu: number, muJ: number, phiJ: number) => 1 / (1 + Math.exp(-g(phiJ) * (mu - muJ)))

/** Neues Rating des Spielers nach einer Partie gegen `opponent`. */
export function glickoUpdate(player: Glicko, opponent: Glicko, score: Score): Glicko {
  const mu = (player.rating - 1500) / SCALE
  const phi = player.rd / SCALE
  const muJ = (opponent.rating - 1500) / SCALE
  const phiJ = opponent.rd / SCALE

  const gJ = g(phiJ)
  const e = E(mu, muJ, phiJ)
  const v = 1 / (gJ * gJ * e * (1 - e))
  const delta = v * gJ * (score - e)

  // Neue Volatilität per Illinois-Verfahren (Schritt 5 im Paper)
  const a = Math.log(player.vol * player.vol)
  const f = (x: number) => {
    const ex = Math.exp(x)
    const d = phi * phi + v + ex
    return (ex * (delta * delta - phi * phi - v - ex)) / (2 * d * d) - (x - a) / (TAU * TAU)
  }
  let A = a
  let B: number
  if (delta * delta > phi * phi + v) {
    B = Math.log(delta * delta - phi * phi - v)
  } else {
    let k = 1
    while (f(a - k * TAU) < 0) k++
    B = a - k * TAU
  }
  let fA = f(A)
  let fB = f(B)
  for (let i = 0; i < 100 && Math.abs(B - A) > EPS; i++) {
    const C = A + ((A - B) * fA) / (fB - fA)
    const fC = f(C)
    if (fC * fB <= 0) {
      A = B
      fA = fB
    } else {
      fA /= 2
    }
    B = C
    fB = fC
  }
  const vol = Math.exp(A / 2)

  const phiStar = Math.sqrt(phi * phi + vol * vol)
  const phiNew = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v)
  const muNew = mu + phiNew * phiNew * gJ * (score - e)

  return {
    rating: muNew * SCALE + 1500,
    rd: Math.min(MAX_RD, Math.max(MIN_RD, phiNew * SCALE)),
    vol,
  }
}

/** Rating-Änderung gerundet, wie sie in der UI angezeigt wird (+8, −12 …). */
export function ratingDelta(before: Glicko, after: Glicko): number {
  return Math.round(after.rating) - Math.round(before.rating)
}

export const isProvisional = (r: Glicko) => r.rd >= PROVISIONAL_RD
