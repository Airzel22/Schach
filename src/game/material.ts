import type { Chess, PieceSymbol, Color } from 'chess.js'

const VALUES: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const START: Record<PieceSymbol, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 }
const ORDER: PieceSymbol[] = ['q', 'r', 'b', 'n', 'p']

export interface MaterialInfo {
  /** Von dieser Farbe geschlagene gegnerische Figuren. */
  captured: Record<Color, PieceSymbol[]>
  /** Materialvorteil von Weiß (positiv) bzw. Schwarz (negativ). */
  balance: number
}

export function materialInfo(game: Chess): MaterialInfo {
  const count: Record<Color, Record<PieceSymbol, number>> = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
  }
  for (const p of game.board().flat()) if (p) count[p.color][p.type]++
  const captured: Record<Color, PieceSymbol[]> = { w: [], b: [] }
  let balance = 0
  for (const t of ORDER) {
    // Umwandlungen können mehr Figuren als zu Beginn erzeugen, daher max(0, …)
    for (let i = 0; i < Math.max(0, START[t] - count.b[t]); i++) captured.w.push(t)
    for (let i = 0; i < Math.max(0, START[t] - count.w[t]); i++) captured.b.push(t)
    balance += (count.w[t] - count.b[t]) * VALUES[t]
  }
  return { captured, balance }
}

export const PIECE_GLYPH: Record<PieceSymbol, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
