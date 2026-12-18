import type { Classification, PositionEval, Side } from './types'

/**
 * Umrechnung Bewertung → Gewinnchance und Zug-Genauigkeit (angelehnt an die offenen Formeln von Lichess).
 * Stockfish 19 (lite) liefert normalisierte Werte, bei denen eine Leichtfigur ≈ +700 ist.
 * Die Steigung ist daher flacher als bei Lichess gewählt: Bauer ≈ 60 %, Figur ≈ 85 %, Dame ≈ 93 %.
 */
const K = 0.0025

export function winChance(cpWhite: number, side: Side): number {
  const cp = Math.max(-2500, Math.min(2500, side === 'w' ? cpWhite : -cpWhite))
  return 50 + 50 * (2 / (1 + Math.exp(-K * cp)) - 1)
}

export function moveAccuracy(winBefore: number, winAfter: number): number {
  const drop = Math.max(0, winBefore - winAfter)
  const acc = 103.1668 * Math.exp(-0.04354 * drop) - 3.1669
  return Math.max(0, Math.min(100, acc))
}

/** Partie-Genauigkeit: Mittel aus arithmetischem und harmonischem Mittel (straft einzelne Patzer stärker). */
export function gameAccuracy(values: number[]): number {
  if (values.length === 0) return 0
  const arith = values.reduce((a, b) => a + b, 0) / values.length
  const harm = values.length / values.reduce((a, b) => a + 1 / Math.max(b, 1), 0)
  return Math.round(((arith + harm) / 2) * 10) / 10
}

/** Einstufung nach Verlust an Gewinnchance (in Prozentpunkten). */
export function classify(drop: number, isBest: boolean): Classification {
  if (isBest || drop < 1) return 'best'
  if (drop < 3) return 'excellent'
  if (drop < 6) return 'good'
  if (drop < 11) return 'inaccuracy'
  if (drop < 20) return 'mistake'
  return 'blunder'
}

export const MATE_CP = 10000

export function mateToCp(mate: number): number {
  if (mate === 0) return 0
  return Math.sign(mate) * (MATE_CP - 10 * Math.abs(mate))
}

/** Text wie „+1.4“, „−0.3“ oder „#3“ / „#−2“ (Sicht Weiß). Werte werden auf klassische Bauerneinheiten (÷ 2,3) skaliert. */
export function formatEval(e: Pick<PositionEval, 'cp' | 'mate'> | undefined): string {
  if (!e) return '…'
  if (e.mate !== undefined) return e.mate === 0 ? '#' : e.mate > 0 ? `#${e.mate}` : `#−${-e.mate}`
  const pawns = e.cp / 230
  const s = Math.abs(pawns).toFixed(1)
  return pawns > 0.04 ? `+${s}` : pawns < -0.04 ? `−${s}` : '0.0'
}

export const CLASS_INFO: Record<Classification, { label: string; icon: string; color: string }> = {
  book: { label: 'Theorie', icon: '📖', color: '#a88b6a' },
  great: { label: 'Stark!', icon: '!', color: '#5b8bd6' },
  best: { label: 'Bester Zug', icon: '★', color: '#7fb04a' },
  excellent: { label: 'Exzellent', icon: '👍', color: '#7fb04a' },
  good: { label: 'Gut', icon: '✓', color: '#93b58a' },
  inaccuracy: { label: 'Ungenau', icon: '?!', color: '#e8c33d' },
  mistake: { label: 'Fehler', icon: '?', color: '#e8893d' },
  blunder: { label: 'Patzer', icon: '??', color: '#e0503f' },
}
