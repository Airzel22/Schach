import { BOT_LEVELS } from './botLevels.ts'
import type { SearchOptions } from './stockfish.ts'

export const MIN_ELO = BOT_LEVELS[0].elo
export const MAX_ELO = BOT_LEVELS[BOT_LEVELS.length - 1].elo

export interface EngineStrength extends Required<SearchOptions> {
  /** Wahrscheinlichkeit, statt des Engine-Zugs eine schwächere Alternative zu spielen (nur sehr niedrige Stufen). */
  slipChance: number
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/**
 * Rechnet eine Ziel-Elo in Stockfish-Parameter um, indem zwischen den festen Bot-Stufen interpoliert wird.
 * Unterhalb von ~900 kommen zusätzlich gelegentliche "menschliche" Ungenauigkeiten dazu,
 * weil selbst Skill 0 für echte Anfänger noch zu genau spielt.
 */
export function strengthForElo(elo: number): EngineStrength {
  const e = Math.min(MAX_ELO, Math.max(MIN_ELO, elo))
  let i = 0
  while (i < BOT_LEVELS.length - 2 && BOT_LEVELS[i + 1].elo < e) i++
  const lo = BOT_LEVELS[i]
  const hi = BOT_LEVELS[i + 1]
  const t = (e - lo.elo) / (hi.elo - lo.elo)
  return {
    skill: Math.round(lerp(lo.skill, hi.skill, t)),
    depth: Math.max(1, Math.round(lerp(lo.depth, hi.depth, t))),
    movetime: Math.round(lerp(lo.movetime, hi.movetime, t)),
    slipChance: e < 900 ? ((900 - e) / 500) * 0.3 : 0,
  }
}
