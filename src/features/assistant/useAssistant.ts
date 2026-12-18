import type { Arrow } from 'react-chessboard'
import { Chess, type Color, type Move, type PieceSymbol } from 'chess.js'
import { createElement, useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { getEngine } from '../../engine/stockfish'
import {
  PIECE_NAME,
  describeLine,
  findHanging,
  findPins,
  formatLine,
  germanSan,
  listPieces,
  nullMoveFen,
  type Hanging,
  type Pin,
} from './analysis'
import { SquareMarks } from './SquareMarks'

/**
 * Hilfsmodus für Partien gegen den Bot.
 *  - Pin-Icon auf gefesselten Figuren, Markierung hängender Figuren (rein mit chess.js, sofort)
 *  - Nach jedem eigenen Zug: Stockfish prüft, ob der Zug etwas einstellt. Bei einem groben Fehler
 *    wird der Bot angehalten und man bekommt "Wenn du das spielst, kann er X und du verlierst Y"
 *    mit den Optionen Zurücknehmen oder Trotzdem weiterspielen.
 *  - Wenn man selbst am Zug ist: Was droht der Bot gerade? (Nullzug-Analyse)
 */

export interface HintAction {
  label: string
  onClick: () => void
  primary?: boolean
}

export interface AssistantHint {
  kind: 'info' | 'warning' | 'danger' | 'good'
  title?: string
  text: string
  /** Variante in Notation, wird klein darunter angezeigt. */
  line?: string
  actions?: HintAction[]
}

export interface AssistantEvaluation {
  /** Bewertung in Bauerneinheiten aus Sicht des Spielers (positiv = besser für dich). */
  pawns: number
  /** Matt in N aus Sicht des Spielers (positiv = du setzt matt). */
  mate?: number
}

export interface AssistantOutput {
  squareStyles: Record<string, CSSProperties>
  arrows: Arrow[]
  renderSquareOverlay?: (square: string) => ReactNode
  hints: AssistantHint[]
  /** true = Bot soll noch nicht ziehen (Analyse läuft oder Warnung wartet auf Antwort). */
  holdBot: boolean
  analysing: boolean
  evaluation?: AssistantEvaluation
}

export interface AssistantOptions {
  playerColor: Color
  /** Steht der Cursor auf dem letzten Zug der Partie? Nur dann gibt es Aktionen und wird der Bot angehalten. */
  atLatest?: boolean
  /** Nimmt den eigenen letzten Zug zurück. */
  onTakeBack?: () => void
}

const EMPTY: AssistantOutput = { squareStyles: {}, arrows: [], hints: [], holdBot: false, analysing: false }

// ---------- Engine-Bewertungen (zwischengespeichert pro FEN) ----------

interface Evaluation {
  /** Score aus Sicht von Weiß in Centipawns; Matt wird auf ±(10000 − N) abgebildet. */
  white: number
  /** Matt in N aus Sicht von Weiß (positiv = Weiß setzt matt). */
  mateWhite?: number
  pv: string[]
}

const MATE = 10000
const DEPTH = 16
const MOVETIME = 900
const cache = new Map<string, Promise<Evaluation | null>>()

function evaluate(fen: string): Promise<Evaluation | null> {
  const key = fen.split(' ').slice(0, 4).join(' ')
  let p = cache.get(key)
  if (!p) {
    const sideToMove = fen.split(' ')[1] as Color
    p = getEngine()
      .analyse(fen, { multipv: 1, depth: DEPTH, movetime: MOVETIME })
      .then((lines) => {
        const best = lines[0]
        if (!best) return null
        const sign = sideToMove === 'w' ? 1 : -1
        const mate = best.mate
        const raw = mate !== undefined ? Math.sign(mate || -1) * (MATE - Math.abs(mate)) : Math.max(-1500, Math.min(1500, best.cp ?? 0))
        return { white: sign * raw, mateWhite: mate !== undefined ? sign * mate : undefined, pv: best.pv }
      })
      .catch(() => null)
    cache.set(key, p)
    if (cache.size > 400) cache.delete(cache.keys().next().value!)
  }
  return p
}

const keyOf = (fen: string) => fen.split(' ').slice(0, 4).join(' ')
const persp = (e: Evaluation, c: Color) => (c === 'w' ? e.white : -e.white)
const mateFor = (e: Evaluation, c: Color) => (e.mateWhite === undefined ? undefined : c === 'w' ? e.mateWhite : -e.mateWhite)
const other = (c: Color): Color => (c === 'w' ? 'b' : 'w')

function useEvaluations(fens: (string | null | undefined)[]) {
  const [results, setResults] = useState<Record<string, Evaluation | null>>({})
  const wanted = fens.filter((f): f is string => !!f)
  const wantedKey = wanted.join('|')
  useEffect(() => {
    let alive = true
    for (const fen of wanted) {
      const key = keyOf(fen)
      evaluate(fen).then((r) => {
        if (alive) setResults((prev) => (key in prev ? prev : { ...prev, [key]: r }))
      })
    }
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantedKey])
  return useCallback((fen: string | null | undefined) => (fen ? results[keyOf(fen)] : undefined), [results])
}

// ---------- Texte ----------

function uciToSan(fen: string, uci: string | undefined): string | null {
  if (!uci) return null
  try {
    return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san
  } catch {
    return null
  }
}

type Verdict = { kind: 'danger' | 'warning' | 'good'; hint: AssistantHint; replyUci?: string }

function judgeMove(move: Move, before: Evaluation, after: Evaluation, player: Color): Verdict {
  const opp = other(player)
  const b = persp(before, player)
  const a = persp(after, player)
  const drop = b - a
  const oppMate = mateFor(after, opp)
  const mateAllowed = oppMate !== undefined && oppMate > 0 && !(mateFor(before, opp)! > 0)

  let kind: Verdict['kind'] = 'good'
  if (mateAllowed) kind = 'danger'
  else if (drop >= 250) kind = 'danger'
  else if (drop >= 120) kind = 'warning'
  // Wer klar gewinnt oder ohnehin verloren steht, bekommt nur einen milden Hinweis
  if (kind === 'danger' && !mateAllowed && drop < 400 && (a >= 300 || b <= -500)) kind = 'warning'

  const my = germanSan(move.san)
  if (kind === 'good') {
    return { kind, hint: { kind: 'good', text: `${my} ist in Ordnung.` } }
  }

  const outcome = describeLine(move.after, after.pv, player)
  const reply = outcome.san[0] ? germanSan(outcome.san[0]) : null
  const bestSan = uciToSan(move.before, before.pv[0])
  const better = bestSan && bestSan !== move.san ? ` Besser war ${germanSan(bestSan)}.` : ''
  const line = outcome.san.length > 1 ? formatLine(move.after, outcome.san.map(germanSan)) : undefined

  let text: string
  if (mateAllowed && reply) {
    text =
      oppMate === 1
        ? `Wenn du ${my} spielst, kann der Bot ${reply} spielen. Das ist Schachmatt!`
        : `Wenn du ${my} spielst, kann der Bot mit ${reply} angreifen und dich in ${oppMate} Zügen mattsetzen.`
  } else if (reply && outcome.lost.length > 0 && outcome.net < 0) {
    const forWhat = outcome.won.length > 0 ? ` (und bekommst nur ${listPieces(outcome.won, false)} dafür)` : ''
    text = `Wenn du ${my} spielst, kann der Bot ${reply} spielen und du verlierst ${listPieces(outcome.lost, true)}${forWhat}.`
  } else if (reply) {
    text = `Nach ${my} kann der Bot ${reply} spielen und steht danach deutlich besser.`
  } else {
    text = `${my} verschlechtert deine Stellung deutlich.`
  }

  return {
    kind,
    replyUci: after.pv[0],
    hint: {
      kind: kind === 'danger' ? 'danger' : 'warning',
      title: kind === 'danger' ? 'Vorsicht, Fehler!' : 'Ungenau',
      text: text + better,
      line,
    },
  }
}

function threatHint(current: Evaluation, threat: Evaluation, nullFen: string, player: Color): { hint: AssistantHint; uci: string } | null {
  const opp = other(player)
  const gain = persp(threat, opp) - persp(current, opp)
  if (gain < 150 || !threat.pv[0]) return null
  const outcome = describeLine(nullFen, threat.pv, player)
  const san = outcome.san[0]
  if (!san) return null
  const m = mateFor(threat, opp)
  let text: string
  if (m !== undefined && m > 0) text = m === 1 ? `Der Bot droht ${germanSan(san)} mit Schachmatt!` : `Der Bot droht mit ${germanSan(san)} ein Matt in ${m} Zügen.`
  else if (outcome.lost.length > 0 && outcome.net < 0) text = `Der Bot droht ${germanSan(san)}. Dann verlierst du ${listPieces(outcome.lost, true)}.`
  else text = `Der Bot droht ${germanSan(san)}.`
  return { hint: { kind: 'warning', title: 'Drohung', text }, uci: threat.pv[0] }
}

const fem = (t: PieceSymbol) => t === 'q'
const yourName = (t: PieceSymbol) => `${fem(t) ? 'Deine' : 'Dein'} ${PIECE_NAME[t]}`
const botName = (t: PieceSymbol) => `${fem(t) ? 'Die' : 'Der'} ${PIECE_NAME[t]} des Bots`

function pinText(p: Pin, player: Color): string {
  const pron = fem(p.piece) ? 'sie' : 'er'
  if (p.color === player) {
    const consequence = p.absolute ? `steht dein König im Schach. ${fem(p.piece) ? 'Sie' : 'Er'} darf also nicht ziehen` : `verlierst du ${listPieces([p.behindPiece], true)}`
    return `${yourName(p.piece)} auf ${p.square} ist gefesselt: Zieht ${pron} weg, ${consequence}.`
  }
  return `${botName(p.piece)} auf ${p.square} ist gefesselt${p.absolute ? ' und darf nicht ziehen' : ''}.`
}

function hangingText(h: Hanging, player: Color): string {
  const attacker = h.cheapest === 'q' ? 'der Dame' : `einem ${PIECE_NAME[h.cheapest]}${h.cheapest === 'p' ? 'n' : ''}`
  if (h.color === player) {
    return h.defenders.length === 0
      ? `${yourName(h.piece)} auf ${h.square} wird angegriffen und ist ungedeckt.`
      : `${yourName(h.piece)} auf ${h.square} ist zwar gedeckt, wird aber von ${attacker} angegriffen.`
  }
  const pron = fem(h.piece) ? 'sie' : 'ihn'
  return h.defenders.length === 0
    ? `${botName(h.piece)} auf ${h.square} ist ungedeckt. Schau mal, ob du ${pron} schlagen kannst.`
    : `${botName(h.piece)} auf ${h.square} wird von ${attacker} angegriffen. Kannst du ${pron} gewinnen?`
}

// ---------- Hook ----------

export function useAssistant(game: Chess, enabled: boolean, options: AssistantOptions = { playerColor: 'w' }): AssistantOutput {
  const { playerColor, atLatest = true, onTakeBack } = options
  const fen = game.fen()
  const turn = game.turn()
  const over = game.isGameOver()
  const [acknowledged, setAcknowledged] = useState<Set<string>>(() => new Set())

  const lastMove = useMemo(() => game.history({ verbose: true }).at(-1), [game])
  const playerJustMoved = !!lastMove && lastMove.color === playerColor

  // Statische Analyse (sofort, ohne Engine)
  const pins = useMemo(() => (enabled ? findPins(game) : []), [enabled, game])
  const hanging = useMemo(() => (enabled ? findHanging(game) : []), [enabled, game])
  const nullFen = useMemo(() => (enabled && turn === playerColor && !over ? nullMoveFen(game) : null), [enabled, game, turn, playerColor, over])

  const getEval = useEvaluations(
    enabled && !over
      ? [fen, playerJustMoved ? lastMove!.before : null, nullFen]
      : enabled && playerJustMoved
        ? [lastMove!.before]
        : [],
  )
  const current = getEval(fen)
  const before = playerJustMoved ? getEval(lastMove!.before) : undefined
  const threat = getEval(nullFen)

  const verdict = useMemo(() => {
    if (!enabled || !playerJustMoved || !lastMove || !before) return null
    if (over) return null
    if (!current) return null
    return judgeMove(lastMove, before, current, playerColor)
  }, [enabled, playerJustMoved, lastMove, before, current, playerColor, over])

  const threatInfo = useMemo(
    () => (enabled && current && threat && nullFen ? threatHint(current, threat, nullFen, playerColor) : null),
    [enabled, current, threat, nullFen, playerColor],
  )

  const pendingMoveCheck = enabled && playerJustMoved && !over && (current === undefined || before === undefined)
  const acked = acknowledged.has(keyOf(fen))
  const holdBot = enabled && atLatest && !acked && (pendingMoveCheck || verdict?.kind === 'danger')

  const ack = useCallback(() => setAcknowledged((prev) => new Set(prev).add(keyOf(fen))), [fen])

  const marks = useMemo(() => {
    const map = new Map<string, { pin?: 'own' | 'opp'; hang?: 'own' | 'opp' }>()
    for (const p of pins) map.set(p.square, { ...map.get(p.square), pin: p.color === playerColor ? 'own' : 'opp' })
    for (const h of hanging) map.set(h.square, { ...map.get(h.square), hang: h.color === playerColor ? 'own' : 'opp' })
    return map
  }, [pins, hanging, playerColor])

  const renderSquareOverlay = useCallback(
    (square: string) => {
      const m = marks.get(square)
      return m ? createElement(SquareMarks, m) : null
    },
    [marks],
  )

  if (!enabled) return EMPTY

  const hints: AssistantHint[] = []
  const arrows: Arrow[] = []

  if (pendingMoveCheck) {
    hints.push({ kind: 'info', text: `Ich prüfe deinen Zug ${germanSan(lastMove!.san)} …` })
  } else if (verdict && verdict.kind !== 'good') {
    const showActions = atLatest && !acked && verdict.kind === 'danger'
    hints.push({
      ...verdict.hint,
      actions: showActions
        ? [
            ...(onTakeBack ? [{ label: '↶ Zug zurücknehmen', onClick: onTakeBack, primary: true }] : []),
            { label: 'Trotzdem weiterspielen', onClick: ack },
          ]
        : undefined,
    })
    if (verdict.replyUci) arrows.push({ startSquare: verdict.replyUci.slice(0, 2), endSquare: verdict.replyUci.slice(2, 4), color: 'rgba(239, 68, 68, 0.85)' })
  }

  if (threatInfo && !over) {
    hints.push(threatInfo.hint)
    arrows.push({ startSquare: threatInfo.uci.slice(0, 2), endSquare: threatInfo.uci.slice(2, 4), color: 'rgba(245, 158, 11, 0.85)' })
  }

  // Hängende Figuren: eigene nur, wenn man am Zug ist (sonst entscheidet ja schon die Zugprüfung)
  if (turn === playerColor && !over) {
    const threatened = threatInfo?.uci.slice(2, 4)
    for (const h of hanging.filter((x) => x.color === playerColor && x.square !== threatened)) hints.push({ kind: 'warning', text: hangingText(h, playerColor) })
    for (const h of hanging.filter((x) => x.color !== playerColor)) hints.push({ kind: 'info', text: hangingText(h, playerColor) })
  }
  for (const p of pins) hints.push({ kind: p.color === playerColor ? 'warning' : 'info', title: '📌 Fesselung', text: pinText(p, playerColor) })

  const rank = { danger: 0, warning: 1, info: 2, good: 3 }
  hints.sort((a, b) => rank[a.kind] - rank[b.kind])

  let evaluation: AssistantEvaluation | undefined
  if (current) {
    const m = mateFor(current, playerColor)
    evaluation = { pawns: m !== undefined ? Math.sign(m) * 99 : persp(current, playerColor) / 100, mate: m }
  }

  return {
    squareStyles: {},
    arrows,
    renderSquareOverlay,
    hints,
    holdBot,
    analysing: !over && current === undefined,
    evaluation,
  }
}
