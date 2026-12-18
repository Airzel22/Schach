import { Chess, type Move } from 'chess.js'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import type { Arrow } from 'react-chessboard'
import { Button } from '../../components/ui/Button'
import { NotationBoard } from './NotationBoard'
import { ANNOTATIONS, FILES, PIECES, SYMBOLS, describeMove, toGerman } from './notation'

type Tab = 'squares' | 'pieces' | 'symbols' | 'game'
const TABS: { id: Tab; label: string }[] = [
  { id: 'squares', label: '1. Felder' },
  { id: 'pieces', label: '2. Figuren' },
  { id: 'symbols', label: '3. Zeichen' },
  { id: 'game', label: '4. Partie lesen' },
]

const START = new Chess().fen()
const HL = 'rgba(232, 163, 61, 0.55)'
const HL_SOFT = 'rgba(232, 163, 61, 0.22)'
const ARROW = 'rgba(232, 163, 61, 0.9)'

/** Beispielstellungen für die Sonderzeichen: Züge bis zur Stellung + der Beispielzug (englische SAN). */
const SYMBOL_EXAMPLES: Record<string, { setup: string[] | string; move: string }> = {
  x: { setup: ['e4', 'e5', 'Nf3', 'f6'], move: 'Nxe5' },
  '+': { setup: ['e4', 'd6'], move: 'Bb5+' },
  '#': { setup: ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6'], move: 'Qxf7#' },
  'O-O': { setup: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'], move: 'O-O' },
  'O-O-O': { setup: ['d4', 'd5', 'Nc3', 'Nc6', 'Bf4', 'Bf5', 'Qd2', 'Qd7'], move: 'O-O-O' },
  '=': { setup: '8/4P3/8/8/8/2k5/8/4K3 w - - 0 1', move: 'e8=Q' },
  'exd6 e.p.': { setup: ['e4', 'Nf6', 'e5', 'd5'], move: 'exd6' },
  Sbd2: { setup: ['d4', 'd5', 'Nf3', 'Nf6', 'e3', 'e6'], move: 'Nbd2' },
}

/** Italienische Partie mit Schlagen, Schach, Eindeutigkeit (Sbxd2, Sce7) und Rochade. */
const SAMPLE_GAME = ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb4+', 'Bd2', 'Bxd2+', 'Nbxd2', 'd5', 'exd5', 'Nxd5', 'Qb3', 'Nce7', 'O-O', 'O-O']

const PIECE_TYPES = ['k', 'q', 'r', 'b', 'n', 'p'] as const

export default function Basics() {
  const [tab, setTab] = useState<Tab>('squares')
  const [hover, setHover] = useState<string | null>(null)
  const [labels, setLabels] = useState(false)
  const [flipped, setFlipped] = useState(false)
  const [piece, setPiece] = useState<number | null>(null)
  const [symbol, setSymbol] = useState<string>('x')
  const [played, setPlayed] = useState(false)
  const [ply, setPly] = useState(0)

  // ---------- Zeichen-Beispiel ----------
  const example = useMemo(() => {
    const ex = SYMBOL_EXAMPLES[symbol]
    const c = typeof ex.setup === 'string' ? new Chess(ex.setup) : new Chess()
    if (Array.isArray(ex.setup)) ex.setup.forEach((m) => c.move(m))
    const before = c.fen()
    const mv = c.move(ex.move)
    return { before, move: mv }
  }, [symbol])

  // ---------- Beispielpartie ----------
  const gameMoves: Move[] = useMemo(() => {
    const c = new Chess()
    return SAMPLE_GAME.map((m) => c.move(m))
  }, [])

  useEffect(() => {
    if (tab !== 'game') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setPly((p) => Math.min(gameMoves.length, p + 1))
      if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [tab, gameMoves.length])

  // ---------- Brett je nach Lektion ----------
  let fen: string | undefined
  let styles: Record<string, CSSProperties> = {}
  let arrows: Arrow[] = []
  if (tab === 'squares' && hover) {
    // Linie und Reihe des Feldes leicht einfärben, das Feld selbst kräftig: e6 = e-Linie × 6. Reihe
    for (let i = 1; i <= 8; i++) styles[hover[0] + i] = { background: HL_SOFT }
    for (const f of FILES) styles[f + hover[1]] = { background: HL_SOFT }
    styles[hover] = { background: HL }
  }
  if (tab === 'pieces') {
    fen = START
    if (piece !== null) {
      const c = new Chess()
      for (const sq of c.board().flat()) if (sq && sq.type === PIECE_TYPES[piece]) styles[sq.square] = { background: HL }
    }
  }
  if (tab === 'symbols') {
    fen = played ? example.move.after : example.before
    if (played) styles = { [example.move.from]: { background: HL_SOFT }, [example.move.to]: { background: HL } }
    else arrows = [{ startSquare: example.move.from, endSquare: example.move.to, color: ARROW }]
  }
  if (tab === 'game') {
    fen = ply === 0 ? START : gameMoves[ply - 1].after
    if (ply > 0) styles = { [gameMoves[ply - 1].from]: { background: HL_SOFT }, [gameMoves[ply - 1].to]: { background: HL } }
  }

  const pieceSquares = (i: number) =>
    new Chess()
      .board()
      .flat()
      .filter((s) => s && s.type === PIECE_TYPES[i] && s.color === 'w')
      .map((s) => s!.square)

  return (
    <div className="play-layout nt-basics">
      <div className="board-column">
        <div className="nt-prompt">
          {tab === 'squares' ? (
            hover ? (
              <span>
                Feld <b className="nt-big">{hover}</b> = {hover[0]}-Linie × {hover[1]}. Reihe
              </span>
            ) : (
              <span className="muted">Fahr mit der Maus übers Brett (oder tipp ein Feld an)</span>
            )
          ) : tab === 'symbols' ? (
            <span>
              Beispiel: <b className="nt-big">{toGerman(example.move.san)}</b>
            </span>
          ) : tab === 'game' ? (
            <span>{ply === 0 ? 'Startstellung' : <><b className="nt-big">{moveLabel(gameMoves, ply - 1)}</b></>}</span>
          ) : (
            <span>Die Grundstellung</span>
          )}
        </div>
        <NotationBoard
          fen={fen}
          orientation={flipped ? 'black' : 'white'}
          showLabels={tab === 'squares' && labels}
          squareStyles={styles}
          arrows={arrows}
          onHover={tab === 'squares' ? setHover : undefined}
          onSquareClick={tab === 'squares' ? setHover : undefined}
        />
      </div>

      <aside className="side-panel card">
        <div className="panel-header">
          <h2>📘 Grundlagen</h2>
          <Link to="/learn/notation" className="btn btn-ghost">
            ← Übersicht
          </Link>
        </div>
        <div className="op-lines">
          {TABS.map((t) => (
            <button key={t.id} className={`chip ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'squares' && (
          <div className="nt-lesson">
            <p>
              Jedes Feld hat einen Namen aus <b>Buchstabe + Zahl</b>.
            </p>
            <ul>
              <li>
                <b>Linien</b> (senkrecht) heißen <b>a bis h</b> – von links nach rechts, aus Sicht von Weiß.
              </li>
              <li>
                <b>Reihen</b> (waagerecht) heißen <b>1 bis 8</b> – Weiß startet auf 1 und 2, Schwarz auf 7 und 8.
              </li>
              <li>
                <b>e6</b> ist also dort, wo sich die e-Linie und die 6. Reihe kreuzen.
              </li>
            </ul>
            <div className="explain">
              <p>
                <span className="accent">Merkhilfe:</span> Die Dame startet auf ihrer Farbe – weiße Dame auf d1 (helles Feld), schwarze auf
                d8 (dunkles Feld). Das Feld unten rechts (h1) ist immer hell.
              </p>
            </div>
            <label className="nt-toggle">
              <input type="checkbox" checked={labels} onChange={(e) => setLabels(e.target.checked)} />
              Alle Feldnamen anzeigen
            </label>
            <label className="nt-toggle">
              <input type="checkbox" checked={flipped} onChange={(e) => setFlipped(e.target.checked)} />
              Brett aus Sicht von Schwarz (dann steht h1 oben links!)
            </label>
            <Link to="/learn/notation/find" className="btn btn-primary">
              🎯 Jetzt Felder finden üben
            </Link>
          </div>
        )}

        {tab === 'pieces' && (
          <div className="nt-lesson">
            <p>Jede Figur hat einen Großbuchstaben. Danach kommt das Zielfeld.</p>
            <table className="nt-table">
              <thead>
                <tr>
                  <th />
                  <th>Figur</th>
                  <th>Deutsch</th>
                  <th>Englisch</th>
                </tr>
              </thead>
              <tbody>
                {PIECES.map((p, i) => (
                  <tr key={p.name} className={piece === i ? 'active' : ''} onClick={() => setPiece(piece === i ? null : i)}>
                    <td className="nt-glyph">{p.white}</td>
                    <td>{p.name}</td>
                    <td>
                      <b className="accent">{p.de}</b>
                    </td>
                    <td className="muted">{p.en}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="explain">
              {piece === null ? (
                <p className="muted">Klick auf eine Figur, um zu sehen, wo sie am Anfang steht.</p>
              ) : (
                <>
                  <p>{PIECES[piece].note}</p>
                  <p className="small muted">Weiß startet mit: {pieceSquares(piece).map((s) => (PIECES[piece].de === '–' ? s : PIECES[piece].de + s)).join(', ')}</p>
                </>
              )}
            </div>
            <p className="small muted">
              <b>Sc6</b> heißt also: Springer zieht nach c6. <b>e4</b> heißt: Bauer zieht nach e4. Auf dieser Seite nutzen wir die deutschen
              Kürzel; in englischen Büchern und Apps steht stattdessen z. B. Nc6.
            </p>
          </div>
        )}

        {tab === 'symbols' && (
          <div className="nt-lesson">
            <div className="nt-symbols">
              {SYMBOLS.map((s) => (
                <button
                  key={s.sym}
                  className={`nt-symbol ${symbol === s.sym ? 'active' : ''}`}
                  onClick={() => {
                    setSymbol(s.sym)
                    setPlayed(false)
                  }}
                >
                  <code>{s.sym === 'exd6 e.p.' ? 'e.p.' : s.sym === 'Sbd2' ? 'Sbd2' : s.sym}</code>
                  <span>{s.name}</span>
                </button>
              ))}
            </div>
            <div className="explain">
              <p className="explain-move">
                <b>{toGerman(example.move.san)}</b>
              </p>
              <p>{SYMBOLS.find((s) => s.sym === symbol)?.text}</p>
              <p className="small muted">{describeMove(example.move)}</p>
            </div>
            <Button variant="secondary" onClick={() => setPlayed(!played)}>
              {played ? '↺ Stellung davor' : '▶ Zug ausführen'}
            </Button>
            <h3>Bewertungszeichen</h3>
            <div className="nt-annotations">
              {ANNOTATIONS.map((a) => (
                <span key={a.sym}>
                  <code>{a.sym}</code> {a.text}
                </span>
              ))}
            </div>
          </div>
        )}

        {tab === 'game' && (
          <div className="nt-lesson">
            <p className="small muted">
              Eine Partie wird als Zugnummer + Zug von Weiß + Zug von Schwarz aufgeschrieben. Klick dich durch (oder ← →).
            </p>
            <div className="nt-gamelist">
              {Array.from({ length: Math.ceil(gameMoves.length / 2) }, (_, r) => (
                <span key={r} className="nt-gamepair">
                  <span className="muted">{r + 1}.</span>
                  {[2 * r, 2 * r + 1].map((i) =>
                    gameMoves[i] ? (
                      <button key={i} className={`ml-move ${ply === i + 1 ? 'active' : ''}`} onClick={() => setPly(i + 1)}>
                        {toGerman(gameMoves[i].san)}
                      </button>
                    ) : null,
                  )}
                </span>
              ))}
            </div>
            <div className="explain">
              {ply === 0 ? (
                <p className="muted">Noch kein Zug gespielt. Klick auf „Weiter“.</p>
              ) : (
                <>
                  <p className="explain-move">
                    <b>{moveLabel(gameMoves, ply - 1)}</b>
                  </p>
                  <p>{describeMove(gameMoves[ply - 1])}</p>
                  {gameMoves[ply - 1].san === 'Nbxd2' && (
                    <p className="small muted">Das b steht da, weil auch der Springer auf f3 nach d2 könnte.</p>
                  )}
                  {gameMoves[ply - 1].san === 'Nce7' && (
                    <p className="small muted">Das c steht da, weil auch der Springer auf d5 nach e7 könnte.</p>
                  )}
                </>
              )}
            </div>
            <div className="nt-nav">
              <Button onClick={() => setPly(Math.max(0, ply - 1))} disabled={ply === 0}>
                ← Zurück
              </Button>
              <Button variant="primary" onClick={() => setPly(Math.min(gameMoves.length, ply + 1))} disabled={ply === gameMoves.length}>
                Weiter →
              </Button>
            </div>
          </div>
        )}
      </aside>
    </div>
  )
}

function moveLabel(moves: Move[], i: number): string {
  return `${Math.floor(i / 2) + 1}.${i % 2 === 1 ? '..' : ''} ${toGerman(moves[i].san)}`
}
