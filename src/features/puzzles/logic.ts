import { Chess } from 'chess.js'

/** Ein Puzzle im kompakten Format aus public/puzzles/*.json (Lichess-Datenbank). */
export interface Puzzle {
  /** Lichess-Puzzle-ID */
  i: string
  /** Stellung VOR dem Zug des Gegners, der das Puzzle auslöst */
  f: string
  /** UCI-Züge: erst der Gegnerzug, dann abwechselnd Lösung und Antwort */
  m: string
  /** Puzzle-Rating */
  r: number
  /** Themen, durch Leerzeichen getrennt */
  t: string
  /** Nur Tagespuzzles: Datum (ms) */
  d?: string
}

export interface ParsedPuzzle {
  id: string
  fen: string
  /** Gegnerzug, mit dem das Puzzle beginnt */
  setup: string
  /** Lösung: Index 0 = erster eigener Zug, dann abwechselnd Antwort/eigener Zug */
  solution: string[]
  /** Farbe, die der Nutzer spielt */
  color: 'w' | 'b'
  rating: number
  themes: string[]
}

export function parsePuzzle(p: Puzzle): ParsedPuzzle {
  const [setup, ...solution] = p.m.split(' ')
  const turn = p.f.split(' ')[1]
  return {
    id: p.i,
    fen: p.f,
    setup,
    solution,
    // Nach dem Gegnerzug ist die andere Seite am Zug
    color: turn === 'w' ? 'b' : 'w',
    rating: p.r,
    themes: p.t ? p.t.split(' ') : [],
  }
}

export const toUci = (m: { from: string; to: string; promotion?: string }) => `${m.from}${m.to}${m.promotion ?? ''}`

export type MoveVerdict = 'correct' | 'wrong'

/**
 * Prüft einen Lösungsversuch. Wie bei Lichess gilt auch ein anderer Zug als richtig,
 * wenn er sofort mattsetzt (bei Matt-Puzzles gibt es oft mehrere Mattzüge).
 */
export function checkMove(fen: string, played: string, expected: string): MoveVerdict {
  if (played === expected) return 'correct'
  // Umwandlung ohne Angabe: als Dame werten
  if (played.length === 4 && expected.length === 5 && expected.startsWith(played) && expected[4] === 'q') return 'correct'
  const chess = new Chess(fen)
  try {
    chess.move({ from: played.slice(0, 2), to: played.slice(2, 4), promotion: played[4] })
  } catch {
    return 'wrong'
  }
  return chess.isCheckmate() ? 'correct' : 'wrong'
}

/** Tagesnummer (lokales Datum), Grundlage für das Tagespuzzle. */
export function dayNumber(date = new Date()): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000)
}

/** Wählt das Tagespuzzle deterministisch: alle sehen am selben Tag dasselbe. */
export function pickDaily<T>(list: T[], date = new Date()): T | undefined {
  if (list.length === 0) return undefined
  return list[dayNumber(date) % list.length]
}

/**
 * Wählt ein passendes Puzzle zum Rating: zuerst ungesehene im engen Fenster,
 * dann wird das Fenster schrittweise erweitert. Zufällig innerhalb des Fensters.
 */
export function pickPuzzle(
  pool: Puzzle[],
  rating: number,
  opts: { seen?: Set<string>; theme?: string; exclude?: string; random?: () => number } = {},
): Puzzle | undefined {
  const rnd = opts.random ?? Math.random
  const byTheme = opts.theme ? pool.filter((p) => ` ${p.t} `.includes(` ${opts.theme} `)) : pool
  const candidates = byTheme.filter((p) => p.i !== opts.exclude)
  const unseen = candidates.filter((p) => !opts.seen?.has(p.i))
  for (const list of [unseen, candidates]) {
    for (const window of [75, 150, 250, 400, 700, 3000]) {
      const near = list.filter((p) => Math.abs(p.r - rating) <= window)
      if (near.length) return near[Math.floor(rnd() * near.length)]
    }
  }
  return undefined
}
