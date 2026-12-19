/**
 * Datenmodell der Partieanalyse.
 *
 * Eine gespeicherte Partie (SavedGame) liegt in localStorage (storage.ts) und bekommt nach der Analyse
 * ein GameAnalysis-Objekt. Bewertungen sind immer aus Sicht von Weiß (positiv = Weiß steht besser).
 */

export type Side = 'w' | 'b'
export type ResultCode = '1-0' | '0-1' | '1/2-1/2' | '*'

export type Classification =
  | 'book' // Theoriezug
  | 'great' // einziger guter Zug
  | 'best'
  | 'excellent'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder'

/** Fehlertypen, die der Coach erkennt und die Statistik zählt. */
export type Motif =
  | 'hung-piece' // gezogene oder andere Figur ungedeckt stehen lassen
  | 'lost-material' // Zug verliert durch eine Taktik Material
  | 'missed-win' // Materialgewinn verpasst
  | 'missed-capture' // ungedeckte gegnerische Figur nicht geschlagen
  | 'missed-mate' // Matt übersehen
  | 'allowed-mate' // Matt zugelassen
  | 'king-safety' // König ohne Not gezogen / Rochade verloren
  | 'early-queen' // Dame zu früh
  | 'slow-development' // Figur doppelt gezogen statt zu entwickeln
  | 'positional' // sonstige Ungenauigkeit

export type Phase = 'opening' | 'middlegame' | 'endgame'

export interface PositionEval {
  /** Bewertung aus Sicht von Weiß in (Stockfish-)Centipawns, Matt als ±(10000 − 10·N). */
  cp: number
  /** Matt in N aus Sicht von Weiß (positiv = Weiß setzt matt, 0 = Stellung ist matt). */
  mate?: number
  /** Beste Variante als UCI-Züge (leer bei Partieende). */
  pv: string[]
  /** Bewertung des zweitbesten Zuges (Sicht Weiß), für „einziger guter Zug“. */
  secondCp?: number
  depth: number
}

export interface MoveReview {
  /** Halbzug-Index (0 = erster Zug). */
  ply: number
  san: string
  uci: string
  color: Side
  classification: Classification
  /** Gewinnchance der ziehenden Seite vor und nach dem Zug (0–100). */
  winBefore: number
  winAfter: number
  /** Genauigkeit dieses Zuges (0–100). */
  accuracy: number
  /** Bester Zug laut Engine in SAN (fehlt, wenn der gespielte Zug der beste war). */
  bestSan?: string
  /** Beste Fortsetzung ab der Stellung vor dem Zug (SAN, gekürzt). */
  bestLine: string[]
  /** Antwort des Gegners laut Engine (SAN, gekürzt), wichtig zum Verstehen eines Fehlers. */
  refutation: string[]
  motifs: Motif[]
  /** Kurzer Coach-Satz. */
  headline: string
  /** Ausführlichere Erklärung (kann leer sein). */
  explanation: string
  phase: Phase
}

export interface SideSummary {
  accuracy: number
  counts: Record<Classification, number>
  phaseAccuracy: Partial<Record<Phase, number>>
}

export interface GameAnalysis {
  version: number
  depth: number
  /** evals[i] = Stellung vor Halbzug i; evals[moves.length] = Endstellung. */
  evals: PositionEval[]
  moves: MoveReview[]
  sides: Record<Side, SideSummary>
  /** Halbzüge mit den größten Einbrüchen (für „Schlüsselmomente“). */
  keyMoments: number[]
  /** Coach-Fazit in ein paar Sätzen (aus Sicht des Spielers, falls bekannt). */
  coachSummary: string[]
  analysedAt: number
}

export type GameSource = 'bot' | 'online' | 'import'

export interface OpeningInfo {
  name: string
  eco?: string
  /** id im Eröffnungstrainer (features/openings/data.ts), falls vorhanden */
  trainerId?: string
  /** Wie viele Halbzüge zur Eröffnung gehören (Buchzüge) */
  plies: number
}

export interface SavedGame {
  id: string
  createdAt: number
  source: GameSource
  startFen: string
  /** Züge in SAN ab startFen. */
  moves: string[]
  /** Farbe des Nutzers (null = unbekannt, z. B. importierte Partie). */
  playerColor: Side | null
  names: Record<Side, string>
  /** Echte Elo-Zahlen aus der PGN (WhiteElo/BlackElo), falls vorhanden. */
  elos?: Partial<Record<Side, number>>
  result: ResultCode
  reason?: string
  /** Partie wurde aus einer Analyse heraus weitergespielt. */
  continuedFrom?: { id: string; ply: number }
  opening?: OpeningInfo
  analysis?: GameAnalysis
}
