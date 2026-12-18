import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Chessboard } from 'react-chessboard'
import { OPENINGS } from './data'
import { formatDue, useOpeningProgress } from './progress'
import { fenAfter, formatMoves } from './tree'
import type { Opening } from './types'

type Filter = 'all' | 'w' | 'b'

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Alle' },
  { id: 'w', label: '♔ Mit Weiß' },
  { id: 'b', label: '♚ Mit Schwarz' },
]

export default function OpeningsList() {
  const [filter, setFilter] = useState<Filter>('all')
  const { mastered, due, card } = useOpeningProgress()
  const dueNow = due()
  const nextDue = Math.min(
    ...OPENINGS.flatMap((o) => o.lines.map((l) => card(o.id, l.id)?.due ?? Infinity)),
  )
  const list = OPENINGS.filter((o) => filter === 'all' || o.side === filter)

  return (
    <div className="page">
      <header className="op-hero">
        <h1>Eröffnungstrainer</h1>
        <p className="muted">
          Lerne die Ideen hinter den wichtigsten Eröffnungen Zug für Zug und übe danach alle Varianten gegen den Bot.
        </p>
        <div className="op-filter">
          {FILTERS.map((f) => (
            <button key={f.id} className={`chip ${filter === f.id ? 'active' : ''}`} onClick={() => setFilter(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
      </header>

      <div className={`card review-banner ${dueNow.length ? 'is-due' : ''}`}>
        <div className="review-icon">⏰</div>
        <div className="review-text">
          <h2>Wiederholung</h2>
          <p className="muted small">
            {dueNow.length > 0
              ? `${dueNow.length} ${dueNow.length === 1 ? 'Variante ist' : 'Varianten sind'} fällig. Wiederhole sie, bevor du sie vergisst.`
              : Number.isFinite(nextDue)
                ? `Alles wiederholt. Die nächste Variante ist ${formatDue(nextDue)} dran.`
                : 'Spiele Varianten im Üben-Modus durch. Sie kommen dann in immer größeren Abständen zur Wiederholung.'}
          </p>
        </div>
        {dueNow.length > 0 && (
          <Link to="wiederholen" className="btn btn-primary">Jetzt wiederholen</Link>
        )}
      </div>

      <div className="op-grid">
        {list.map((o) => (
          <OpeningCard key={o.id} opening={o} done={mastered(o.id).size} dueCount={dueNow.filter((d) => d.openingId === o.id).length} />
        ))}
      </div>
    </div>
  )
}

function OpeningCard({ opening, done, dueCount }: { opening: Opening; done: number; dueCount: number }) {
  const main = opening.lines[0].moves
  const fen = useMemo(() => fenAfter(main, opening.previewPly), [main, opening.previewPly])
  const total = opening.lines.length
  return (
    <Link to={opening.id} className="card op-card">
      <div className="op-preview">
        <Chessboard
          options={{
            id: `preview-${opening.id}`,
            position: fen,
            boardOrientation: opening.side === 'w' ? 'white' : 'black',
            allowDragging: false,
            showNotation: false,
            showAnimations: false,
            darkSquareStyle: { backgroundColor: 'var(--sq-dark)' },
            lightSquareStyle: { backgroundColor: 'var(--sq-light)' },
            boardStyle: { borderRadius: '6px', overflow: 'hidden' },
          }}
        />
      </div>
      <div className="op-card-body">
        <div className="op-card-top">
          <span className={`side-dot side-${opening.side}`} title={opening.side === 'w' ? 'Mit Weiß' : 'Mit Schwarz'} />
          <h2>{opening.name}</h2>
        </div>
        <p className="muted small op-moves">{formatMoves(main, opening.previewPly)}</p>
        <p className="op-tagline">{opening.tagline}</p>
        <div className="op-card-foot">
          <span className="badge">{opening.level}</span>
          <span className="small muted">
            {dueCount > 0 && <span className="due-pill">⏰ {dueCount} fällig</span>}
            {done}/{total} Varianten
          </span>
        </div>
        <div className="progress">
          <div className="progress-fill" style={{ width: `${(done / total) * 100}%` }} />
        </div>
      </div>
    </Link>
  )
}
