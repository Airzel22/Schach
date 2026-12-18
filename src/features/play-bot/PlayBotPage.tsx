import { useEffect, useMemo, useRef, useState } from 'react'
import { GameBoard } from '../../components/board/GameBoard'
import { MoveList } from '../../components/board/MoveList'
import { PlayerBar } from '../../components/board/PlayerBar'
import { Button } from '../../components/ui/Button'
import type { BotLevel } from '../../engine/botLevels'
import { getEngine } from '../../engine/stockfish'
import { strengthForElo } from '../../engine/strength'
import { materialInfo } from '../../game/material'
import { uciToMove, useChessGame } from '../../game/useChessGame'
import { AnalyseLink, useRecordBotGame } from '../analysis'
import { AssistantPanel, useAssistant } from '../assistant'
import { useAuth } from '../auth'
import { liveBotElo, recordAdaptiveGame, type AdaptiveState } from './adaptive'
import { ADAPTIVE_ID, BotSetup, type ColorChoice } from './BotSetup'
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
  const [resigned, setResigned] = useState(false)
  /** Ergebnis des adaptiven Bots nach Partieende (alte → neue Wertung). */
  const [adaptiveUpdate, setAdaptiveUpdate] = useState<{ before: number; after: AdaptiveState } | null>(null)
  const recorded = useRef(false)
  const adaptive = settings?.level.id === ADAPTIVE_ID

  const playerColor = settings?.color ?? 'w'
  const botColor = playerColor === 'w' ? 'b' : 'w'
  const assistant = useAssistant(game, assistantOn, {
    playerColor,
    atLatest,
    onTakeBack: () => takeBack(),
  })
  const material = useMemo(() => materialInfo(game), [game])
  const playerAdvantage = playerColor === 'w' ? material.balance : -material.balance
  // Stärke, mit der der Bot gerade spielt (adaptiv: abhängig von Wertung und Spielverlauf)
  const botElo = settings ? (adaptive ? liveBotElo(settings.level.elo, playerAdvantage) : settings.level.elo) : 0
  const gameOver = result.over || resigned
  // Beendete Partie für Analyse & Statistik speichern
  const analysisId = useRecordBotGame({
    gameKey: settings,
    over: gameOver,
    winner: resigned ? (playerColor === 'w' ? 'b' : 'w') : result.over ? result.winner : undefined,
    reason: resigned ? 'Aufgegeben' : result.over ? result.reason : undefined,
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
    if (!settings || !atLatest || gameOver || turn !== botColor || assistant.holdBot) return
    let cancelled = false
    setThinking(true)
    const { skill, depth, movetime, slipChance } = strengthForElo(botElo)
    const started = Date.now()
    const engine = getEngine()
    const pick =
      Math.random() < slipChance
        ? // Schwache Stufen: gelegentlich eine der schwächeren Alternativen statt des Engine-Zugs
          engine.analyse(fen, { multipv: 4, depth: 6 }).then((lines) => {
            const alts = lines.slice(1).filter((l) => l.pv[0] && !(l.mate !== undefined && l.mate < 0))
            return alts.length ? alts[Math.floor(Math.random() * alts.length)].pv[0] : lines[0]?.pv[0]
          })
        : engine.bestMove(fen, { skill, depth, movetime })
    pick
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
    // botElo bewusst nicht als Abhängigkeit: es ändert sich nur durch Züge (fen)
  }, [fen, atLatest, settings, gameOver, turn, botColor, assistant.holdBot])

  // Adaptiver Bot: Ergebnis einmal pro Partie eintragen
  useEffect(() => {
    if (!settings || !adaptive || recorded.current) return
    if (!resigned && !(result.over && atLatest)) return
    const score = resigned ? 0 : result.over && result.winner === null ? 0.5 : result.over && result.winner === playerColor ? 1 : 0
    recorded.current = true
    setAdaptiveUpdate({ before: settings.level.elo, after: recordAdaptiveGame(settings.level.elo, score) })
  }, [settings, adaptive, resigned, result, atLatest, playerColor])

  const start = (level: BotLevel, color: ColorChoice) => {
    const resolved = color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color
    chess.reset()
    setFlipped(false)
    setResigned(false)
    setAdaptiveUpdate(null)
    recorded.current = false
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
        rating={botElo}
        avatar="🤖"
        color={botColor}
        captured={material.captured[botColor]}
        advantage={botColor === 'w' ? material.balance : -material.balance}
        active={turn === botColor && !gameOver}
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
        active={turn === playerColor && !gameOver}
      />
    ),
  }

  const resultText = resigned
    ? 'Du hast aufgegeben'
    : result.over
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
          playerColor={gameOver ? null : playerColor}
          allowPremoves={atLatest}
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
            {adaptiveUpdate && (
              <div className="adaptive-result">
                Dein Niveau: {adaptiveUpdate.before} → <strong>{adaptiveUpdate.after.rating}</strong>{' '}
                <span className={adaptiveUpdate.after.rating >= adaptiveUpdate.before ? 'up' : 'down'}>
                  ({adaptiveUpdate.after.rating >= adaptiveUpdate.before ? '+' : ''}
                  {adaptiveUpdate.after.rating - adaptiveUpdate.before})
                </span>
                <div className="muted">Die nächste Partie spielt der Bot auf {adaptiveUpdate.after.rating}.</div>
              </div>
            )}
          </div>
        )}
        {adaptive && !gameOver && (
          <div className="muted adaptive-hint">
            🎯 Adaptiv: Der Bot spielt gerade auf etwa {botElo} Elo und passt sich deinem Spiel an.
          </div>
        )}
        {!atLatest && !gameOver && (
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
          <Button onClick={takeBack} disabled={cursor === 0 || resigned}>↶ Zurücknehmen</Button>
          {gameOver || moves.length < 2 ? (
            <Button variant="primary" onClick={() => setSettings(null)}>Neue Partie</Button>
          ) : (
            <Button onClick={() => setResigned(true)}>⚑ Aufgeben</Button>
          )}
        </div>
      </aside>
    </div>
  )
}
