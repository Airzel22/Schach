import { Chess } from 'chess.js'
import type { Opening, OpeningLine } from './types'

/** Knoten im Eröffnungsbaum. Die Wurzel ist die Grundstellung (san = ''). */
export interface BookNode {
  san: string
  from: string
  to: string
  promotion?: string
  comment?: string
  /** Varianten, die durch diesen Knoten laufen */
  lineIds: string[]
  children: BookNode[]
}

/** Führt mehrere Varianten zu einem Zugbaum zusammen (gemeinsame Anfänge werden geteilt). */
export function buildTree(lines: OpeningLine[]): BookNode {
  const root: BookNode = { san: '', from: '', to: '', lineIds: lines.map((l) => l.id), children: [] }
  for (const line of lines) {
    const chess = new Chess()
    let node = root
    line.moves.forEach((san, i) => {
      const mv = chess.move(san)
      let child = node.children.find((c) => c.san === mv.san)
      if (!child) {
        child = { san: mv.san, from: mv.from, to: mv.to, promotion: mv.promotion, lineIds: [], children: [] }
        node.children.push(child)
      }
      child.lineIds.push(line.id)
      const comment = line.comments?.[i]
      if (comment && !child.comment) child.comment = comment
      node = child
    })
  }
  return root
}

/** Läuft vom Wurzelknoten entlang der gespielten Züge. `null`, sobald ein Zug nicht im Buch steht. */
export function walk(root: BookNode, sans: string[]): BookNode | null {
  let node: BookNode | undefined = root
  for (const san of sans) {
    node = node.children.find((c) => c.san === san)
    if (!node) return null
  }
  return node
}

/**
 * Sucht den Buchzug, der zu einem Zugversuch passt. Die Umwandlungsfigur wird ignoriert,
 * damit z. B. die Springer-Umwandlung der Lasker-Falle mit dem Standard-Brett funktioniert.
 */
export function matchChild(node: BookNode, from: string, to: string): BookNode | undefined {
  return node.children.find((c) => c.from === from && c.to === to)
}

/**
 * Wählt den Bot-Zug: bevorzugt Varianten, die noch nicht gemeistert wurden, sonst zufällig.
 * Wird `forceLine` übergeben, folgt der Bot nur dieser Variante.
 */
export function pickBotMove(node: BookNode, mastered: Set<string>, forceLine?: string): BookNode | undefined {
  let pool = forceLine ? node.children.filter((c) => c.lineIds.includes(forceLine)) : node.children
  if (!forceLine) {
    const fresh = pool.filter((c) => c.lineIds.some((id) => !mastered.has(id)))
    if (fresh.length) pool = fresh
  }
  return pool[Math.floor(Math.random() * pool.length)]
}

export function lineById(opening: Opening, id: string | undefined) {
  return opening.lines.find((l) => l.id === id)
}

/** FEN nach den ersten `ply` Halbzügen einer Zugfolge. */
export function fenAfter(moves: string[], ply: number): string {
  const chess = new Chess()
  for (const san of moves.slice(0, ply)) chess.move(san)
  return chess.fen()
}

/** Formatiert eine SAN-Folge als "1.d4 d5 2.c4". */
export function formatMoves(moves: string[], upTo = moves.length): string {
  return moves
    .slice(0, upTo)
    .map((san, i) => (i % 2 === 0 ? `${i / 2 + 1}.${san}` : san))
    .join(' ')
}
