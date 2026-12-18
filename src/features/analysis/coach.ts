/**
 * Der Coach: bewertet einen einzelnen Zug und erklärt ihn in verständlichem Deutsch.
 * Reine Logik ohne React und ohne Engine – arbeitet auf den Engine-Bewertungen vor und nach dem Zug.
 */
import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'
import { describeLine, findHanging, listPieces, PIECE_NAME } from '../assistant/analysis'
import type { Classification, Motif, MoveReview, Phase, PositionEval, Side } from './types'
import { classify, formatEval, moveAccuracy, winChance } from './winChance'

const other = (c: Color): Color => (c === 'w' ? 'b' : 'w')
const SIDE_NAME: Record<Side, string> = { w: 'Weiß', b: 'Schwarz' }

export function uciOf(m: Pick<Move, 'from' | 'to' | 'promotion'>): string {
  return `${m.from}${m.to}${m.promotion ?? ''}`
}

/** Wandelt eine UCI-Variante in SAN um (so weit legal), z. B. ["e2e4","e7e5"] → ["e4","e5"]. */
export function pvToSan(fen: string, pv: string[], max = 6): string[] {
  const game = new Chess(fen)
  const out: string[] = []
  for (const uci of pv.slice(0, max)) {
    try {
      out.push(game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san)
    } catch {
      break
    }
  }
  return out
}

/** „12. Sf3 Sc6 13. Lb5“ – SAN-Variante mit Zugnummern ab einer Stellung. */
export function formatLine(fen: string, san: string[]): string {
  const parts = fen.split(' ')
  let moveNo = Number(parts[5] ?? 1)
  let white = parts[1] === 'w'
  return san
    .map((s, i) => {
      const prefix = white ? `${moveNo}. ` : i === 0 ? `${moveNo}… ` : ''
      if (!white) moveNo++
      white = !white
      return prefix + toGermanSan(s)
    })
    .join(' ')
}

const GERMAN_PIECE: Record<string, string> = { N: 'S', B: 'L', R: 'T', Q: 'D', K: 'K' }
/** Deutsche Figurenkürzel: Nf3 → Sf3, Bxc4 → Lxc4, e8=Q → e8=D. */
export function toGermanSan(san: string): string {
  return san.replace(/[NBRQK]/g, (c) => GERMAN_PIECE[c] ?? c)
}

const NON_PAWN: Record<PieceSymbol, number> = { p: 0, n: 3, b: 3, r: 5, q: 9, k: 0 }

export function phaseOf(game: Chess, ply: number): Phase {
  let material = 0
  for (const p of game.board().flat()) if (p) material += NON_PAWN[p.type]
  if (ply < 10 || (ply < 20 && material >= 50)) return 'opening'
  if (material <= 26) return 'endgame'
  return 'middlegame'
}

export const PHASE_NAME: Record<Phase, string> = { opening: 'Eröffnung', middlegame: 'Mittelspiel', endgame: 'Endspiel' }

interface Words {
  you: boolean
  subj: string // „Du“ / „Weiß“
  lose: string // „verlierst du“ / „verliert Weiß“
  had: string // „Du hattest“ / „Weiß hatte“
  could: string // „hättest du“ / „hätte Weiß“
  allow: string // „Damit erlaubst du“ / „Damit erlaubt Weiß“
  poss: string // „Dein“ / „Der“
}

function words(color: Side, playerColor: Side | null): Words {
  const you = playerColor === color
  const n = SIDE_NAME[color]
  return you
    ? { you, subj: 'Du', lose: 'verlierst du', had: 'Du hattest', could: 'hättest du', allow: 'Damit erlaubst du', poss: 'Dein' }
    : { you, subj: n, lose: `verliert ${n}`, had: `${n} hatte`, could: `hätte ${n}`, allow: `Damit erlaubt ${n}`, poss: 'Der' }
}

function pieceWithArticle(type: PieceSymbol, poss: string): string {
  // „Dein Springer“, „Deine Dame“, „Der Läufer“, „Die Dame“
  if (type === 'q') return poss === 'Dein' ? 'Deine Dame' : 'Die Dame'
  return `${poss} ${PIECE_NAME[type]}`
}

export interface ReviewInput {
  ply: number
  fenBefore: string
  move: Move
  before: PositionEval
  after: PositionEval
  /** Bisherige Züge der Partie bis vor diesen Zug. */
  history: Move[]
  playerColor: Side | null
  /** Halbzüge, die zur bekannten Theorie gehören. */
  bookPlies: number
  openingName?: string
}

