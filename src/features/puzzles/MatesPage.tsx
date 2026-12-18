import { useEffect, useMemo, useState } from 'react'
import type { Arrow } from 'react-chessboard'
import { Link, Navigate, Route, Routes, useParams } from 'react-router-dom'
import { GameBoard } from '../../components/board/GameBoard'
import { MoveList } from '../../components/board/MoveList'
import { Button } from '../../components/ui/Button'
import { getEngine } from '../../engine/stockfish'
import { uciToMove, useChessGame } from '../../game/useChessGame'
import { BASIC_MATES, randomBasicMate, starsFor, type BasicMate } from './basicMates'
import { loadMates } from './data'
import { parsePuzzle, type Puzzle } from './logic'
import { PuzzleBoard } from './PuzzleBoard'
import { markMateSolved, recordBasicMate, usePuzzleState } from './store'
import '../play-bot/play-bot.css'
import './puzzles.css'

type MateKey = 'mateIn1' | 'mateIn2' | 'mateIn3'
const SERIES: { n: 1 | 2 | 3; key: MateKey; title: string; text: string }[] = [
  { n: 1, key: 'mateIn1', title: 'Matt in 1', text: 'Erkenne das Matt mit einem einzigen Zug.' },
  { n: 2, key: 'mateIn2', title: 'Matt in 2', text: 'Erst vorbereiten (oft mit Opfer), dann mattsetzen.' },
  { n: 3, key: 'mateIn3', title: 'Matt in 3', text: 'Längere Kombinationen mit erzwungenen Antworten.' },
]

/** Mattübungen: /train/mates, Matt-in-N-Serien /in/:n, Grundmatts /basic/:id */
export default function MatesPage() {
  useEffect(() => {
    getEngine()
  }, [])
  return (
    <Routes>
      <Route index element={<MatesHub />} />
      <Route path="in/:n" element={<MateSeries />} />
      <Route path="basic/:id" element={<BasicMatePlay />} />
    </Routes>
  )
}

function useMateLists() {
  const [lists, setLists] = useState<Record<MateKey, Puzzle[]> | null>(null)
  useEffect(() => {
    loadMates().then(setLists)
  }, [])
  return lists
}

const Stars = ({ n }: { n: number }) => (
  <span className="pz-stars" aria-label={`${n} von 3 Sternen`}>
    {[1, 2, 3].map((i) => (
      <span key={i} className={i <= n ? 'on' : ''}>
        ★
      </span>
    ))}
  </span>
)

function MatesHub() {
  const st = usePuzzleState()
  const lists = useMateLists()
  const solved = useMemo(() => new Set(st.mates), [st.mates])
  return (
    <div className="page">
      <header className="op-hero">
        <h1>♛ Mattübungen</h1>
        <p className="muted">
          Mattbilder erkennen und die Grundmatts sicher beherrschen. Die Aufgaben werden von leicht nach schwer immer
          kniffliger.
        </p>
      </header>

      <section className="pz-section">
        <h2>Matt in 1, 2, 3</h2>
        <div className="home-grid">
          {SERIES.map((s) => {
            const list = lists?.[s.key] ?? []
            const done = list.filter((p) => solved.has(p.i)).length
            return (
              <Link key={s.n} to={`in/${s.n}`} className="home-card card">
                <span className="home-icon">{'♛'.repeat(s.n)}</span>
                <h2>{s.title}</h2>
                <p className="muted">{s.text}</p>
                <div className="progress">
                  <div className="progress-fill" style={{ width: `${list.length ? (done / list.length) * 100 : 0}%` }} />
                </div>
                <span className="muted small">
                  {done} / {list.length || '…'} gelöst
                </span>
              </Link>
            )
          })}
        </div>
      </section>

      <section className="pz-section">
        <h2>Grundmatts gegen Stockfish</h2>
        <p className="muted small">Du hast nur noch wenige Figuren, der Gegner nur den König. Stockfish verteidigt perfekt, schaffst du das Matt?</p>
        <div className="home-grid">
          {BASIC_MATES.map((m) => {
            const rec = st.basic[m.id]
            return (
              <Link key={m.id} to={`basic/${m.id}`} className="home-card card">
                <div className="pz-basic-top">
                  <span className="badge">{m.level}</span>
                  <Stars n={rec?.stars ?? 0} />
                </div>
                <h2>{m.title}</h2>
                <p className="muted">{m.idea}</p>
                <span className="muted small">{rec ? `Bestes Matt: ${rec.best} Züge · ${rec.wins}× geschafft` : 'Noch nicht geschafft'}</span>
              </Link>
            )
          })}
        </div>
      </section>
    </div>
  )
}

