import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Arrow } from 'react-chessboard'
import { GameBoard } from '../../components/board/GameBoard'
import { MoveList } from '../../components/board/MoveList'
import { Button } from '../../components/ui/Button'
import { getEngine } from '../../engine/stockfish'
import { uciToMove, useChessGame, type MoveInput } from '../../game/useChessGame'
import { checkMove, toUci, type ParsedPuzzle } from './logic'
import { themeLabel, THEMES } from './themes'

interface Props {
  puzzle: ParsedPuzzle
  /** Wird genau einmal aufgerufen: false beim ersten Fehler/Hinweis/Lösung zeigen, true bei fehlerfreier Lösung. */
  onResult: (ok: boolean) => void
  /** Überschrift im Seitenpanel */
  title: ReactNode
  /** Zusatzinfos unter dem Status (z. B. Rating-Änderung) */
  info?: ReactNode
  onNext?: () => void
  nextLabel?: string
  /** Themen vor der Lösung verbergen (sonst verraten sie die Idee) */
  hideThemes?: boolean
}

type Status = 'intro' | 'play' | 'reply' | 'solved' | 'shown'

const WRONG: CSSProperties = { boxShadow: 'inset 0 0 0 999px rgba(239, 68, 68, 0.55)' }
const GOOD: CSSProperties = { boxShadow: 'inset 0 0 0 999px rgba(74, 222, 128, 0.45)' }
const HINT: CSSProperties = { boxShadow: 'inset 0 0 0 4px rgba(96, 165, 250, 0.95)' }
const HINT_ARROW = 'rgba(96, 165, 250, 0.9)'
const ENGINE_ARROW = 'rgba(232, 163, 61, 0.9)'