export function reviewMove(input: ReviewInput): MoveReview {
  const { ply, fenBefore, move, before, after, history, playerColor, bookPlies, openingName } = input
  const c = move.color as Side
  const w = words(c, playerColor)
  const uci = uciOf(move)
  const fenAfter = move.after
  const gameAfter = new Chess(fenAfter)
  const gameBefore = new Chess(fenBefore)
  const phase = phaseOf(gameBefore, ply)

  const winBefore = winChance(before.cp, c)
  const winAfter = winChance(after.cp, c)
  const drop = Math.max(0, winBefore - winAfter)
  const isBest = before.pv[0] === uci
  let classification: Classification = classify(drop, isBest)
  const bad = classification === 'inaccuracy' || classification === 'mistake' || classification === 'blunder'

  if (ply < bookPlies && drop < 6) classification = 'book'
  // Einziger guter Zug: der zweitbeste Zug wäre deutlich schlechter gewesen
  if (
    isBest &&
    classification !== 'book' &&
    before.secondCp !== undefined &&
    gameBefore.moves().length > 1 &&
    winChance(before.cp, c) - winChance(before.secondCp, c) >= 18 &&
    winChance(before.secondCp, c) < 75
  ) {
    classification = 'great'
  }

  const bestSanLine = pvToSan(fenBefore, before.pv, 6)
  const refutation = pvToSan(fenAfter, after.pv, 6)
  const bestSan = isBest ? undefined : bestSanLine[0]
  const motifs: Motif[] = []
  let headline = ''
  const details: string[] = []

  const playedLine = describeLine(fenBefore, [uci, ...after.pv], c)
  const bestLine = describeLine(fenBefore, before.pv, c)
  const myMateBefore = before.mate !== undefined && (c === 'w' ? before.mate > 0 : before.mate < 0)
  const myMateAfter = after.mate !== undefined && (c === 'w' ? after.mate > 0 : after.mate < 0)
  const theirMateBefore = before.mate !== undefined && !myMateBefore && before.mate !== 0
  const theirMateAfter = after.mate !== undefined && !myMateAfter && after.mate !== 0
  const G = toGermanSan

  if (gameAfter.isCheckmate()) {
    headline = w.you ? 'Schachmatt! Stark gespielt.' : `Schachmatt – ${w.subj} gewinnt.`
  } else if (classification === 'book') {
    headline = `Theoriezug${openingName ? ` (${openingName})` : ''}.`
  } else if (classification === 'great') {
    headline = winBefore > 60 ? 'Stark! Der einzige Zug, der den Vorteil hält.' : 'Stark! Der einzige Zug, der die Stellung hält.'
  } else if (classification === 'best') {
    headline = 'Bester Zug.'
  } else if (classification === 'excellent') {
    headline = 'Exzellent – fast so gut wie der beste Zug.'
  } else if (classification === 'good') {
    headline = `Guter Zug. Etwas genauer war ${G(bestSan ?? '')}.`
  }

  if (bad) {
    const hangingAfter = findHanging(gameAfter).filter((h) => h.color === c)
    const movedHangs = hangingAfter.find((h) => h.square === move.to)
    const firstReply = after.pv[0]
    const replyTarget = firstReply?.slice(2, 4)
    const hangingHit = hangingAfter.find((h) => h.square === replyTarget)

    if (theirMateAfter && !theirMateBefore) {
      motifs.push('allowed-mate')
      const n = Math.abs(after.mate!)
      headline = `${w.allow} ein Matt in ${n}.`
      details.push(`Der Gegner setzt so matt: ${formatLine(fenAfter, refutation)}.`)
    } else if (myMateBefore && !myMateAfter) {
      motifs.push('missed-mate')
      headline = `${w.had} Matt in ${Math.abs(before.mate!)} – übersehen!`
      details.push(`So geht es: ${formatLine(fenBefore, bestSanLine)}. Achte immer auf Schachgebote, Schlagzüge und Drohungen.`)
    } else if (playedLine.net <= -2 && (movedHangs || hangingHit)) {
      motifs.push('hung-piece')
      const h = (movedHangs ?? hangingHit)!
      const piece = pieceWithArticle(h.piece, w.poss)
      headline = `${piece} auf ${h.square} hängt.`
      const [Er, ihn] = h.piece === 'q' ? ['Sie', 'sie'] : ['Er', 'ihn']
      details.push(
        h.defenders.length === 0
          ? `${Er} ist danach nicht gedeckt, ${G(refutation[0] ?? '')} schlägt ${ihn} einfach.`
          : `${Er} wird von einer billigeren Figur angegriffen, ${G(refutation[0] ?? '')} gewinnt Material.`,
      )
    } else if (playedLine.net <= -2) {
      motifs.push('lost-material')
      headline = `Danach ${w.lose} ${listPieces(playedLine.lost, w.you) || 'Material'}.`
      details.push(`Die Widerlegung: ${formatLine(fenAfter, refutation)}.`)
    }

    // Verpasster Gewinn: der beste Zug hätte Material gewonnen
    if (!motifs.includes('missed-mate') && bestLine.net >= 2 && bestLine.net - playedLine.net >= 2 && before.pv[0]) {
      const target = before.pv[0].slice(2, 4) as Square
      const enemyHanging = findHanging(gameBefore).find((h) => h.square === target && h.color === other(c))
      if (enemyHanging) {
        motifs.push('missed-capture')
        const isQ = enemyHanging.piece === 'q'
        const name = isQ ? 'Die Dame' : `Der ${PIECE_NAME[enemyHanging.piece]}`
        const pron = isQ ? 'sie' : 'ihn'
        details.push(
          `${name} auf ${target} war ungeschützt – mit ${G(bestSanLine[0])} ${w.you ? `hättest du ${pron} einfach schlagen können` : `hätte ${SIDE_NAME[c]} ${pron} gewonnen`}.`,
        )
      } else {
        motifs.push('missed-win')
        details.push(`Mit ${G(bestSanLine[0])} ${w.could} ${listPieces(bestLine.won, false) || 'Material'} gewonnen: ${formatLine(fenBefore, bestSanLine)}.`)
      }
      if (!headline) headline = w.you ? 'Hier war mehr drin!' : 'Chance verpasst.'
    }

    // Eröffnungs-Faustregeln
    if (motifs.length === 0 && phase === 'opening') {
      const own = history.filter((m) => m.color === c)
      const castlingLost = move.piece === 'k' && !move.san.startsWith('O-O')
      if (castlingLost) {
        motifs.push('king-safety')
        headline = 'Der König zieht ohne Not.'
        details.push('Dadurch geht das Rochaderecht verloren und der König bleibt in der Mitte. Rochiere lieber früh.')
      } else if (move.piece === 'q' && ply < 14 && !move.captured) {
        motifs.push('early-queen')
        headline = 'Die Dame kommt zu früh raus.'
        details.push('Gegnerische Leichtfiguren können sie mit Tempo angreifen. Entwickle zuerst Springer und Läufer.')
      } else if (move.piece !== 'p' && own.some((m) => m.to === move.from) && !move.captured) {
        motifs.push('slow-development')
        headline = 'Dieselbe Figur zieht zweimal.'
        details.push('In der Eröffnung kostet das Zeit. Bring lieber eine neue Figur ins Spiel.')
      }
    }

    if (motifs.length === 0) {
      motifs.push('positional')
      // Keine klare Materialfrage: zeigen, wie der Gegner die Schwäche ausnutzt
      if (classification !== 'inaccuracy' && refutation.length > 0) {
        details.push(`Die stärkste Antwort darauf: ${formatLine(fenAfter, refutation.slice(0, 4))}.`)
      }
    }
    if (!headline) {
      headline =
        classification === 'inaccuracy'
          ? `Ungenau. Besser war ${G(bestSan ?? '')}.`
          : classification === 'mistake'
            ? `Ein Fehler. ${G(bestSan ?? '')} war deutlich besser.`
            : `Ein Patzer. ${G(bestSan ?? '')} hätte die Stellung gehalten.`
    }
    if (bestSan && !details.some((d) => d.includes(G(bestSanLine[0])))) {
      details.push(`Besser war ${G(bestSan)}: ${formatLine(fenBefore, bestSanLine)}.`)
    }
    details.push(`Bewertung vorher ${formatEval(before)}, danach ${formatEval(after)}.`)
  } else if (playedLine.net >= 2 && classification !== 'book') {
    details.push(`${w.subj} ${w.you ? 'gewinnst' : 'gewinnt'} ${listPieces(playedLine.won, false)}.`)
  }

  return {
    ply,
    san: move.san,
    uci,
    color: c,
    classification,
    winBefore,
    winAfter,
    accuracy: moveAccuracy(winBefore, winAfter),
    bestSan,
    bestLine: bestSanLine,
    refutation,
    motifs,
    headline,
    explanation: details.join(' '),
    phase,
  }
}