function MateSeries() {
  const { n = '1' } = useParams()
  const series = SERIES.find((s) => String(s.n) === n) ?? SERIES[0]
  const lists = useMateLists()
  const st = usePuzzleState()
  const [index, setIndex] = useState<number | null>(null)
  const list = lists?.[series.key]

  // Mit der ersten ungelösten Aufgabe beginnen
  useEffect(() => {
    if (!list || index !== null) return
    const solved = new Set(st.mates)
    const first = list.findIndex((p) => !solved.has(p.i))
    setIndex(first === -1 ? 0 : first)
  }, [list, index, st.mates])

  if (!list || index === null) return <div className="page muted">Aufgaben werden geladen…</div>
  const puzzle = parsePuzzle(list[index])
  const isSolved = st.mates.includes(puzzle.id)
  const done = list.filter((p) => st.mates.includes(p.i)).length

  return (
    <PuzzleBoard
      key={puzzle.id}
      puzzle={puzzle}
      onResult={(ok) => ok && markMateSolved(puzzle.id)}
      title={
        <div className="pz-series-head">
          <Link to="/train/mates" className="muted small">
            ← Mattübungen
          </Link>
          <h2>
            {series.title} · Aufgabe {index + 1}/{list.length} {isSolved && '✅'}
          </h2>
          <div className="progress">
            <div className="progress-fill" style={{ width: `${(done / list.length) * 100}%` }} />
          </div>
        </div>
      }
      info={
        <div className="pz-rating-line">
          <Button variant="ghost" onClick={() => setIndex(Math.max(0, index - 1))} disabled={index === 0}>
            ← Vorherige
          </Button>
          <span className="muted small">Schwierigkeit {puzzle.rating}</span>
          <Button variant="ghost" onClick={() => setIndex((index + 1) % list.length)}>
            Überspringen →
          </Button>
        </div>
      }
      onNext={() => setIndex((index + 1) % list.length)}
      nextLabel="Nächste Aufgabe"
    />
  )
}

function BasicMatePlay() {
  const { id } = useParams()
  const def = BASIC_MATES.find((m) => m.id === id)
  if (!def) return <Navigate to="/train/mates" replace />
  return <BasicMateBoard key={def.id} def={def} />
}

