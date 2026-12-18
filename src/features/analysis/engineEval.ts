import { Chess } from 'chess.js'
import { getEngine } from '../../engine/stockfish'
import type { PositionEval } from './types'
import { MATE_CP, mateToCp } from './winChance'

export interface EvalOptions {
  depth: number
  movetime: number
}

export const DEFAULT_EVAL: EvalOptions = { depth: 14, movetime: 700 }

/** Bewertung für Stellungen, in denen die Partie vorbei ist (Engine wird dafür nicht gefragt). */
export function terminalEval(game: Chess): PositionEval | null {
  if (game.isCheckmate()) {
    const whiteMated = game.turn() === 'w'
    return { cp: whiteMated ? -MATE_CP : MATE_CP, mate: 0, pv: [], depth: 0 }
  }
  if (game.isDraw() || game.isStalemate()) return { cp: 0, pv: [], depth: 0 }
  return null
}

const cache = new Map<string, Promise<PositionEval>>()

/** Analysiert eine Stellung mit Stockfish (MultiPV 2), Ergebnis aus Sicht von Weiß. Ergebnisse werden zwischengespeichert. */
export function evaluatePosition(fen: string, opts: EvalOptions = DEFAULT_EVAL): Promise<PositionEval> {
  const game = new Chess(fen)
  const terminal = terminalEval(game)
  if (terminal) return Promise.resolve(terminal)
  const key = `${fen.split(' ').slice(0, 4).join(' ')}|${opts.depth}`
  let p = cache.get(key)
  if (!p) {
    const sign = game.turn() === 'w' ? 1 : -1
    p = getEngine()
      .analyse(fen, { multipv: 2, depth: opts.depth, movetime: opts.movetime })
      .then((lines) => {
        const [first, second] = lines
        if (!first) return { cp: 0, pv: [], depth: 0 }
        const toCp = (l: typeof first) => sign * (l.mate !== undefined ? mateToCp(l.mate) : (l.cp ?? 0))
        return {
          cp: toCp(first),
          mate: first.mate !== undefined ? sign * first.mate : undefined,
          pv: first.pv,
          secondCp: second ? toCp(second) : undefined,
          depth: first.depth,
        }
      })
    p.catch(() => cache.delete(key))
    cache.set(key, p)
    if (cache.size > 600) cache.delete(cache.keys().next().value!)
  }
  return p
}
