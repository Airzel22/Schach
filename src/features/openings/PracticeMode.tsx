import { Chess } from 'chess.js'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { GameBoard } from '../../components/board/GameBoard'
import { MoveList } from '../../components/board/MoveList'
import { Button } from '../../components/ui/Button'
import { BOT_LEVELS } from '../../engine/botLevels'
import { getEngine } from '../../engine/stockfish'
import { uciToMove, useChessGame, type MoveInput } from '../../game/useChessGame'
import { formatDue, useOpeningProgress } from './progress'
import { buildTree, lineById, matchChild, pickBotMove, walk } from './tree'
import type { Opening } from './types'

interface Props {
  opening: Opening
  /** Eine bestimmte Variante oder 'all' (der Bot wählt Abzweigungen zufällig) */
  lineId: string | 'all'
  onLineChange?: (id: string | 'all') => void
  /** Wiederholungs-Sitzung: Variantenwahl ausblenden, nach dem Ende "Weiter" anbieten */
  review?: { onNext: (clean: boolean) => void; nextLabel: string }
}

/** book = im Eröffnungsbuch, done = Variante zu Ende, free = freies Weiterspielen gegen Stockfish */
type Phase = 'book' | 'done' | 'free'

interface Feedback {
  kind: 'good' | 'bad' | 'info'
  text: string
}

const HINT_ARROW = 'rgba(96, 165, 250, 0.9)'
const HINT_SQUARE: CSSProperties = { boxShadow: 'inset 0 0 0 4px rgba(96, 165, 250, 0.9)' }
const WRONG_SQUARE: CSSProperties = { boxShadow: 'inset 0 0 0 999px rgba(239, 68, 68, 0.5)' }

