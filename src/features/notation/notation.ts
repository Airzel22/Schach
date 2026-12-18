import { Chess, type Move } from 'chess.js'

/** Reine Logik des Notationstrainers: Felder, deutsche Kürzel, Aufgaben-Generatoren. */

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const
export const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'] as const
export const ALL_SQUARES: string[] = FILES.flatMap((f) => RANKS.map((r) => f + r))

export const PIECES = [
  { de: 'K', en: 'K', name: 'König', white: '♔', black: '♚', note: 'Das K steht für König.' },
  { de: 'D', en: 'Q', name: 'Dame', white: '♕', black: '♛', note: 'D wie Dame (englisch Q = Queen).' },
  { de: 'T', en: 'R', name: 'Turm', white: '♖', black: '♜', note: 'T wie Turm (englisch R = Rook).' },
  { de: 'L', en: 'B', name: 'Läufer', white: '♗', black: '♝', note: 'L wie Läufer (englisch B = Bishop).' },
  { de: 'S', en: 'N', name: 'Springer', white: '♘', black: '♞', note: 'S wie Springer (englisch N = Knight).' },
  { de: '–', en: '–', name: 'Bauer', white: '♙', black: '♟', note: 'Bauern bekommen keinen Buchstaben: „e4“ heißt „Bauer nach e4“.' },
] as const

export const SYMBOLS = [
  { sym: 'x', name: 'schlägt', example: 'Sxe5', text: 'Der Springer schlägt die Figur auf e5.' },
  { sym: '+', name: 'Schach', example: 'Lb5+', text: 'Der Läufer zieht nach b5 und bietet Schach.' },
  { sym: '#', name: 'Schachmatt', example: 'Dxf7#', text: 'Die Dame schlägt auf f7, der König ist matt.' },
  { sym: 'O-O', name: 'kurze Rochade', example: 'O-O', text: 'Rochade zum Königsflügel (Seite mit dem g-Feld).' },
  { sym: 'O-O-O', name: 'lange Rochade', example: 'O-O-O', text: 'Rochade zum Damenflügel (Seite mit dem c-Feld).' },
  { sym: '=', name: 'Umwandlung', example: 'e8=D', text: 'Der Bauer erreicht e8 und wird zur Dame.' },
  { sym: 'exd6 e.p.', name: 'en passant', example: 'exd6', text: 'Bauer schlägt einen gerade zwei Felder gezogenen Bauern im Vorbeigehen.' },
  { sym: 'Sbd2', name: 'Eindeutigkeit', example: 'Sbd2', text: 'Können zwei gleiche Figuren aufs selbe Feld, sagt die Linie (b) oder Reihe, welche zieht.' },
] as const

export const ANNOTATIONS = [
  { sym: '!', text: 'guter Zug' },
  { sym: '!!', text: 'brillanter Zug' },
  { sym: '?', text: 'Fehler' },
  { sym: '??', text: 'grober Patzer' },
  { sym: '!?', text: 'interessanter Zug' },
  { sym: '?!', text: 'zweifelhafter Zug' },
] as const

const DE: Record<string, string> = { N: 'S', B: 'L', R: 'T', Q: 'D', K: 'K' }
const EN: Record<string, string> = { S: 'N', L: 'B', T: 'R', D: 'Q', K: 'K' }

/** Englische SAN (chess.js) → deutsche Kürzel, auch bei Umwandlung (e8=Q → e8=D). */
export function toGerman(san: string): string {
  return san.replace(/[NBRQK]/g, (c) => DE[c] ?? c)
}

/** Deutsche Notation → englische SAN für chess.js. */
export function toEnglish(san: string): string {
  return san.replace(/[SLTDK]/g, (c) => EN[c] ?? c)
}

export const isLight = (sq: string) => (FILES.indexOf(sq[0] as never) + Number(sq[1])) % 2 === 0

export function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * Zufälliges Feld, gewichtet nach bisherigen Fehlern: Felder, die man oft verwechselt, kommen öfter.
 * `avoid` verhindert dasselbe Feld zweimal hintereinander.
 */
export function pickSquare(errors: Record<string, number>, avoid?: string): string {
  const pool = ALL_SQUARES.filter((s) => s !== avoid)
  const weights = pool.map((s) => 1 + Math.min(errors[s] ?? 0, 6) * 1.5)
  let r = Math.random() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i]
    if (r <= 0) return pool[i]
  }
  return pool[pool.length - 1]
}

/** Halbwegs natürliche Zufallsstellung: Zufallszüge mit Vorliebe für Entwicklung und Schlagen. */
export function randomPosition(minPly = 6, maxPly = 36): Chess {
  for (let attempt = 0; attempt < 20; attempt++) {
    const c = new Chess()
    const plies = minPly + Math.floor(Math.random() * (maxPly - minPly))
    for (let i = 0; i < plies && !c.isGameOver(); i++) {
      const moves = c.moves({ verbose: true })
      const captures = moves.filter((m) => m.captured)
      const nice = moves.filter((m) => m.piece !== 'k' || m.isKingsideCastle() || m.isQueensideCastle())
      const pool = captures.length && Math.random() < 0.35 ? captures : nice.length ? nice : moves
      c.move(pick(pool))
    }
    if (!c.isGameOver()) return c
  }
  return new Chess()
}

