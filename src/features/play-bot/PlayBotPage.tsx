import { useEffect, useMemo, useState } from 'react'
import { GameBoard } from '../../components/board/GameBoard'
import { MoveList } from '../../components/board/MoveList'
import { PlayerBar } from '../../components/board/PlayerBar'
import { Button } from '../../components/ui/Button'
import type { BotLevel } from '../../engine/botLevels'
import { getEngine } from '../../engine/stockfish'
import { materialInfo } from '../../game/material'
import { uciToMove, useChessGame } from '../../game/useChessGame'
import { AnalyseLink, useRecordBotGame } from '../analysis'
import { AssistantPanel, useAssistant } from '../assistant'
import { useAuth } from '../auth'
import { BotSetup, type ColorChoice } from './BotSetup'
import './play-bot.css'

interface Settings {
  level: BotLevel
  color: 'w' | 'b'
}

export default function PlayBotPage() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const chess = useChessGame()
  const { game, fen, turn, atLatest, result, cursor, moves } = chess
  const [thinking, setThinking] = useState(false)
  const [flipped, setFlipped] = useState(false)
  const [assistantOn, setAssistantOn] = useState(false)
  const { user } = useAuth()

  const playerColor = settings?.color ?? 'w'
  const botColor = playerColor === 'w' ? 'b' : 'w'
  const assistant = useAssistant(game, assistantOn, {
    playerColor,
    atLatest,
    onTakeBack: () => takeBack(),
  })
  const material = useMemo(() => materialInfo(game), [game])
  // Beendete Partie für Analyse & Statistik speichern
  const analysisId = useRecordBotGame({
    gameKey: settings,
    over: result.over,
    winner: result.over ? result.winner : undefined,
    reason: result.over ? result.reason : undefined,
    startFen: chess.startFen,
    moves,
    playerColor,
    botName: `Bot · ${settings?.level.name ?? ''}`,
    playerName: user?.displayName ?? 'Du',
  })

  // Engine schon beim Öffnen der Seite laden
  useEffect(() => {
    getEngine()
  }, [])

  // Bot zieht, wenn er am Zug ist und wir an der aktuellsten Stellung sind
  useEffect(() => {
    if (!settings || !atLatest || result.over || turn !== botColor || assistant.holdBot) return
    let cancelled = false
    setThinking(true)
    const { skill, depth, movetime } = settings.level
    const started = Date.now()
    getEngine()
      .bestMove(fen, { skill, depth, movetime })
      .then(async (uci) => {
        // kurze Mindestpause, damit Bot-Züge nicht "teleportieren"
        const wait = 350 - (Date.now() - started)
        if (wait > 0) await new Promise((r) => setTimeout(r, wait))
        if (!cancelled && uci && uci !== '(none)') chess.makeMove(uciToMove(uci))
      })
      .finally(() => !cancelled && setThinking(false))
    return () => {
      cancelled = true
      setThinking(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, atLatest, settings, result.over, turn, botColor, assistant.holdBot])

  const start = (level: BotLevel, color: ColorChoice) => {
    const resolved = color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color
    chess.reset()
    setFlipped(false)
    setSettings({ level, color: resolved })
  }

  /** Zurücknehmen: bis zum letzten eigenen Zug, sodass man wieder selbst am Zug ist. */
  const takeBack = () => {
    if (cursor === 0) return
    const lastPlyByMe = moves[cursor - 1]?.color === playerColor
    chess.undo(lastPlyByMe ? 1 : Math.min(2, cursor))
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') chess.goTo(cursor - 1)
      if (e.key === 'ArrowRight') chess.goTo(cursor + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [chess, cursor])

  if (!settings) return <BotSetup onStart={start} />

  const orientation = (playerColor === 'w') !== flipped ? 'white' : 'black'
  const top = orientation === 'white' ? 'b' : 'w'
  const bars = {
    [botColor]: (
      <PlayerBar
        name={`Bot · ${settings.level.name}`}
        rating={settings.level.elo}
        avatar="🤖"
        color={botColor}
        captured={material.captured[botColor]}
        advantage={botColor === 'w' ? material.balance : -material.balance}
        active={turn === botColor && !result.over}
        thinking={thinking}
      />
    ),
    [playerColor]: (
      <PlayerBar
        name={user?.displayName ?? 'Du'}
        avatar={user?.displayName?.[0] ?? '♙'}
        color={playerColor}
        captured={material.captured[playerColor]}
        advantage={playerColor === 'w' ? material.balance : -material.balance}
        active={turn === playerColor && !result.over}
      />
    ),
  }

  const resultText = result.over
    ? result.winner === null
      ? `Remis · ${result.reason}`
      : result.winner === playerColor
        ? `Du hast gewonnen! · ${result.reason}`
        : `Der Bot hat gewonnen · ${result.reason}`
    : null

  return (
    <div className="play-layout">
      <div className="board-column">
        {bars[top]}
        <GameBoard
          game={game}
          lastMove={chess.lastMove}
          orientation={orientation}
          playerColor={result.over ? null : playerColor}
          onMove={(m) => !!chess.makeMove(m)}
          squareStyles={assistant.squareStyles}
          arrows={assistant.arrows}
          renderSquareOverlay={assistant.renderSquareOverlay}
        />
        {bars[top === 'w' ? 'b' : 'w']}
      </div>

      <aside className="side-panel card">
        <div className="panel-header">
          <h2>Gegen den Bot</h2>
          <span className="badge">{settings.level.name}</span>
        </div>

        {resultText && (
          <div className="result-banner">
            {resultText}
            <AnalyseLink id={analysisId} />
          </div>
        )}
        {!atLatest && !result.over && (
          <div className="info-banner">
            Du schaust dir eine frühere Stellung an. Ziehst du hier, spielst du ab dieser Stellung neu weiter.
          </div>
        )}

        <MoveList moves={moves} cursor={cursor} onSelect={chess.goTo} />

        <div className="nav-row">
          <Button variant="ghost" title="Zum Anfang" onClick={() => chess.goTo(0)}>⏮</Button>
          <Button variant="ghost" title="Zurück (←)" onClick={() => chess.goTo(cursor - 1)}>◀</Button>
          <Button variant="ghost" title="Vor (→)" onClick={() => chess.goTo(cursor + 1)}>▶</Button>
          <Button variant="ghost" title="Zum Ende" onClick={() => chess.goTo(moves.length)}>⏭</Button>
          <Button variant="ghost" title="Brett drehen" onClick={() => setFlipped((f) => !f)}>⟲</Button>
        </div>

        <label className="toggle">
          <input type="checkbox" checked={assistantOn} onChange={(e) => setAssistantOn(e.target.checked)} />
          <span className="toggle-track" />
          <span>Hilfsmodus</span>
        </label>
        {assistantOn && <AssistantPanel hints={assistant.hints} evaluation={assistant.evaluation} analysing={assistant.analysing} />}

        <div className="action-row">
          <Button onClick={takeBack} disabled={cursor === 0}>↶ Zurücknehmen</Button>
          <Button variant="primary" onClick={() => setSettings(null)}>Neue Partie</Button>
        </div>
      </aside>
    </div>
  )
}
