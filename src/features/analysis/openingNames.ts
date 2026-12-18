import { OPENINGS } from '../openings/data'
import type { OpeningInfo } from './types'

/**
 * Kleines Eröffnungsverzeichnis (deutsche Namen) zum Benennen gespielter Partien.
 * Erkennung über das längste passende Zug-Präfix. Eröffnungen aus dem Trainer werden zusätzlich verlinkt.
 */
interface Entry {
  name: string
  eco?: string
  moves: string
  trainerId?: string
}

const BOOK: Entry[] = [
  { name: 'Königsbauernspiel', eco: 'B00', moves: 'e4' },
  { name: 'Damenbauernspiel', eco: 'A40', moves: 'd4' },
  { name: 'Englisch', eco: 'A10', moves: 'c4' },
  { name: 'Réti-Eröffnung', eco: 'A04', moves: 'Nf3' },
  { name: 'Offene Spiele', eco: 'C20', moves: 'e4 e5' },
  { name: 'Königsspringerspiel', eco: 'C40', moves: 'e4 e5 Nf3' },
  { name: 'Russisch (Petroff)', eco: 'C42', moves: 'e4 e5 Nf3 Nf6' },
  { name: 'Philidor-Verteidigung', eco: 'C41', moves: 'e4 e5 Nf3 d6' },
  { name: 'Italienisch', eco: 'C50', moves: 'e4 e5 Nf3 Nc6 Bc4', trainerId: 'italienisch' },
  { name: 'Italienisch: Giuoco Piano', eco: 'C53', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5', trainerId: 'italienisch' },
  { name: 'Italienisch: Evans-Gambit', eco: 'C51', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4', trainerId: 'italienisch' },
  { name: 'Zweispringerspiel', eco: 'C55', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6', trainerId: 'italienisch' },
  { name: 'Spanisch', eco: 'C60', moves: 'e4 e5 Nf3 Nc6 Bb5', trainerId: 'spanisch' },
  { name: 'Spanisch: Berliner Verteidigung', eco: 'C65', moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6', trainerId: 'spanisch' },
  { name: 'Spanisch: Abtauschvariante', eco: 'C68', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6', trainerId: 'spanisch' },
  { name: 'Schottisch', eco: 'C45', moves: 'e4 e5 Nf3 Nc6 d4' },
  { name: 'Vierspringerspiel', eco: 'C47', moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6' },
  { name: 'Wiener Partie', eco: 'C25', moves: 'e4 e5 Nc3' },
  { name: 'Königsgambit', eco: 'C30', moves: 'e4 e5 f4' },
  { name: 'Läuferspiel', eco: 'C23', moves: 'e4 e5 Bc4' },
  { name: 'Mittelgambit', eco: 'C21', moves: 'e4 e5 d4' },
  { name: 'Sizilianisch', eco: 'B20', moves: 'e4 c5', trainerId: 'sizilianisch' },
  { name: 'Sizilianisch: Offen', eco: 'B32', moves: 'e4 c5 Nf3 Nc6 d4', trainerId: 'sizilianisch' },
  { name: 'Sizilianisch: Offen', eco: 'B50', moves: 'e4 c5 Nf3 d6 d4', trainerId: 'sizilianisch' },
  { name: 'Sizilianisch: Najdorf', eco: 'B90', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', trainerId: 'sizilianisch' },
  { name: 'Sizilianisch: Drachen', eco: 'B70', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6', trainerId: 'sizilianisch' },
  { name: 'Sizilianisch: Alapin', eco: 'B22', moves: 'e4 c5 c3', trainerId: 'sizilianisch' },
  { name: 'Sizilianisch: Geschlossen', eco: 'B23', moves: 'e4 c5 Nc3', trainerId: 'sizilianisch' },
  { name: 'Sizilianisch: Taimanow/Paulsen', eco: 'B40', moves: 'e4 c5 Nf3 e6', trainerId: 'sizilianisch' },
  { name: 'Französisch', eco: 'C00', moves: 'e4 e6' },
  { name: 'Französisch: Vorstoß', eco: 'C02', moves: 'e4 e6 d4 d5 e5' },
  { name: 'Französisch: Abtausch', eco: 'C01', moves: 'e4 e6 d4 d5 exd5' },
  { name: 'Französisch: Winawer', eco: 'C15', moves: 'e4 e6 d4 d5 Nc3 Bb4' },
  { name: 'Caro-Kann', eco: 'B10', moves: 'e4 c6', trainerId: 'caro-kann' },
  { name: 'Caro-Kann: Klassisch', eco: 'B18', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5', trainerId: 'caro-kann' },
  { name: 'Caro-Kann: Vorstoß', eco: 'B12', moves: 'e4 c6 d4 d5 e5', trainerId: 'caro-kann' },
  { name: 'Skandinavisch', eco: 'B01', moves: 'e4 d5' },
  { name: 'Pirc-Verteidigung', eco: 'B07', moves: 'e4 d6' },
  { name: 'Moderne Verteidigung', eco: 'B06', moves: 'e4 g6' },
  { name: 'Aljechin-Verteidigung', eco: 'B02', moves: 'e4 Nf6' },
  { name: 'Nimzowitsch-Verteidigung', eco: 'B00', moves: 'e4 Nc6' },
  { name: 'Geschlossene Spiele', eco: 'D00', moves: 'd4 d5' },
  { name: 'Damengambit', eco: 'D06', moves: 'd4 d5 c4', trainerId: 'damengambit' },
  { name: 'Abgelehntes Damengambit', eco: 'D30', moves: 'd4 d5 c4 e6', trainerId: 'damengambit' },
  { name: 'Angenommenes Damengambit', eco: 'D20', moves: 'd4 d5 c4 dxc4', trainerId: 'damengambit' },
  { name: 'Slawisch', eco: 'D10', moves: 'd4 d5 c4 c6', trainerId: 'damengambit' },
  { name: 'Albins Gegengambit', eco: 'D08', moves: 'd4 d5 c4 e5', trainerId: 'albin' },
  { name: 'Londoner System', eco: 'D02', moves: 'd4 d5 Bf4', trainerId: 'londoner' },
  { name: 'Londoner System', eco: 'A46', moves: 'd4 Nf6 Bf4', trainerId: 'londoner' },
  { name: 'Londoner System', eco: 'D02', moves: 'd4 d5 Nf3 Nf6 Bf4', trainerId: 'londoner' },
  { name: 'Indische Verteidigung', eco: 'A45', moves: 'd4 Nf6' },
  { name: 'Königsindisch', eco: 'E60', moves: 'd4 Nf6 c4 g6' },
  { name: 'Grünfeld-Indisch', eco: 'D80', moves: 'd4 Nf6 c4 g6 Nc3 d5' },
  { name: 'Nimzo-Indisch', eco: 'E20', moves: 'd4 Nf6 c4 e6 Nc3 Bb4' },
  { name: 'Damenindisch', eco: 'E12', moves: 'd4 Nf6 c4 e6 Nf3 b6' },
  { name: 'Benoni', eco: 'A56', moves: 'd4 Nf6 c4 c5' },
  { name: 'Holländisch', eco: 'A80', moves: 'd4 f5' },
  { name: 'Englund-Gambit', eco: 'A40', moves: 'd4 e5', trainerId: 'englund' },
  { name: 'Bird-Eröffnung', eco: 'A02', moves: 'f4' },
]

const ENTRIES = BOOK.map((e) => ({ ...e, list: e.moves.split(' ') }))

/** Sammelt alle Trainer-Varianten, damit deren Züge als „Theorie“ zählen. */
const TRAINER_LINES = OPENINGS.flatMap((o) => o.lines.map((l) => ({ id: o.id, name: o.name, moves: l.moves })))

const prefixLen = (a: string[], b: string[]) => {
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  return i
}

/** Benennt eine Partie (nur ab Grundstellung). */
export function detectOpening(moves: string[]): OpeningInfo | undefined {
  let best: (typeof ENTRIES)[number] | undefined
  for (const e of ENTRIES) {
    if (e.list.length <= moves.length && prefixLen(e.list, moves) === e.list.length) {
      if (!best || e.list.length > best.list.length) best = e
    }
  }
  if (!best) return undefined
  // Theoriezüge: längste Übereinstimmung mit Verzeichnis oder Trainer-Varianten
  let plies = best.list.length
  for (const l of TRAINER_LINES) plies = Math.max(plies, prefixLen(l.moves, moves))
  return { name: best.name, eco: best.eco, trainerId: best.trainerId, plies: Math.min(plies, 24) }
}

/** Oberbegriff für die Statistik (z. B. „Sizilianisch: Najdorf“ → „Sizilianisch“). */
export function openingFamily(name: string): string {
  return name.split(':')[0].trim()
}