/** Wählt einen interessanten Zug aus der Stellung: gemischt aus Figurenzügen, Schlagzügen, Schach, Rochade. */
export function pickMove(c: Chess): Move {
  // Unterverwandlung ausnehmen: das Brett wandelt automatisch in eine Dame um
  const moves = c.moves({ verbose: true }).filter((m) => !m.promotion || m.promotion === 'q')
  const buckets = [
    moves.filter((m) => m.isKingsideCastle() || m.isQueensideCastle() || !!m.promotion),
    moves.filter((m) => m.san.includes('+') || m.san.includes('#')),
    moves.filter((m) => m.captured),
    moves.filter((m) => m.piece !== 'p'),
    moves.filter((m) => m.piece === 'p'),
  ]
  const weights = [3, 2, 3, 4, 2]
  const live = buckets.map((b, i) => (b.length ? weights[i] : 0))
  let r = Math.random() * live.reduce((a, b) => a + b, 0)
  for (let i = 0; i < buckets.length; i++) {
    r -= live[i]
    if (r <= 0 && buckets[i].length) return pick(buckets[i])
  }
  return pick(moves)
}

export interface MoveQuestion {
  fen: string
  move: Move
  /** Richtige Antwort in deutscher Notation. */
  answer: string
  /** Vier Antwortmöglichkeiten (deutsch), gemischt. */
  options: string[]
}

function shiftSquare(sq: string, df: number, dr: number): string | null {
  const f = FILES.indexOf(sq[0] as never) + df
  const r = Number(sq[1]) + dr
  return f >= 0 && f < 8 && r >= 1 && r <= 8 ? FILES[f] + r : null
}

/** Typische Verwechslungen als falsche Antworten: falsches Feld, falsche Figur, fehlendes x/+. */
function distractors(move: Move): string[] {
  const de = toGerman(move.san)
  const out = new Set<string>()
  const castle = move.isKingsideCastle() || move.isQueensideCastle()
  if (castle) {
    out.add(move.isKingsideCastle() ? 'O-O-O' : 'O-O')
    out.add(move.color === 'w' ? (move.isKingsideCastle() ? 'Kg1' : 'Kc1') : move.isKingsideCastle() ? 'Kg8' : 'Kc8')
    out.add(move.isKingsideCastle() ? 'Tf1' : 'Td1')
    out.add(move.isKingsideCastle() ? 'O-O+' : 'O-O-O+')
  }
  const swapSquare = (sq: string | null) => sq && out.add(de.replace(move.to, sq))
  // Feld gespiegelt (häufigster Anfängerfehler: Brett aus Sicht von Schwarz gelesen)
  swapSquare(FILES[7 - FILES.indexOf(move.to[0] as never)] + move.to[1])
  swapSquare(move.to[0] + (9 - Number(move.to[1])))
  swapSquare(shiftSquare(move.to, 1, 0))
  swapSquare(shiftSquare(move.to, -1, 0))
  swapSquare(shiftSquare(move.to, 0, 1))
  // Falsche Figur
  const letters = ['K', 'D', 'T', 'L', 'S']
  if (move.piece !== 'p' && !castle) {
    const wrong = pick(letters.filter((l) => l !== de[0] && l !== 'K'))
    out.add(wrong + de.slice(1))
  } else if (move.piece === 'p' && !move.captured) {
    out.add(pick(['S', 'L']) + de)
  }
  // Schlag- und Schachzeichen
  if (move.captured) out.add(de.replace('x', ''))
  else if (!castle && move.piece !== 'p') out.add(de[0] + 'x' + de.slice(1))
  if (de.endsWith('+')) out.add(de.slice(0, -1))
  out.delete(de)
  return shuffle([...out].filter((s) => s.length >= 2))
}

export function makeMoveQuestion(): MoveQuestion {
  const c = randomPosition()
  const fen = c.fen()
  const move = pickMove(c)
  const answer = toGerman(move.san)
  const options = shuffle([answer, ...distractors(move).slice(0, 3)])
  return { fen, move, answer, options }
}

/** Erklärt einen Zug in Worten, z. B. „Springer von b8 nach c6“. */
export function describeMove(move: Move): string {
  const names: Record<string, string> = { p: 'Bauer', n: 'Springer', b: 'Läufer', r: 'Turm', q: 'Dame', k: 'König' }
  if (move.isKingsideCastle()) return 'Kurze Rochade: König nach g, Turm nach f.'
  if (move.isQueensideCastle()) return 'Lange Rochade: König nach c, Turm nach d.'
  let s = `${names[move.piece]} von ${move.from} nach ${move.to}`
  if (move.captured) s += ` und schlägt ${move.captured === 'p' ? 'einen Bauern' : names[move.captured] === 'Dame' ? 'die Dame' : `einen ${names[move.captured]}`}`
  if (move.isEnPassant()) s += ' (en passant)'
  if (move.promotion) s += `, Umwandlung in ${names[move.promotion] === 'Dame' ? 'eine Dame' : names[move.promotion]}`
  if (move.san.endsWith('#')) s += ' – Schachmatt!'
  else if (move.san.endsWith('+')) s += ' mit Schach'
  return s + '.'
}