/** Übungsmodus: Du spielst die Eröffnung, der Bot antwortet mit Buchzügen aus allen Varianten. */
export default function PracticeMode({ opening, lineId, onLineChange, review }: Props) {
  const lines = useMemo(() => {
    const l = lineById(opening, lineId)
    return l ? [l] : opening.lines
  }, [opening, lineId])
  const tree = useMemo(() => buildTree(lines), [lines])

  const chess = useChessGame()
  const { game, fen, turn, moves, cursor, result } = chess
  const { mastered, due, card, recordResult } = useOpeningProgress()
  const me = opening.side

  const [phase, setPhase] = useState<Phase>('book')
  const [mistakes, setMistakes] = useState(0)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [hint, setHint] = useState(0)
  const [wrongSquare, setWrongSquare] = useState<string | null>(null)
  const [finished, setFinished] = useState<{ names: string[]; clean: boolean } | null>(null)
  const [levelId, setLevelId] = useState(3)
  const [thinking, setThinking] = useState(false)

  const sans = useMemo(() => moves.slice(0, cursor).map((m) => m.san), [moves, cursor])
  const node = phase === 'book' ? walk(tree, sans) : null
  const lastComment = node?.comment

  // Bot-Zug aus dem Buch bzw. Ende der Variante erkennen
  useEffect(() => {
    if (phase !== 'book' || !node) return
    if (node.children.length === 0) {
      // Variante zu Ende: alle Varianten, die genau hier enden, gelten als geschafft
      const ended = lines.filter((l) => l.moves.length === sans.length && node.lineIds.includes(l.id))
      const clean = mistakes === 0
      recordResult(opening.id, ended.map((l) => l.id), clean)
      setFinished({ names: ended.map((l) => l.name), clean })
      setPhase('done')
      return
    }
    if (turn === me) return
    // Bot bevorzugt Varianten, die noch nicht gelernt oder gerade fällig sind
    const dueIds = new Set(due(opening.id).map((d) => d.lineId))
    const known = new Set([...mastered(opening.id)].filter((id) => !dueIds.has(id)))
    const reply = pickBotMove(node, known)
    if (!reply) return
    const t = setTimeout(() => chess.makeMove(reply.san), 550)
    return () => {
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, phase])

  // Freies Spiel: Stockfish antwortet
  useEffect(() => {
    if (phase !== 'free' || result.over || turn === me || !chess.atLatest) return
    let cancelled = false
    setThinking(true)
    const level = BOT_LEVELS.find((l) => l.id === levelId) ?? BOT_LEVELS[2]
    getEngine()
      .bestMove(fen, level)
      .then((uci) => {
        if (!cancelled && uci && uci !== '(none)') chess.makeMove(uciToMove(uci))
      })
      .finally(() => !cancelled && setThinking(false))
    return () => {
      cancelled = true
      setThinking(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, phase, result.over])

  const onMove = (m: MoveInput): boolean => {
    if (phase === 'free') return !!chess.makeMove(m)
    if (phase !== 'book' || !node) return false

    const child = matchChild(node, m.from, m.to)
    if (child) {
      chess.makeMove(child.san)
      setHint(0)
      setWrongSquare(null)
      setFeedback({ kind: 'good', text: `✓ ${child.san} – richtig!` })
      return true
    }

    // Legaler Zug, aber nicht im Buch → zurücksetzen und erklären
    let san: string
    try {
      san = new Chess(fen).move(m).san
    } catch {
      return false
    }
    setMistakes((n) => n + 1)
    setWrongSquare(m.to)
    setTimeout(() => setWrongSquare(null), 700)
    setHint((h) => Math.max(h, 1))
    setFeedback({
      kind: 'bad',
      text: `${san} ist hier nicht der Buchzug. Versuch es nochmal – die richtige Figur ist markiert.`,
    })
    return false
  }

  const restart = () => {
    chess.reset()
    setPhase('book')
    setMistakes(0)
    setFeedback(null)
    setHint(0)
    setFinished(null)
  }

  const takeBack = () => {
    if (cursor === 0) return
    const lastByMe = moves[cursor - 1]?.color === me
    chess.undo(lastByMe ? 1 : Math.min(2, cursor))
    setHint(0)
    setFeedback(null)
    if (phase === 'done') {
      setPhase('book')
      setFinished(null)
    }
  }

  // Tipp: Stufe 1 markiert die Figur, Stufe 2 zeigt den Pfeil
  const expected = phase === 'book' && node && turn === me ? node.children[0] : undefined
  const squareStyles: Record<string, CSSProperties> = {}
  if (expected && hint >= 1) squareStyles[expected.from] = HINT_SQUARE
  if (wrongSquare) squareStyles[wrongSquare] = WRONG_SQUARE
  const arrows = expected && hint >= 2 ? [{ startSquare: expected.from, endSquare: expected.to, color: HINT_ARROW }] : []

  const bookDepth = Math.max(...lines.map((l) => l.moves.length))
  const progressPct = phase === 'book' ? Math.min(100, (sans.length / bookDepth) * 100) : 100
  const done = mastered(opening.id)
  const dueIds = new Set(due(opening.id).map((d) => d.lineId))
  const nextDue = finished && lines.length ? card(opening.id, lines.find((l) => finished.names.includes(l.name))?.id ?? '') : undefined

  return (
    <div className="play-layout">
      <div className="board-column">
        <GameBoard
          game={game}
          lastMove={chess.lastMove}
          orientation={me === 'w' ? 'white' : 'black'}
          playerColor={phase === 'done' || result.over ? null : me}
          onMove={onMove}
          squareStyles={squareStyles}
          arrows={arrows}
        />
      </div>

      <aside className="side-panel card">
        <div className="panel-header">
          <h2>Üben</h2>
          <span className="badge">{phase === 'free' ? 'Freies Spiel' : `Fehler: ${mistakes}`}</span>
        </div>

        {!review && onLineChange && (
        <div>
          <h3 className="op-label">Was üben?</h3>
          <div className="op-lines">
            <button className={`chip ${lineId === 'all' ? 'active' : ''}`} onClick={() => onLineChange('all')}>
              🎲 Alle Varianten
            </button>
            {opening.lines.map((l) => (
              <button key={l.id} className={`chip ${l.id === lineId ? 'active' : ''}`} onClick={() => onLineChange(l.id)}>
                {dueIds.has(l.id) ? <span className="due">⏰</span> : done.has(l.id) && <span className="check">✓</span>}
                {l.name}
              </button>
            ))}
          </div>
        </div>
        )}

        {phase === 'book' && (
          <>
            <div className="progress">
              <div className="progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
            <div className="explain">
              {turn === me ? (
                <p>
                  <strong>Du bist am Zug.</strong> Spiele den Zug aus der Eröffnung.
                </p>
              ) : (
                <p className="muted">Der Gegner überlegt…</p>
              )}
              {lastComment && <p className="small">{lastComment}</p>}
              {feedback && <p className={`small fb-${feedback.kind}`}>{feedback.text}</p>}
            </div>
          </>
        )}

        {phase === 'done' && finished && (
          <div className={finished.clean ? 'result-banner' : 'info-banner'}>
            {finished.clean ? '🏆 Variante gemeistert!' : 'Variante geschafft!'}
            <div className="small" style={{ fontWeight: 500, marginTop: '0.3rem' }}>
              {finished.names.join(', ')}
              {!finished.clean && ` · ${mistakes} Fehler. Sie kommt gleich wieder dran, bis sie sitzt.`}
            </div>
            {nextDue && finished.clean && (
              <div className="small" style={{ fontWeight: 500 }}>Nächste Wiederholung: {formatDue(nextDue.due)}</div>
            )}
            {lastComment && <p className="small" style={{ fontWeight: 400 }}>{lastComment}</p>}
          </div>
        )}

        {phase === 'free' && (
          <div className="explain">
            <p className="small">
              Ab hier spielst du frei gegen Stockfish weiter.{thinking && ' Der Bot denkt nach…'}
            </p>
            {result.over && <p><strong>{result.reason}</strong></p>}
          </div>
        )}

        <MoveList moves={moves} cursor={cursor} onSelect={phase === 'free' ? chess.goTo : () => {}} />

        {phase === 'book' && (
          <div className="action-row">
            <Button onClick={() => setHint((h) => Math.min(2, h + 1))} disabled={!expected || hint >= 2}>
              💡 Tipp
            </Button>
            <Button onClick={takeBack} disabled={cursor === 0}>↶ Zurück</Button>
          </div>
        )}

        {phase === 'done' && (
          <>
            <label className="op-level small">
              Bot-Stärke fürs Weiterspielen
              <select value={levelId} onChange={(e) => setLevelId(Number(e.target.value))}>
                {BOT_LEVELS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.elo})
                  </option>
                ))}
              </select>
            </label>
            <div className="action-row">
              <Button onClick={() => setPhase('free')}>🤖 Weiterspielen</Button>
              {review ? (
                <Button variant="primary" onClick={() => review.onNext(finished?.clean ?? false)}>
                  {review.nextLabel}
                </Button>
              ) : (
                <Button variant="primary" onClick={restart}>
                  {lineId === 'all' ? 'Nächste Variante' : 'Nochmal'}
                </Button>
              )}
            </div>
          </>
        )}

        {phase === 'free' && (
          <div className="action-row">
            <Button onClick={takeBack} disabled={cursor === 0}>↶ Zurücknehmen</Button>
            {review ? (
              <Button variant="primary" onClick={() => review.onNext(finished?.clean ?? false)}>{review.nextLabel}</Button>
            ) : (
              <Button variant="primary" onClick={restart}>Neu üben</Button>
            )}
          </div>
        )}
      </aside>
    </div>
  )
}
