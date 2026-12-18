import { Chess, type Move } from 'chess.js'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import type { Arrow } from 'react-chessboard'
import { GameBoard } from '../../components/board/GameBoard'
import { Button } from '../../components/ui/Button'
import { replay } from './analyzeGame'
import { CoachCard, SummaryTable } from './CoachCard'
import { formatLine, pvToSan, toGermanSan } from './coach'
import { ContinuePlay } from './ContinuePlay'
import { evaluatePosition } from './engineEval'
import { EvalBar } from './EvalBar'
import { EvalGraph } from './EvalGraph'
import { ReviewMoveList } from './ReviewMoveList'
import { useSavedGames } from './storage'
import type { PositionEval, Side } from './types'
import { useGameAnalysis } from './useGameAnalysis'
import { CLASS_INFO, formatEval } from './winChance'

const BEST_ARROW = 'rgba(127, 176, 74, 0.9)'
const REFUTE_ARROW = 'rgba(224, 80, 63, 0.85)'
const ENGINE_ARROW = 'rgba(96, 165, 250, 0.8)'

const arrow = (uci: string | undefined, color: string): Arrow[] =>
  uci ? [{ startSquare: uci.slice(0, 2), endSquare: uci.slice(2, 4), color }] : []

export default function AnalysisView() {
  const { id } = useParams()
  const games = useSavedGames()
  const game = games.find((g) => g.id === id)
  const [params] = useSearchParams()
  const { analysis, partialEvals, progress, running } = useGameAnalysis(game)

  const { fens, moves } = useMemo(() => (game ? replay(game.startFen, game.moves) : { fens: [], moves: [] as Move[] }), [game])
  const [cursor, setCursor] = useState(() => Math.min(Number(params.get('ply') ?? 0) || 0, game?.moves.length ?? 0))
  const [variation, setVariation] = useState<Move[] | null>(null)
  const [shownLine, setShownLine] = useState<'best' | 'refutation' | null>(null)
  const [engineArrow, setEngineArrow] = useState(true)
  const [flipped, setFlipped] = useState(false)
  const [continueFrom, setContinueFrom] = useState<string | null>(null)
  const [varEval, setVarEval] = useState<PositionEval | undefined>()

  const n = moves.length
  const go = (ply: number) => {
    setVariation(null)
    setShownLine(null)
    setCursor(Math.max(0, Math.min(n, ply)))
  }

  // Ply aus der URL übernehmen (Links aus der Statistik)
  useEffect(() => {
    const p = params.get('ply')
    if (p !== null) go(Number(p))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, n])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'SELECT') return
      if (e.key === 'ArrowLeft') {
        if (variation?.length) setVariation(variation.slice(0, -1))
        else go(cursor - 1)
      }
      if (e.key === 'ArrowRight' && !variation) go(cursor + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const varFen = variation?.length ? variation[variation.length - 1].after : null
  useEffect(() => {
    setVarEval(undefined)
    if (!varFen) return
    let alive = true
    evaluatePosition(varFen).then((e) => {
      if (alive) setVarEval(e)
    })
    return () => {
      alive = false
    }
  }, [varFen])

  if (!game) {
    return (
      <div className="page">
        <h1>Partie nicht gefunden</h1>
        <p className="muted">
          Vielleicht wurde sie gelöscht. <Link to="/analysis" className="link">Zur Übersicht</Link>
        </p>
      </div>
    )
  }

  const playerColor = game.playerColor
  const orientation = ((playerColor ?? 'w') === 'w') !== flipped ? 'white' : 'black'

  if (continueFrom) {
    const side = new Chess(continueFrom).turn() as Side
    return (
      <ContinuePlay
        fen={continueFrom}
        fromGameId={game.id}
        fromPly={cursor}
        defaultColor={playerColor ?? side}
        onExit={() => setContinueFrom(null)}
      />
    )
  }

  const evals = analysis?.evals ?? partialEvals
  const reviews = analysis?.moves
  const review = cursor > 0 ? reviews?.[cursor - 1] : undefined
  const showBefore = shownLine === 'best' && cursor > 0 && !variation

  // Angezeigte Stellung
  let fen = fens[cursor]
  let lastMove: Move | undefined = moves[cursor - 1]
  let arrows: Arrow[] = []
  let evaluation = evals[cursor]
  if (variation?.length) {
    fen = varFen!
    lastMove = variation[variation.length - 1]
    evaluation = varEval
    if (engineArrow) arrows = arrow(varEval?.pv[0], ENGINE_ARROW)
  } else if (variation) {
    if (engineArrow) arrows = arrow(evals[cursor]?.pv[0], ENGINE_ARROW)
  } else if (showBefore) {
    fen = fens[cursor - 1]
    lastMove = moves[cursor - 2]
    evaluation = evals[cursor - 1]
    arrows = arrow(evals[cursor - 1]?.pv[0], BEST_ARROW)
  } else if (shownLine === 'refutation') {
    arrows = arrow(evals[cursor]?.pv[0], REFUTE_ARROW)
  } else if (engineArrow) {
    arrows = arrow(evals[cursor]?.pv[0], ENGINE_ARROW)
  }
  const board = new Chess(fen)

  const onMove = (m: { from: string; to: string; promotion?: string }) => {
    const probe = new Chess(fen)
    let mv: Move
    try {
      mv = probe.move(m)
    } catch {
      return false
    }
    setShownLine(null)
    if (!variation && !showBefore && moves[cursor]?.san === mv.san) {
      setCursor(cursor + 1)
      return true
    }
    if (showBefore) {
      // Zug ab der Stellung vor dem besprochenen Zug: dort eine eigene Variante beginnen
      if (moves[cursor - 1]?.san !== mv.san) {
        setCursor(cursor - 1)
        setVariation([mv])
      }
      return true
    }
    setVariation([...(variation ?? []), mv])
    return true
  }

  const overlay =
    review && !variation && !showBefore
      ? (square: string) =>
          square === review.uci.slice(2, 4) ? (
            <span className="sq-badge" style={{ background: CLASS_INFO[review.classification].color }}>
              {CLASS_INFO[review.classification].icon}
            </span>
          ) : null
      : undefined

  const names = game.names
  const startFenParts = game.startFen.split(' ')
  const opening = game.opening

  return (
    <div className="play-layout analysis-layout">
      <div className="board-column">
        <div className="board-with-bar">
          <EvalBar evaluation={evaluation} orientation={orientation} />
          <div className="board-holder">
            <GameBoard
              game={board}
              lastMove={lastMove}
              orientation={orientation}
              playerColor="both"
              onMove={onMove}
              arrows={arrows}
              renderSquareOverlay={overlay}
            />
          </div>
        </div>
        <EvalGraph evals={evals} reviews={reviews} total={n + 1} cursor={cursor} onSelect={go} />
      </div>

      <aside className="side-panel card analysis-panel">
        <div className="panel-header">
          <h2>Analyse</h2>
          <Link to="/analysis" className="link small">
            Alle Partien
          </Link>
        </div>
        <div className="game-meta">
          <div>
            <strong>{names.w}</strong> – <strong>{names.b}</strong> <span className="badge">{game.result.replace('1/2', '½')}</span>
          </div>
          {opening && (
            <div className="muted small">
              {opening.eco ? `${opening.eco} · ` : ''}
              {opening.name}
              {opening.trainerId && (
                <>
                  {' · '}
                  <Link className="link" to={`/learn/openings/${opening.trainerId}`}>
                    im Trainer üben
                  </Link>
                </>
              )}
            </div>
          )}
        </div>

        {running && (
          <div className="progress">
            <div className="progress-bar" style={{ width: `${Math.round(progress * 100)}%` }} />
            <span>Stockfish analysiert… {Math.round(progress * 100)} %</span>
          </div>
        )}

        {variation ? (
          <div className="coach-card variation-card">
            <div className="coach-head">
              <span className="coach-avatar">🧪</span>
              <strong>Eigene Variante</strong>
              <span className="coach-eval">{formatEval(variation.length ? varEval : evals[cursor])}</span>
            </div>
            <p className="coach-text">
              {variation.length
                ? formatLine(fens[cursor], variation.map((m) => m.san))
                : 'Zieh auf dem Brett, um eine eigene Idee auszuprobieren.'}
            </p>
            {varEval && varEval.pv.length > 0 && variation.length > 0 && (
              <p className="muted small">Engine-Idee: {formatLine(varFen!, pvToSan(varFen!, varEval.pv, 5))}</p>
            )}
            <div className="coach-actions">
              <button className="chip" onClick={() => go(cursor)}>
                ✕ Zurück zur Partie
              </button>
            </div>
          </div>
        ) : (
          <CoachCard
            review={review}
            fenBefore={cursor > 0 ? fens[cursor - 1] : undefined}
            analysis={analysis}
            evaluation={evals[cursor]}
            cursor={cursor}
            shownLine={shownLine}
            onShowLine={setShownLine}
          />
        )}

        {cursor === 0 && analysis && !variation && <SummaryTable analysis={analysis} names={names} />}

        <ReviewMoveList
          sans={game.moves}
          reviews={reviews}
          cursor={variation ? -1 : cursor}
          onSelect={go}
          firstMoveNumber={Number(startFenParts[5] ?? 1)}
          blackStarts={startFenParts[1] === 'b'}
        />

        <div className="nav-row">
          <Button variant="ghost" title="Zum Anfang" onClick={() => go(0)}>⏮</Button>
          <Button variant="ghost" title="Zurück (←)" onClick={() => (variation?.length ? setVariation(variation.slice(0, -1)) : go(cursor - 1))}>◀</Button>
          <Button variant="ghost" title="Vor (→)" onClick={() => go(cursor + 1)}>▶</Button>
          <Button variant="ghost" title="Zum Ende" onClick={() => go(n)}>⏭</Button>
          <Button variant="ghost" title="Brett drehen" onClick={() => setFlipped((f) => !f)}>⟲</Button>
        </div>

        <div className="analysis-tools">
          <label className="toggle small-toggle">
            <input type="checkbox" checked={engineArrow} onChange={(e) => setEngineArrow(e.target.checked)} />
            <span className="toggle-track" />
            <span>Engine-Pfeil</span>
          </label>
          {analysis && analysis.keyMoments.length > 0 && (
            <div className="key-moments">
              <span className="muted small">Schlüsselmomente:</span>
              {analysis.keyMoments.map((p) => (
                <button key={p} className="chip" onClick={() => go(p + 1)}>
                  {Math.floor(p / 2) + 1}
                  {p % 2 === 0 ? '.' : '…'} {toGermanSan(game.moves[p])}
                </button>
              ))}
            </div>
          )}
        </div>

        <Button variant="primary" onClick={() => setContinueFrom(fen)} disabled={board.isGameOver()}>
          ▶ Ab hier gegen den Bot weiterspielen
        </Button>
      </aside>
    </div>
  )
}