function BasicMateBoard({ def }: { def: BasicMate }) {
  const [startFen, setStartFen] = useState(() => randomBasicMate(def))
  const chess = useChessGame(startFen)
  const { game, fen, turn, moves, cursor, atLatest, lastMove, result } = chess
  const [optimal, setOptimal] = useState<number | null | undefined>(undefined)
  const [thinking, setThinking] = useState(false)
  const [hint, setHint] = useState<{ fen: string; arrow: Arrow } | null>(null)
  const [helped, setHelped] = useState(false)
  const [recorded, setRecorded] = useState(false)
  const st = usePuzzleState()

  const whiteMoves = moves.filter((m) => m.color === 'w').length
  const halfmoveClock = Number(fen.split(' ')[4] ?? 0)

  // Optimum für die Startstellung berechnen
  useEffect(() => {
    let cancelled = false
    setOptimal(undefined)
    getEngine()
      .analyse(startFen, { multipv: 1, depth: 30, movetime: 2500 })
      .then(([line]) => {
        if (!cancelled) setOptimal(line?.mate && line.mate > 0 ? line.mate : null)
      })
    return () => {
      cancelled = true
    }
  }, [startFen])

  // Stockfish verteidigt mit Schwarz
  useEffect(() => {
    if (turn !== 'b' || !atLatest || result.over) return
    let cancelled = false
    setThinking(true)
    const started = Date.now()
    getEngine()
      .bestMove(fen, { skill: 20, depth: 22, movetime: 900 })
      .then(async (uci) => {
        const wait = 350 - (Date.now() - started)
        if (wait > 0) await new Promise((r) => setTimeout(r, wait))
        if (!cancelled && uci && uci !== '(none)') chess.makeMove(uciToMove(uci))
      })
      .finally(() => !cancelled && setThinking(false))
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, atLatest, result.over])

  const won = result.over && result.winner === 'w'
  const stars = won ? starsFor(whiteMoves, optimal ?? null, def.maxMoves) : 0

  useEffect(() => {
    if (won && !recorded && !helped) {
      recordBasicMate(def.id, whiteMoves, stars)
      setRecorded(true)
    }
  }, [won, recorded, helped, def.id, whiteMoves, stars])

  const newPosition = (same = false) => {
    const next = same ? startFen : randomBasicMate(def)
    setStartFen(next)
    chess.reset(next)
    setHint(null)
    setHelped(false)
    setRecorded(false)
  }

  const askHint = async () => {
    const at = fen
    const [line] = await getEngine().analyse(at, { multipv: 1, depth: 18, movetime: 800 })
    const best = line?.pv[0]
    setHelped(true)
    if (best) setHint({ fen: at, arrow: { startSquare: best.slice(0, 2), endSquare: best.slice(2, 4), color: 'rgba(96, 165, 250, 0.9)' } })
  }

  const takeBack = () => {
    chess.undo(turn === 'w' ? 2 : 1)
    setHelped(true)
    setHint(null)
  }

  let banner: string | null = null
  if (result.over) {
    if (won) banner = `Matt in ${whiteMoves} Zügen! ${optimal ? `(Ziel: ${optimal})` : ''}`
    else if (game.isStalemate()) banner = 'Patt! Der König hat kein Feld mehr, steht aber nicht im Schach. Remis.'
    else if (game.isInsufficientMaterial()) banner = 'Figur verloren, jetzt ist kein Matt mehr möglich.'
    else banner = `Remis: ${result.reason}`
  }

  const record = st.basic[def.id]

  return (
    <div className="play-layout">
      <div className="board-column">
        <div className="pz-turn">
          <span className="side-dot side-w" /> Du spielst Weiß {thinking && <span className="thinking">Stockfish denkt nach…</span>}
        </div>
        <GameBoard
          game={game}
          lastMove={lastMove}
          playerColor={!result.over && atLatest && !thinking ? 'w' : null}
          onMove={(m) => {
            setHint(null)
            return !!chess.makeMove(m)
          }}
          arrows={hint && hint.fen === fen ? [hint.arrow] : undefined}
        />
      </div>
      <aside className="side-panel card pz-panel">
        <div>
          <Link to="/train/mates" className="muted small">
            ← Mattübungen
          </Link>
          <div className="panel-header">
            <h2>{def.title}</h2>
            <span className="badge">{def.level}</span>
          </div>
        </div>
        <p className="small pz-idea">{def.idea}</p>
        <ol className="pz-steps small muted">
          {def.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <div className="pz-counter">
          <div>
            <span className="muted small">Deine Züge</span>
            <strong>{whiteMoves}</strong>
          </div>
          <div>
            <span className="muted small" title="Stockfish-Schätzung bei bester Verteidigung">Ziel</span>
            <strong>{optimal === undefined ? '…' : optimal === null ? `≤ ${def.maxMoves}` : optimal}</strong>
          </div>
          <div>
            <span className="muted small">50-Züge-Regel</span>
            <strong>{Math.max(0, 50 - Math.floor(halfmoveClock / 2))}</strong>
          </div>
        </div>
        {banner && (
          <div className={won ? 'result-banner' : 'pz-status pz-bad'}>
            {banner}
            {won && (
              <div>
                <Stars n={stars} />
                {helped && <div className="muted small">Mit Hinweis oder Zurücknehmen, zählt nicht für den Rekord.</div>}
              </div>
            )}
          </div>
        )}
        {record && <span className="muted small">Dein Rekord: {record.best} Züge</span>}
        <MoveList moves={moves} cursor={cursor} onSelect={chess.goTo} />
        <div className="action-row">
          {!result.over ? (
            <>
              <Button onClick={askHint} disabled={turn !== 'w' || thinking}>
                💡 Hinweis
              </Button>
              <Button onClick={takeBack} disabled={moves.length === 0 || thinking}>
                ↶ Zurück
              </Button>
            </>
          ) : (
            <>
              <Button onClick={() => newPosition(true)}>↺ Nochmal</Button>
              <Button variant="primary" onClick={() => newPosition()}>
                Neue Stellung →
              </Button>
            </>
          )}
        </div>
        {!result.over && (
          <Button variant="ghost" onClick={() => newPosition()}>
            🎲 Andere Startstellung
          </Button>
        )}
      </aside>
    </div>
  )
}
