/**
 * Premoves: Züge, die man schon während des gegnerischen Zugs vormerkt.
 * Reine Logik ohne React, damit sie mit `node --test` prüfbar ist.
 *
 * Wie auf Lichess/chess.com gilt für die Vormerkung nur die Geometrie der Figur
 * (der Gegner kann ja noch Felder freimachen oder Figuren anbieten). Ob der Zug
 * wirklich legal ist, entscheidet sich erst, wenn man am Zug ist.
 */

export type Color = 'w' | 'b'
/** Feld -> Figur, z. B. { e1: 'wK' } */
export type PieceMap = Record<string, string>

export interface Premove {
  from: string
  to: string
  promotion?: 'q' | 'r' | 'b' | 'n'
}

const FILES = 'abcdefgh'

const sq = (f: number, r: number) => (f >= 0 && f < 8 && r >= 0 && r < 8 ? FILES[f] + (r + 1) : null)
const coords = (s: string) => [FILES.indexOf(s[0]), Number(s[1]) - 1] as const

/** Baut die Figurenkarte aus einer FEN (nur die Stellung). */
export function piecesFromFen(fen: string): PieceMap {
  const map: PieceMap = {}
  const rows = fen.split(' ')[0].split('/')
  rows.forEach((row, i) => {
    let f = 0
    for (const ch of row) {
      if (/\d/.test(ch)) {
        f += Number(ch)
        continue
      }
      const color = ch === ch.toUpperCase() ? 'w' : 'b'
      map[FILES[f] + (8 - i)] = color + ch.toUpperCase()
      f++
    }
  })
  return map
}

/** Ein Premove auf die Karte anwenden (Rochade zieht den Turm mit, Bauer auf letzter Reihe wird umgewandelt). */
export function applyPremove(map: PieceMap, pm: Premove): PieceMap {
  const piece = map[pm.from]
  if (!piece) return map
  const next = { ...map }
  delete next[pm.from]
  const [ff, fr] = coords(pm.from)
  const [tf, tr] = coords(pm.to)
  if (piece[1] === 'K' && Math.abs(tf - ff) === 2) {
    const rookFrom = sq(tf > ff ? 7 : 0, fr)!
    const rookTo = sq(tf > ff ? 5 : 3, fr)!
    if (next[rookFrom]) {
      next[rookTo] = next[rookFrom]
      delete next[rookFrom]
    }
  }
  if (piece[1] === 'P' && (tr === 7 || tr === 0)) next[pm.to] = piece[0] + (pm.promotion ?? 'q').toUpperCase()
  else next[pm.to] = piece
  return next
}

export function applyPremoves(map: PieceMap, list: Premove[]): PieceMap {
  return list.reduce(applyPremove, map)
}

/** Felder, auf die die Figur auf `from` (nach Geometrie) vorgemerkt ziehen darf. */
export function premoveTargets(map: PieceMap, from: string): string[] {
  const piece = map[from]
  if (!piece) return []
  const color = piece[0] as Color
  const type = piece[1]
  const [f, r] = coords(from)
  const out: string[] = []
  const add = (s: string | null) => {
    if (s && map[s]?.[0] !== color) out.push(s)
  }
  const ray = (df: number, dr: number) => {
    // Durch Figuren hindurch: die könnten bis dahin geschlagen sein oder weggezogen werden
    for (let i = 1; i < 8; i++) add(sq(f + df * i, r + dr * i))
  }
  const lines = [[1, 0], [-1, 0], [0, 1], [0, -1]]
  const diags = [[1, 1], [1, -1], [-1, 1], [-1, -1]]

  switch (type) {
    case 'P': {
      const dir = color === 'w' ? 1 : -1
      const start = color === 'w' ? 1 : 6
      add(sq(f, r + dir))
      if (r === start) add(sq(f, r + 2 * dir))
      // Schlagfelder auch ohne Figur (Gegner kann noch dorthin ziehen, oder en passant)
      add(sq(f - 1, r + dir))
      add(sq(f + 1, r + dir))
      break
    }
    case 'N':
      for (const [df, dr] of [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]) add(sq(f + df, r + dr))
      break
    case 'B':
      diags.forEach(([df, dr]) => ray(df, dr))
      break
    case 'R':
      lines.forEach(([df, dr]) => ray(df, dr))
      break
    case 'Q':
      ;[...lines, ...diags].forEach(([df, dr]) => ray(df, dr))
      break
    case 'K': {
      for (const [df, dr] of [...lines, ...diags]) add(sq(f + df, r + dr))
      // Rochade, wenn König und Turm noch auf den Ausgangsfeldern stehen
      const home = color === 'w' ? 0 : 7
      if (f === 4 && r === home) {
        if (map[sq(7, home)!] === color + 'R') add(sq(6, home))
        if (map[sq(0, home)!] === color + 'R') add(sq(2, home))
      }
      break
    }
  }
  return out
}

/** Halbzugnummer aus der FEN, um "der Gegner hat gerade gezogen" zu erkennen. */
export function plyFromFen(fen: string): number {
  const parts = fen.split(' ')
  const full = Number(parts[5] ?? 1)
  return (full - 1) * 2 + (parts[1] === 'b' ? 1 : 0)
}

/** Premove zum Ausführen vorbereiten: Bauer auf letzter Reihe ohne Wahl wird zur Dame. */
export function toMoveInput(map: PieceMap, pm: Premove): Premove {
  const piece = map[pm.from]
  const lastRank = pm.to[1] === '8' || pm.to[1] === '1'
  if (piece?.[1] === 'P' && lastRank) return { ...pm, promotion: pm.promotion ?? 'q' }
  return { from: pm.from, to: pm.to }
}
