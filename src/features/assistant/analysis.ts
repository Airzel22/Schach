/**
 * Reine Stellungsanalyse für den Hilfsmodus (ohne React, ohne Engine).
 *  - findPins: gefesselte Figuren (absolut an den König oder relativ an eine wertvollere Figur)
 *  - findHanging: angegriffene Figuren, die ungedeckt sind oder von einer billigeren Figur angegriffen werden
 *  - describeLine: spielt eine Engine-Variante nach und beschreibt, was man dabei verliert
 */
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js'

export const PIECE_VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }

export const PIECE_NAME: Record<PieceSymbol, string> = {
  p: 'Bauer',
  n: 'Springer',
  b: 'Läufer',
  r: 'Turm',
  q: 'Dame',
  k: 'König',
}

/** own: "deinen Läufer", "deine Dame"; sonst "einen Läufer", "eine Dame"; immer "einen Bauern". */
function accusative(type: PieceSymbol, count: number, own: boolean): string {
  if (count > 1) {
    const words = ['', '', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht']
    const plural: Record<PieceSymbol, string> = { p: 'Bauern', n: 'Springer', b: 'Läufer', r: 'Türme', q: 'Damen', k: 'Könige' }
    return `${words[count] ?? count} ${plural[type]}`
  }
  if (type === 'q') return own ? 'deine Dame' : 'eine Dame'
  if (type === 'p') return 'einen Bauern'
  return own ? `deinen ${PIECE_NAME[type]}` : `einen ${PIECE_NAME[type]}`
}

export function listPieces(types: PieceSymbol[], own: boolean): string {
  const counts = new Map<PieceSymbol, number>()
  for (const t of [...types].sort((a, b) => PIECE_VALUE[b] - PIECE_VALUE[a])) counts.set(t, (counts.get(t) ?? 0) + 1)
  const parts = [...counts].map(([t, n]) => accusative(t, n, own))
  return parts.length <= 1 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} und ${parts[parts.length - 1]}`
}

const FILES = 'abcdefgh'
const toSquare = (f: number, r: number) => `${FILES[f]}${r + 1}` as Square
const coords = (sq: string) => [FILES.indexOf(sq[0]), Number(sq[1]) - 1] as const
const inside = (f: number, r: number) => f >= 0 && f < 8 && r >= 0 && r < 8

const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]]

export interface Pin {
  /** Feld der gefesselten Figur. */
  square: Square
  color: Color
  piece: PieceSymbol
  /** Feld der fesselnden Figur. */
  pinner: Square
  /** Feld der Figur dahinter (König bei absoluter Fesselung). */
  behind: Square
  behindPiece: PieceSymbol
  /** true = Figur darf gar nicht ziehen (König dahinter). */
  absolute: boolean
}

export function findPins(game: Chess): Pin[] {
  const pins: Pin[] = []
  for (const row of game.board()) {
    for (const slider of row) {
      if (!slider || !['b', 'r', 'q'].includes(slider.type)) continue
      const dirs = slider.type === 'b' ? DIAG : slider.type === 'r' ? ORTHO : [...ORTHO, ...DIAG]
      const [sf, sr] = coords(slider.square)
      for (const [df, dr] of dirs) {
        let first: { square: Square; type: PieceSymbol; color: Color } | null = null
        let f = sf + df
        let r = sr + dr
        while (inside(f, r)) {
          const sq = toSquare(f, r)
          const p = game.get(sq)
          if (p) {
            if (!first) {
              if (p.color === slider.color || p.type === 'k') break
              first = { square: sq, type: p.type, color: p.color }
            } else {
              if (p.color !== first.color) break
              const absolute = p.type === 'k'
              // Relative Fesselung nur, wenn die Figur dahinter wertvoller ist als Fessler und gefesselte Figur
              const relative =
                !absolute && PIECE_VALUE[p.type] > PIECE_VALUE[first.type] && PIECE_VALUE[p.type] > PIECE_VALUE[slider.type]
              if (absolute || relative) {
                pins.push({
                  square: first.square,
                  color: first.color,
                  piece: first.type,
                  pinner: slider.square,
                  behind: sq,
                  behindPiece: p.type,
                  absolute,
                })
              }
              break
            }
          }
          f += df
          r += dr
        }
      }
    }
  }
  return pins
}

/** Liegt `sq` auf der Linie zwischen a und b (inklusive b)? */
function onLine(a: string, b: string, sq: string): boolean {
  const [af, ar] = coords(a)
  const [bf, br] = coords(b)
  const [sf, sr] = coords(sq)
  const df = Math.sign(bf - af)
  const dr = Math.sign(br - ar)
  let f = af + df
  let r = ar + dr
  while (inside(f, r)) {
    if (f === sf && r === sr) return true
    if (f === bf && r === br) return false
    f += df
    r += dr
  }
  return false
}

export interface Hanging {
  square: Square
  color: Color
  piece: PieceSymbol
  attackers: Square[]
  defenders: Square[]
  /** Billigster Angreifer. */
  cheapest: PieceSymbol
}

export function findHanging(game: Chess): Hanging[] {
  const pins = findPins(game).filter((p) => p.absolute)
  const result: Hanging[] = []
  for (const row of game.board()) {
    for (const piece of row) {
      if (!piece || piece.type === 'k') continue
      const enemy: Color = piece.color === 'w' ? 'b' : 'w'
      // Absolut gefesselte Angreifer können nur entlang der Fesselungslinie schlagen
      const attackers = game.attackers(piece.square, enemy).filter((a) => {
        const pin = pins.find((p) => p.square === a)
        return !pin || onLine(pin.behind, pin.pinner, piece.square) || piece.square === pin.pinner
      })
      if (attackers.length === 0) continue
      let defenders = game.attackers(piece.square, piece.color)
      // Der König kann nur decken, wenn genau ein Angreifer da ist
      if (attackers.length > 1) defenders = defenders.filter((d) => game.get(d)?.type !== 'k')
      const attackerTypes = attackers.map((a) => game.get(a)!.type)
      const cheapest = attackerTypes.reduce((min, t) => (PIECE_VALUE[t] < PIECE_VALUE[min] ? t : min))
      // Nur der König greift an, Figur ist aber gedeckt: nicht schlagbar
      if (cheapest === 'k' && defenders.length > 0) continue
      if (defenders.length === 0 || PIECE_VALUE[cheapest] < PIECE_VALUE[piece.type]) {
        result.push({ square: piece.square, color: piece.color, piece: piece.type, attackers, defenders, cheapest })
      }
    }
  }
  return result
}

function countPieces(game: Chess): Record<Color, Record<PieceSymbol, number>> {
  const count = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
  }
  for (const p of game.board().flat()) if (p) count[p.color][p.type]++
  return count
}

export interface LineOutcome {
  /** Züge der Variante in SAN (so weit sie legal nachgespielt werden konnte). */
  san: string[]
  /** Figuren, die `perspective` in der Variante verliert (netto, nach Typ). */
  lost: PieceSymbol[]
  /** Figuren, die `perspective` dafür bekommt. */
  won: PieceSymbol[]
  /** Materialsaldo für `perspective` (negativ = Verlust). */
  net: number
}

/**
 * Spielt die Variante `pv` (UCI) ab `fen` nach, bis die Abwicklung vorbei ist (erster ruhiger Zug, der keine Antwort auf Schach ist)
 * oder maximal `maxPlies` Halbzüge, und zählt das Material aus Sicht von `perspective`.
 */
export function describeLine(fen: string, pv: string[], perspective: Color, maxPlies = 8): LineOutcome {
  const game = new Chess(fen)
  const before = countPieces(game)
  const san: string[] = []
  let prevCheck = false
  for (const [i, uci] of pv.slice(0, maxPlies).entries()) {
    let move
    try {
      move = game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    } catch {
      break
    }
    san.push(move.san)
    const check = move.san.includes('+')
    const quiet = !move.captured && !check && !move.promotion
    // Ein ruhiger Zug beendet die Abwicklung, außer er war die erzwungene Antwort auf ein Schach (z. B. bei einer Gabel)
    if (i >= 1 && quiet && !prevCheck) break
    prevCheck = check
  }
  const after = countPieces(game)
  const enemy: Color = perspective === 'w' ? 'b' : 'w'
  const lost: PieceSymbol[] = []
  const won: PieceSymbol[] = []
  let net = 0
  for (const t of ['q', 'r', 'b', 'n', 'p'] as PieceSymbol[]) {
    const myDiff = after[perspective][t] - before[perspective][t]
    const enemyDiff = after[enemy][t] - before[enemy][t]
    for (let i = 0; i < -myDiff; i++) lost.push(t)
    for (let i = 0; i < -enemyDiff; i++) won.push(t)
    net += (myDiff - enemyDiff) * PIECE_VALUE[t]
  }
  // Gleiches gegen Gleiches herauskürzen (z. B. Läufer gegen Läufer getauscht)
  for (const t of [...lost]) {
    const i = won.indexOf(t)
    if (i >= 0) {
      won.splice(i, 1)
      lost.splice(lost.indexOf(t), 1)
    }
  }
  return { san, lost, won, net }
}

/** Formatiert SAN-Züge mit Zugnummern ab einer FEN, z. B. "12... Sxe4 13. Lxe4 Dxe4". */
export function formatLine(fen: string, san: string[]): string {
  const parts = fen.split(' ')
  let moveNo = Number(parts[5] ?? 1)
  let turn = parts[1] as Color
  const out: string[] = []
  san.forEach((m, i) => {
    if (turn === 'w') out.push(`${moveNo}. ${m}`)
    else out.push(i === 0 ? `${moveNo}... ${m}` : m)
    if (turn === 'b') moveNo++
    turn = turn === 'w' ? 'b' : 'w'
  })
  return out.join(' ')
}

/** Deutsche Figurenkürzel statt englischer (N→S, B→L, R→T, Q→D, K→K). */
export function germanSan(san: string): string {
  return san.replace(/[NBRQ]/g, (c) => ({ N: 'S', B: 'L', R: 'T', Q: 'D' })[c] ?? c)
}

/** FEN mit vertauschter Zugseite (für "Was droht der Gegner?"). `null`, wenn die Seite am Zug im Schach steht. */
export function nullMoveFen(game: Chess): string | null {
  if (game.inCheck()) return null
  const parts = game.fen().split(' ')
  parts[1] = parts[1] === 'w' ? 'b' : 'w'
  parts[3] = '-'
  const fen = parts.join(' ')
  try {
    const probe = new Chess(fen)
    // Wenn der Gegner dann den König schlagen könnte, wäre die FEN unsinnig
    if (probe.isAttacked(findKing(probe, parts[1] === 'w' ? 'b' : 'w'), parts[1] as Color)) return null
  } catch {
    return null
  }
  return fen
}

function findKing(game: Chess, color: Color): Square {
  return game.board().flat().find((p) => p && p.type === 'k' && p.color === color)!.square
}
