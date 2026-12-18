import { Chess, type Move } from 'chess.js'
import { PHASE_NAME, reviewMove, toGermanSan } from './coach'
import { DEFAULT_EVAL, evaluatePosition, type EvalOptions } from './engineEval'
import type { Classification, GameAnalysis, Motif, MoveReview, Phase, PositionEval, SavedGame, Side, SideSummary } from './types'
import { gameAccuracy } from './winChance'

export const ANALYSIS_VERSION = 1

/** Spielt die SAN-Züge nach und liefert Stellungen (FEN vor jedem Zug + Endstellung) und Move-Objekte. */
export function replay(startFen: string, sans: string[]): { fens: string[]; moves: Move[] } {
  const game = new Chess(startFen)
  const fens = [game.fen()]
  const moves: Move[] = []
  for (const san of sans) {
    try {
      moves.push(game.move(san))
    } catch {
      break
    }
    fens.push(game.fen())
  }
  return { fens, moves }
}

const EMPTY_COUNTS = (): Record<Classification, number> => ({
  book: 0,
  great: 0,
  best: 0,
  excellent: 0,
  good: 0,
  inaccuracy: 0,
  mistake: 0,
  blunder: 0,
})

function summarise(reviews: MoveReview[], side: Side): SideSummary {
  const own = reviews.filter((r) => r.color === side)
  const counts = EMPTY_COUNTS()
  for (const r of own) counts[r.classification]++
  const phaseAccuracy: Partial<Record<Phase, number>> = {}
  for (const phase of ['opening', 'middlegame', 'endgame'] as Phase[]) {
    const list = own.filter((r) => r.phase === phase).map((r) => r.accuracy)
    if (list.length >= 2) phaseAccuracy[phase] = gameAccuracy(list)
  }
  return { accuracy: gameAccuracy(own.map((r) => r.accuracy)), counts, phaseAccuracy }
}

export const MOTIF_LESSON: Record<Motif, { title: string; tip: string }> = {
  'hung-piece': {
    title: 'Figuren hängen lassen',
    tip: 'Frag dich vor jedem Zug: Ist die Figur, die ich ziehe, danach gedeckt? Und was greift der Gegner an?',
  },
  'lost-material': {
    title: 'Material durch Taktik verloren',
    tip: 'Prüfe nach deinem Wunschzug alle Schachgebote und Schlagzüge des Gegners (Blunder-Check).',
  },
  'missed-win': {
    title: 'Gewinnchancen verpasst',
    tip: 'Suche nach jedem gegnerischen Zug zuerst nach Schachs, Schlagzügen und Drohungen für dich.',
  },
  'missed-capture': {
    title: 'Ungedeckte Figuren nicht geschlagen',
    tip: 'Schau nach jedem gegnerischen Zug: Steht jetzt etwas ungedeckt? Freie Figuren einsammeln!',
  },
  'missed-mate': { title: 'Matt übersehen', tip: 'Wenn der gegnerische König schwach steht, rechne Schachgebote immer bis zum Ende durch.' },
  'allowed-mate': {
    title: 'Matt zugelassen',
    tip: 'Achte auf die Sicherheit deines Königs: offene Linien, fehlende Luftlöcher und die Grundreihe.',
  },
  'king-safety': { title: 'Königssicherheit', tip: 'Rochiere früh und zieh den König in der Eröffnung nicht ohne Grund.' },
  'early-queen': { title: 'Dame zu früh entwickelt', tip: 'Entwickle zuerst Springer und Läufer, die Dame kommt später.' },
  'slow-development': {
    title: 'Langsame Entwicklung',
    tip: 'Zieh in der Eröffnung jede Figur möglichst nur einmal und bring schnell alle ins Spiel.',
  },
  positional: {
    title: 'Ungenaue Pläne',
    tip: 'Wenn nichts Taktisches los ist: Verbessere deine schlechteste Figur und kontrolliere das Zentrum.',
  },
}