/** Spielt ein Puzzle: Gegnerzug → eigene Lösung → Antwort … bis die Lösung komplett ist. */
export function PuzzleBoard({ puzzle, onResult, title, info, onNext, nextLabel = 'Nächstes Puzzle', hideThemes = true }: Props) {
  const chess = useChessGame(puzzle.fen)
  const { game, fen, moves, cursor, atLatest, lastMove } = chess
  const [status, setStatus] = useState<Status>('intro')
  const [step, setStep] = useState(0)
  const [wrong, setWrong] = useState<{ from: string; to: string } | null>(null)
  const [good, setGood] = useState<string | null>(null)
  const [hint, setHint] = useState(0)
  const [failed, setFailed] = useState(false)
  const [engine, setEngine] = useState<{ fen: string; arrow?: Arrow; text: string } | null>(null)
  const reported = useRef(false)

  const report = (ok: boolean) => {
    if (reported.current) return
    reported.current = true
    onResult(ok)
  }
  const fail = () => {
    setFailed(true)
    report(false)
  }

  // Start: Gegner spielt den auslösenden Zug
  useEffect(() => {
    const t = setTimeout(() => {
      chess.makeMove(uciToMove(puzzle.setup))
      setStatus('play')
    }, 650)
    return () => {
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Antwort des Gegners nach einem richtigen Zug
  useEffect(() => {
    if (status !== 'reply') return
    const t = setTimeout(() => {
      chess.makeMove(uciToMove(puzzle.solution[step]))
      setStep(step + 1)
      setStatus('play')
    }, 500)
    return () => {
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status])

  // Lösung zeigen: restliche Züge nacheinander abspielen
  useEffect(() => {
    if (status !== 'shown' || step >= puzzle.solution.length) return
    if (!atLatest) {
      chess.goTo(moves.length)
      return
    }
    const t = setTimeout(() => {
      chess.makeMove(uciToMove(puzzle.solution[step]))
      setStep(step + 1)
    }, 700)
    return () => {
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, step, atLatest])

  const finished = status === 'solved' || (status === 'shown' && step >= puzzle.solution.length)

  const onMove = (input: MoveInput): boolean => {
    // Nach dem Ende: frei weiterspielen (beide Seiten) zum Ausprobieren
    if (finished) {
      setEngine(null)
      return !!chess.makeMove(input)
    }
    if (status !== 'play' || !atLatest) return false
    const played = toUci(input)
    const expected = puzzle.solution[step]
    if (checkMove(fen, played, expected) === 'wrong') {
      if (!game.moves({ verbose: true }).some((m) => m.from === input.from && m.to === input.to)) return false
      setWrong({ from: input.from, to: input.to })
      setTimeout(() => setWrong(null), 900)
      fail()
      return false
    }
    const move = chess.makeMove(input)
    if (!move) return false
    setHint(0)
    setGood(move.to)
    setTimeout(() => setGood(null), 600)
    if (step + 1 >= puzzle.solution.length || move.san.endsWith('#')) {
      setStep(puzzle.solution.length)
      setStatus('solved')
      report(!failed)
    } else {
      setStep(step + 1)
      setStatus('reply')
    }
    return true
  }

  const nextMove = puzzle.solution[step]
  const showHint = () => {
    if (status !== 'play') return
    if (!atLatest) chess.goTo(moves.length)
    setHint((h) => Math.min(2, h + 1))
    fail()
  }
  const showSolution = () => {
    fail()
    setHint(0)
    setStatus('shown')
  }

  const askEngine = async () => {
    setEngine({ fen, text: 'Stockfish rechnet…' })
    const [line] = await getEngine().analyse(fen, { multipv: 1, depth: 16 })
    if (!line) return
    const sideSign = game.turn() === 'w' ? 1 : -1
    const text =
      line.mate !== undefined
        ? `Matt in ${Math.abs(line.mate)} für ${line.mate * sideSign > 0 ? 'Weiß' : 'Schwarz'}`
        : `Bewertung ${((line.cp ?? 0) * sideSign / 100 > 0 ? '+' : '')}${(((line.cp ?? 0) * sideSign) / 100).toFixed(1)}`
    const best = line.pv[0]
    setEngine({ fen, text, arrow: best ? { startSquare: best.slice(0, 2), endSquare: best.slice(2, 4), color: ENGINE_ARROW } : undefined })
  }

  const squareStyles = useMemo(() => {
    const s: Record<string, CSSProperties> = {}
    if (wrong) {
      s[wrong.from] = WRONG
      s[wrong.to] = WRONG
    }
    if (good) s[good] = GOOD
    if (hint >= 1 && nextMove && status === 'play') s[nextMove.slice(0, 2)] = HINT
    return s
  }, [wrong, good, hint, nextMove, status])

  const arrows = useMemo(() => {
    const a: Arrow[] = []
    if (hint >= 2 && nextMove && status === 'play') a.push({ startSquare: nextMove.slice(0, 2), endSquare: nextMove.slice(2, 4), color: HINT_ARROW })
    if (engine?.arrow && engine.fen === fen) a.push(engine.arrow)
    return a
  }, [hint, nextMove, status, engine, fen])

  const side = puzzle.color === 'w' ? 'Weiß' : 'Schwarz'
  let message: ReactNode
  let tone = 'info'
  if (status === 'intro') message = 'Der Gegner zieht…'
  else if (status === 'solved') {
    message = failed ? 'Gelöst, aber mit Fehler oder Hinweis.' : 'Richtig gelöst! 🎉'
    tone = failed ? 'warn' : 'good'
  } else if (status === 'shown') {
    message = finished ? 'Das war die Lösung. Probier die Stellung ruhig weiter aus.' : 'Lösung wird gezeigt…'
    tone = 'warn'
  } else if (wrong) {
    message = 'Das ist nicht der beste Zug. Versuch es nochmal!'
    tone = 'bad'
  } else if (step > 0) {
    message = status === 'reply' ? 'Richtig! Der Gegner antwortet…' : 'Richtig! Und weiter, finde den nächsten Zug.'
    tone = 'good'
  } else if (hint > 0) {
    message = hint === 1 ? 'Hinweis: Mit der markierten Figur geht es los.' : 'Hinweis: Der Pfeil zeigt den Zug.'
    tone = 'warn'
  } else message = `Du spielst ${side}. Finde den besten Zug!`

  return (
    <div className="play-layout">
      <div className="board-column">
        <div className="pz-turn">
          <span className={`side-dot side-${puzzle.color}`} /> {side} am Zug
        </div>
        <GameBoard
          game={game}
          lastMove={lastMove}
          orientation={puzzle.color === 'w' ? 'white' : 'black'}
          playerColor={finished ? 'both' : status === 'play' && atLatest ? puzzle.color : null}
          onMove={onMove}
          squareStyles={squareStyles}
          arrows={arrows}
        />
      </div>
      <aside className="side-panel card pz-panel">
        <div className="panel-header">{title}</div>
        <div className={`pz-status pz-${tone}`}>{message}</div>
        {info}
        {(finished || !hideThemes) && puzzle.themes.length > 0 && (
          <div className="pz-themes">
            {puzzle.themes
              .filter((t) => t in THEMES)
              .map((t) => (
                <span key={t} className="badge" title={THEMES[t].text}>
                  {themeLabel(t)}
                </span>
              ))}
          </div>
        )}
        <MoveList moves={moves} cursor={cursor} onSelect={chess.goTo} />
        {finished && (
          <div className="pz-engine">
            <Button variant="ghost" onClick={askEngine}>
              🔍 Stockfish fragen
            </Button>
            {engine && engine.fen === fen && <span className="small">{engine.text}</span>}
          </div>
        )}
        <div className="action-row">
          {!finished ? (
            <>
              <Button onClick={showHint} disabled={status !== 'play' || hint >= 2}>
                💡 Hinweis
              </Button>
              <Button onClick={showSolution} disabled={status === 'intro' || status === 'shown'}>
                👁 Lösung
              </Button>
            </>
          ) : (
            <>
              <Button onClick={() => chess.goTo(1)}>↺ Zum Anfang</Button>
              {onNext ? (
                <Button variant="primary" onClick={onNext}>
                  {nextLabel} →
                </Button>
              ) : (
                <span />
              )}
            </>
          )}
        </div>
        <p className="muted small pz-source">
          Puzzle{' '}
          <a href={`https://lichess.org/training/${puzzle.id}`} target="_blank" rel="noreferrer">
            #{puzzle.id}
          </a>{' '}
          aus der freien Lichess-Datenbank
        </p>
      </aside>
    </div>
  )
}
