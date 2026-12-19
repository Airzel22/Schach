import type { GameAnalysis, ResultCode, Side } from './types'

/**
 * Elo-Schätzung für eine einzelne Partie („Game Rating“ wie bei chess.com).
 *
 * Grundlage ist der durchschnittliche Centipawn-Verlust (ACPL) beider Seiten. Die Formel wurde an ~670 Lichess-Partien
 * (Blitz/Rapid, Elo 500–2700, Oktober 2025) mit derselben Stockfish-19-lite-Version kalibriert, die die App benutzt:
 *   Elo ≈ A + B·ln(eigener ACPL + 5) + C·ln(gegnerischer ACPL + 5) + D·(Ergebnis − ½)
 * Die gegnerische Genauigkeit fließt mit ein, weil gute Gegner weniger Fehler zum Ausnutzen anbieten.
 * Die Koeffizienten sind so gestreckt, dass schwache und starke Spieler nicht zur Mitte gezogen werden.
 * Eine einzelne Partie streut stark (typisch ±300), daher wird auf 50 gerundet.
 *
 * Diese Datei hat bewusst nur Typ-Importe, damit `node --test` sie direkt laden kann.
 */
const A = 5502.7
const B = -661.1
const C = -487.1
const D = 76.5

/** Stockfish 19 lite liefert normalisierte Werte (Bauer ≈ 230); umgerechnet auf klassische Centipawns. */
const RAW_PER_PAWN = 2.3
/** Bewertungen werden auf ±10 Bauern begrenzt, damit Matt-Werte den Schnitt nicht sprengen. */
const CAP = 1000
/** Züge in schon entschiedenen Stellungen (> 4 Bauern) zählen nicht, da dort Genauigkeit kaum etwas aussagt. */
const DECIDED = 400
/** Ein einzelner Patzer zählt höchstens 3 Bauern, damit ein Fehler nicht die ganze Partie überdeckt. */
const MAX_LOSS = 300

export const MIN_ELO = 100
export const MAX_ELO = 3000
/** Unter so vielen bewerteten eigenen Zügen gilt die Schätzung als unsicher. */
export const MIN_RELIABLE_MOVES = 10

export interface SideRating {
  elo: number
  /** Durchschnittlicher Centipawn-Verlust in klassischen Centipawns. */
  acpl: number
  /** Anzahl der gezählten Züge. */
  moves: number
  reliable: boolean
}

const classical = (raw: number) => Math.max(-CAP, Math.min(CAP, raw / RAW_PER_PAWN))

/**
 * ACPL je Seite. `evals[i]` ist die Bewertung (Sicht Weiß, Rohwerte) vor Halbzug i, `colors[i]` die Farbe, die Halbzug i zieht.
 */
export function acplBySide(evals: { cp: number }[], colors: Side[]): Record<Side, { acpl: number; moves: number }> {
  const sum = { w: 0, b: 0 }
  const count = { w: 0, b: 0 }
  for (let i = 0; i < colors.length && i + 1 < evals.length; i++) {
    const side = colors[i]
    const before = evals[i].cp
    if (Math.abs(before / RAW_PER_PAWN) > DECIDED) continue
    const loss = (classical(before) - classical(evals[i + 1].cp)) * (side === 'w' ? 1 : -1)
    sum[side] += Math.min(MAX_LOSS, Math.max(0, loss))
    count[side]++
  }
  const out = (s: Side) => ({ acpl: count[s] ? sum[s] / count[s] : 0, moves: count[s] })
  return { w: out('w'), b: out('b') }
}

const roundTo = (x: number, step: number) => Math.round(x / step) * step

export function eloFromAcpl(own: number, opponent: number, score: number): number {
  const raw = A + B * Math.log(own + 5) + C * Math.log(opponent + 5) + D * (score - 0.5)
  return Math.max(MIN_ELO, Math.min(MAX_ELO, roundTo(raw, 50)))
}

function scoreFor(result: ResultCode, side: Side): number {
  if (result === '1-0') return side === 'w' ? 1 : 0
  if (result === '0-1') return side === 'b' ? 1 : 0
  return 0.5
}

/** Geschätzte Spielstärke beider Seiten in dieser Partie. */
export function estimateGameRatings(analysis: Pick<GameAnalysis, 'evals' | 'moves'>, result: ResultCode): Record<Side, SideRating> {
  const acpl = acplBySide(
    analysis.evals,
    analysis.moves.map((m) => m.color),
  )
  const side = (s: Side): SideRating => {
    const o: Side = s === 'w' ? 'b' : 'w'
    return {
      elo: eloFromAcpl(acpl[s].acpl, acpl[o].acpl, scoreFor(result, s)),
      acpl: Math.round(acpl[s].acpl),
      moves: acpl[s].moves,
      reliable: acpl[s].moves >= MIN_RELIABLE_MOVES,
    }
  }
  return { w: side('w'), b: side('b') }
}