/** Erzeugt das Coach-Fazit: was lief gut, wo kippte die Partie, woran arbeiten. */
function coachSummary(game: SavedGame, reviews: MoveReview[], sides: Record<Side, SideSummary>, keyMoments: number[]): string[] {
  const me = game.playerColor
  const focus: Side = me ?? 'w'
  const you = me !== null
  const s = sides[focus]
  const out: string[] = []
  const name = focus === 'w' ? 'Weiß' : 'Schwarz'
  out.push(
    you
      ? `Deine Genauigkeit: ${Math.round(s.accuracy)} %. ${s.accuracy >= 85 ? 'Sehr sauber gespielt!' : s.accuracy >= 70 ? 'Solide, mit ein paar Wacklern.' : 'Da ist noch Luft nach oben, aber genau dafür gibt es die Analyse.'}`
      : `Genauigkeit Weiß ${Math.round(sides.w.accuracy)} %, Schwarz ${Math.round(sides.b.accuracy)} %.`,
  )
  const myBad = reviews.filter((r) => r.color === focus && (r.classification === 'mistake' || r.classification === 'blunder'))
  if (myBad.length === 0) out.push(you ? 'Keine echten Fehler. Stark!' : `${name} ohne echte Fehler.`)

  const turning = keyMoments.map((p) => reviews[p]).find((r) => r && r.color === focus)
  if (turning) {
    const no = Math.floor(turning.ply / 2) + 1
    out.push(`Schlüsselmoment: Zug ${no} (${toGermanSan(turning.san)}). ${turning.headline}`)
  }

  const phases = Object.entries(s.phaseAccuracy) as [Phase, number][]
  if (phases.length >= 2) {
    const worst = phases.reduce((a, b) => (b[1] < a[1] ? b : a))
    const best = phases.reduce((a, b) => (b[1] > a[1] ? b : a))
    if (best[1] - worst[1] >= 8) {
      out.push(`Am stärksten warst du im ${PHASE_NAME[best[0]]} (${Math.round(best[1])} %), am schwächsten im ${PHASE_NAME[worst[0]]} (${Math.round(worst[1])} %).`.replace(/im Eröffnung/g, 'in der Eröffnung'))
    }
  }

  const motifCount = new Map<Motif, number>()
  for (const r of reviews) {
    if (r.color !== focus || r.classification === 'inaccuracy') continue
    for (const m of r.motifs) motifCount.set(m, (motifCount.get(m) ?? 0) + 1)
  }
  const top = [...motifCount].filter(([m]) => m !== 'positional').sort((a, b) => b[1] - a[1])[0]
  if (top) out.push(`Woran arbeiten: ${MOTIF_LESSON[top[0]].title}. ${MOTIF_LESSON[top[0]].tip}`)
  return out
}

export interface AnalyseProgress {
  done: number
  total: number
  evals: (PositionEval | undefined)[]
}

/**
 * Analysiert eine komplette Partie mit Stockfish. Ruft `onProgress` nach jeder bewerteten Stellung auf.
 * Über `signal.aborted` kann abgebrochen werden (z. B. beim Verlassen der Seite).
 */
export async function analyseGame(
  game: SavedGame,
  onProgress?: (p: AnalyseProgress) => void,
  signal?: { aborted: boolean },
  opts: EvalOptions = DEFAULT_EVAL,
): Promise<GameAnalysis | null> {
  const { fens, moves } = replay(game.startFen, game.moves)
  const evals: (PositionEval | undefined)[] = new Array(fens.length).fill(undefined)
  for (let i = 0; i < fens.length; i++) {
    if (signal?.aborted) return null
    evals[i] = await evaluatePosition(fens[i], opts)
    onProgress?.({ done: i + 1, total: fens.length, evals: [...evals] })
  }
  return buildAnalysis(game, fens, moves, evals as PositionEval[], opts.depth)
}

export function buildAnalysis(game: SavedGame, fens: string[], moves: Move[], evals: PositionEval[], depth: number): GameAnalysis {
  const bookPlies = game.opening?.plies ?? 0
  const reviews = moves.map((move, i) =>
    reviewMove({
      ply: i,
      fenBefore: fens[i],
      move,
      before: evals[i],
      after: evals[i + 1],
      history: moves.slice(0, i),
      playerColor: game.playerColor,
      bookPlies,
      openingName: game.opening?.name,
    }),
  )
  const sides = { w: summarise(reviews, 'w'), b: summarise(reviews, 'b') }
  const keyMoments = reviews
    .map((r) => ({ ply: r.ply, drop: r.winBefore - r.winAfter }))
    .filter((x) => x.drop >= 15)
    .sort((a, b) => b.drop - a.drop)
    .slice(0, 4)
    .map((x) => x.ply)
    .sort((a, b) => a - b)
  return {
    version: ANALYSIS_VERSION,
    depth,
    evals,
    moves: reviews,
    sides,
    keyMoments,
    coachSummary: coachSummary(game, reviews, sides, [...keyMoments].sort((a, b) => reviews[b].winBefore - reviews[b].winAfter - (reviews[a].winBefore - reviews[a].winAfter))),
    analysedAt: Date.now(),
  }
}
