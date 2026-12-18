import { Chess, type PieceSymbol, type Square } from 'chess.js'

/** Grundmatts: Weiß hat König + Figuren, Schwarz nur den König. Stockfish verteidigt. */
export interface BasicMate {
  id: string
  title: string
  pieces: PieceSymbol[]
  level: 'leicht' | 'mittel' | 'schwer' | 'Profi'
  /** So viele Züge braucht man aus jeder Stellung höchstens (bei bestem Spiel) */
  maxMoves: number
  idea: string
  steps: string[]
}

export const BASIC_MATES: BasicMate[] = [
  {
    id: 'kqq',
    title: 'Zwei Damen',
    pieces: ['q', 'q'],
    level: 'leicht',
    maxMoves: 5,
    idea: 'Treppenmatt: Die Damen drängen den König abwechselnd Reihe für Reihe an den Rand.',
    steps: [
      'Eine Dame sperrt eine Reihe (oder Linie), die andere gibt auf der nächsten Schach.',
      'Dann wechseln: die hintere Dame springt eine Reihe weiter nach vorne.',
      'Halte die Damen weit weg vom König, damit er sie nicht angreifen kann.',
    ],
  },
  {
    id: 'krr',
    title: 'Zwei Türme',
    pieces: ['r', 'r'],
    level: 'leicht',
    maxMoves: 7,
    idea: 'Treppenmatt mit Türmen: Abwechselnd sperren und Schach geben, bis der König am Rand steht.',
    steps: [
      'Ein Turm sperrt eine Reihe, der andere gibt auf der nächsten Schach.',
      'Kommt der König einem Turm zu nah, ziehe ihn ans andere Ende der Reihe.',
      'Am Rand angekommen: Schach auf der Randreihe ist Matt.',
    ],
  },
  {
    id: 'kq',
    title: 'Dame und König',
    pieces: ['q'],
    level: 'mittel',
    maxMoves: 10,
    idea: 'Die Dame verkleinert den Käfig des Königs, dann hilft dein König beim Matt.',
    steps: [
      'Stell die Dame einen Springerzug vom König entfernt: so wird sein Bereich kleiner.',
      'Folge ihm mit der Dame, bis er am Rand steht. Gib nicht unnötig Schach.',
      'Achtung Patt! Lass dem König immer ein Feld, solange dein König noch nicht hilft.',
      'Hol deinen König heran und setze mit der Dame direkt vor dem gegnerischen König matt.',
    ],
  },
  {
    id: 'kr',
    title: 'Turm und König',
    pieces: ['r'],
    level: 'mittel',
    maxMoves: 16,
    idea: 'Kastenmethode: Der Turm baut eine Box, dein König hilft, die Box Stück für Stück zu verkleinern.',
    steps: [
      'Der Turm schneidet den König ab und bildet einen Kasten.',
      'Dein König geht dem Turm zur Hilfe, damit der gegnerische König ihn nicht angreifen kann.',
      'Verkleinere den Kasten, wann immer es sicher geht.',
      'Stehen sich die Könige am Rand gegenüber (Opposition), gibt der Turm auf der Randreihe Matt.',
    ],
  },
  {
    id: 'kbb',
    title: 'Zwei Läufer',
    pieces: ['b', 'b'],
    level: 'schwer',
    maxMoves: 19,
    idea: 'Die Läufer stehen nebeneinander und bilden eine Wand, die den König in eine Ecke drängt.',
    steps: [
      'Stell die Läufer nebeneinander in die Mitte, sie kontrollieren zwei benachbarte Diagonalen.',
      'Dein König rückt mit vor und nimmt Felder weg.',
      'Treibe den König in eine Ecke. Matt geht nur dort.',
      'Vorsicht vor Patt in der Ecke.',
    ],
  },
  {
    id: 'kbn',
    title: 'Läufer und Springer',
    pieces: ['b', 'n'],
    level: 'Profi',
    maxMoves: 33,
    idea: 'Das schwerste Grundmatt: Matt gibt es nur in einer Ecke mit der Farbe deines Läufers.',
    steps: [
      'Treibe den König zuerst an den Rand.',
      'Dann schiebst du ihn mit der W-Bewegung des Springers zur Ecke in Läuferfarbe.',
      'König, Läufer und Springer müssen eng zusammenarbeiten.',
      'Du hast 50 Züge Zeit (50-Züge-Regel)!',
    ],
  },
]

const FILES = 'abcdefgh'
const sq = (f: number, r: number) => `${FILES[f]}${r + 1}` as Square
const dist = (a: Square, b: Square) =>
  Math.max(Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), Math.abs(Number(a[1]) - Number(b[1])))
const isLight = (s: Square) => (s.charCodeAt(0) - 97 + Number(s[1]) - 1) % 2 === 1

/**
 * Zufällige Startstellung: schwarzer König in der Mitte, weißer König etwas entfernt,
 * keine Figur hängt, Schwarz steht nicht im Schach, Weiß am Zug.
 */
export function randomBasicMate(def: BasicMate, rnd: () => number = Math.random): string {
  const pick = (from: number, to: number) => from + Math.floor(rnd() * (to - from + 1))
  for (let attempt = 0; attempt < 2000; attempt++) {
    const chess = new Chess()
    chess.clear()
    const used = new Set<Square>()
    const bk = sq(pick(2, 5), pick(2, 5))
    const wk = sq(pick(0, 7), pick(0, 7))
    if (dist(bk, wk) < 3) continue
    chess.put({ type: 'k', color: 'b' }, bk)
    chess.put({ type: 'k', color: 'w' }, wk)
    used.add(bk).add(wk)
    let ok = true
    let bishopLight: boolean | null = null
    for (const type of def.pieces) {
      let s: Square
      let tries = 0
      do {
        s = sq(pick(0, 7), pick(0, 7))
        tries++
      } while (
        tries < 100 &&
        (used.has(s) ||
          dist(s, bk) < 2 ||
          // Zwei Läufer müssen auf verschiedenfarbigen Feldern stehen
          (type === 'b' && bishopLight !== null && isLight(s) === bishopLight))
      )
      if (tries >= 100) {
        ok = false
        break
      }
      if (type === 'b') bishopLight = isLight(s)
      chess.put({ type, color: 'w' }, s)
      used.add(s)
    }
    if (!ok) continue
    // Schwarz darf nicht im Schach stehen (Weiß ist am Zug)
    const fen = chess.fen().replace(' w ', ' b ')
    try {
      const probe = new Chess(fen)
      if (probe.inCheck() || probe.moves().length === 0) continue
    } catch {
      continue
    }
    return chess.fen()
  }
  // Fallback, sollte praktisch nie vorkommen
  return '8/8/8/3k4/8/8/8/K6' + (def.pieces[0] === 'q' ? 'Q' : 'R') + ' w - - 0 1'
}

/** Sterne nach Zugzahl im Vergleich zum Optimum (Stockfish). */
export function starsFor(moves: number, optimal: number | null, maxMoves: number): number {
  const par = optimal ?? maxMoves
  if (moves <= par) return 3
  if (moves <= par + Math.max(3, Math.round(par * 0.5))) return 2
  return 1
}
