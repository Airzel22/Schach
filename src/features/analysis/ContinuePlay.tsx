import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { GameBoard } from '../../components/board/GameBoard'
import { MoveList } from '../../components/board/MoveList'
import { Button } from '../../components/ui/Button'
import { BOT_LEVELS, type BotLevel } from '../../engine/botLevels'
import { getEngine } from '../../engine/stockfish'
import { uciToMove, useChessGame } from '../../game/useChessGame'
import { useRecordBotGame } from './recorder'
import type { Side } from './types'

interface Props {
  fen: string
  fromGameId: string
  fromPly: number
  defaultColor: Side
  defaultLevel?: number
  onExit: () => void
}

/**
 * „Ab hier weiterspielen“: spielt ab einer Stellung der Analyse gegen den Bot weiter.
 * Die neue Partie wird gespeichert und kann danach selbst analysiert werden.
 */
export function ContinuePlay({ fen, fromGameId, fromPly, defaultColor, defaultLevel = 4, onExit }: Props) {
  const [level, setLevel] = useState<BotLevel | null>(null)
  const [color, setColor] = useState<Side>(defaultColor)
  const [pick, setPick] = useState(BOT_LEVELS.find((l) => l.id === defaultLevel) ?? BOT_LEVELS[3])

  if (!level) {
    return (
      <div className="continue-setup">
        <h3>Ab hier gegen den Bot weiterspielen</h3>
        <label className="field">
          <span>Stärke</span>
          <select value={pick.id} onChange={(e) => setPick(BOT_LEVELS.find((l) => l.id === Number(e.target.value))!)}>
            {BOT_LEVELS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.elo})
              </option>
            ))}
          </select>
        </label>
        <div className="seg">
          {(['w', 'b'] as Side[]).map((c) => (
            <button key={c} className={color === c ? 'on' : ''} onClick={() => setColor(c)}>
              {c === 'w' ? '♔ Ich spiele Weiß' : '♚ Ich spiele Schwarz'}
            </button>
          ))}
        </div>
        <div className="action-row">
          <Button onClick={onExit}>Abbrechen</Button>
          <Button variant="primary" onClick={() => setLevel(pick)}>
            Los geht’s
          </Button>
        </div>
      </div>
    )
  }
  return <ContinueGame key={`${fen}-${level.id}-${color}`} {...{ fen, fromGameId, fromPly, level, color, onExit }} />
}

function ContinueGame({
  fen,
  fromGameId,
  fromPly,
  level,
  color,
  onExit,
}: {
  fen: string
  fromGameId: string
  fromPly: number
  level: BotLevel
  color: Side
  onExit: () => void
}) {
  const chess = useChessGame(fen)
  const { game, turn, atLatest, result, cursor, moves } = chess
  const [thinking, setThinking] = useState(false)
  const botColor: Side = color === 'w' ? 'b' : 'w'

  useEffect(() => {
    if (!atLatest || result.over || turn !== botColor) return
    let cancelled = false
    setThinking(true)
    const started = Date.now()
    getEngine()
      .bestMove(chess.fen, { skill: level.skill, depth: level.depth, movetime: level.movetime })
      .then(async (uci) => {
        const wait = 350 - (Date.now() - started)
        if (wait > 0) await new Promise((r) => setTimeout(r, wait))
        if (!cancelled && uci && uci !== '(none)') chess.makeMove(uciToMove(uci))
      })
      .finally(() => {
        if (!cancelled) setThinking(false)
      })
    return () => {
      cancelled = true
      setThinking(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chess.fen, atLatest, result.over, turn, botColor])

  const savedId = useRecordBotGame({
    gameKey: fen,
    over: result.over,
    winner: result.over ? result.winner : undefined,
    reason: result.over ? result.reason : undefined,
    startFen: chess.startFen,
    moves,
    playerColor: color,
    botName: `Bot · ${level.name}`,
    playerName: 'Du',
    continuedFrom: { id: fromGameId, ply: fromPly },
  })

  const takeBack = () => {
    if (cursor === 0) return
    chess.undo(moves[cursor - 1]?.color === color ? 1 : Math.min(2, cursor))
  }

  const resultText = result.over
    ? result.winner === null
      ? `Remis · ${result.reason}`
      : result.winner === color
        ? `Gewonnen! · ${result.reason}`
        : `Der Bot gewinnt · ${result.reason}`
    : null

  return (
    <div className="play-layout analysis-layout">
      <div className="board-column">
        <div className="continue-status muted small">
          {thinking ? 'Bot denkt nach…' : turn === color ? 'Du bist am Zug' : ''}
        </div>
        <GameBoard
          game={game}
          lastMove={chess.lastMove}
          orientation={color === 'w' ? 'white' : 'black'}
          playerColor={result.over ? null : color}
          allowPremoves
          onMove={(m) => !!chess.makeMove(m)}
        />
      </div>
      <aside className="side-panel card analysis-panel">
        <div className="panel-header">
          <h2>Weiterspielen</h2>
          <span className="badge">{level.name}</span>
        </div>
        <p className="muted small">Gestartet ab Zug {Math.floor(fromPly / 2) + 1} der analysierten Partie.</p>
        {resultText && (
          <div className="result-banner">
            {resultText}
            {savedId && (
              <div>
                <Link className="link" to={`/analysis/${savedId}`} onClick={onExit}>
                  Diese Partie analysieren →
                </Link>
              </div>
            )}
          </div>
        )}
        <MoveList moves={moves} cursor={cursor} onSelect={chess.goTo} />
        <div className="action-row">
          <Button onClick={takeBack} disabled={cursor === 0}>
            ↶ Zurücknehmen
          </Button>
          <Button variant="primary" onClick={onExit}>
            Zurück zur Analyse
          </Button>
        </div>
      </aside>
    </div>
  )
}
