import { Chess, type Move } from 'chess.js'
import { useEffect, useMemo, useState } from 'react'
import { GameBoard } from '../../components/board/GameBoard'
import { MoveList } from '../../components/board/MoveList'
import { Button } from '../../components/ui/Button'
import type { MoveInput } from '../../game/useChessGame'
import { lineById } from './tree'
import type { Opening } from './types'

interface Props {
  opening: Opening
  lineId: string
  onLineChange: (id: string) => void
  mastered: Set<string>
  due: Set<string>
  onPractice: (lineId: string) => void
}

const NEXT_ARROW = 'rgba(232, 163, 61, 0.85)'

/** Lernmodus: eine Variante Zug für Zug durchgehen, mit Erklärung und Pfeil auf den nächsten Zug. */
export default function LearnMode({ opening, lineId, onLineChange, mastered, due, onPractice }: Props) {
  const line = lineById(opening, lineId) ?? opening.lines[0]
  const [ply, setPly] = useState(0)
  const [wrong, setWrong] = useState<string | null>(null)

  // Alle Züge der Variante einmal berechnen
  const history: Move[] = useMemo(() => {
    const c = new Chess()
    return line.moves.map((san) => c.move(san))
  }, [line])

  const game = useMemo(() => {
    const c = new Chess()
    for (const mv of history.slice(0, ply)) c.move(mv.san)
    return c
  }, [history, ply])

  const next = history[ply]
  const total = history.length
  const comment = ply === 0 ? null : line.comments?.[ply - 1]

  const go = (p: number) => {
    setPly(Math.max(0, Math.min(total, p)))
    setWrong(null)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') go(ply - 1)
      if (e.key === 'ArrowRight') go(ply + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const selectLine = (id: string) => {
    onLineChange(id)
    setPly(0)
    setWrong(null)
  }

  /** Man kann den nächsten Zug auch selbst auf dem Brett ausführen. */
  const onMove = (m: MoveInput) => {
    if (next && m.from === next.from && m.to === next.to) {
      go(ply + 1)
      return true
    }
    setWrong('Nicht ganz – folge dem Pfeil oder klicke auf „Weiter“.')
    return false
  }

  const orientation = opening.side === 'w' ? 'white' : 'black'
  const isMyMove = next?.color === opening.side

  return (
    <div className="play-layout">
      <div className="board-column">
        <GameBoard
          game={game}
          lastMove={ply > 0 ? history[ply - 1] : undefined}
          orientation={orientation}
          playerColor={next ? next.color : null}
          onMove={onMove}
          arrows={next ? [{ startSquare: next.from, endSquare: next.to, color: NEXT_ARROW }] : []}
        />
      </div>

      <aside className="side-panel card">
        <details className="op-intro">
          <summary>💡 Ideen &amp; Pläne</summary>
          <p className="small">{opening.description}</p>
          <ul className="op-ideas">
            {opening.ideas.map((idea) => (
              <li key={idea}>{idea}</li>
            ))}
          </ul>
        </details>

        <div>
          <h3 className="op-label">Variante</h3>
          <div className="op-lines">
            {opening.lines.map((l) => (
              <button key={l.id} className={`chip ${l.id === line.id ? 'active' : ''}`} onClick={() => selectLine(l.id)}>
                {due.has(l.id) ? <span className="due">⏰</span> : mastered.has(l.id) && <span className="check">✓</span>}
                {l.name}
              </button>
            ))}
          </div>
          {line.summary && <p className="muted small op-summary">{line.summary}</p>}
        </div>

        <div className="explain">
          {ply === 0 ? (
            <p>Grundstellung. Klicke auf „Weiter“, ziehe die Figur selbst oder nutze die Pfeiltasten.</p>
          ) : (
            <>
              <strong className="explain-move">
                {Math.ceil(ply / 2)}
                {ply % 2 === 1 ? '.' : '…'} {history[ply - 1].san}
              </strong>
              <p>{comment ?? 'Ein normaler Entwicklungszug in dieser Variante.'}</p>
            </>
          )}
          {next ? (
            <p className="small muted">
              Als Nächstes {isMyMove ? 'spielst du' : 'spielt der Gegner'}: <strong>{next.san}</strong>
            </p>
          ) : (
            <p className="small accent">Ende der Variante. Jetzt kannst du sie gegen den Bot üben!</p>
          )}
          {wrong && <p className="small warn">{wrong}</p>}
        </div>

        <MoveList moves={history.slice(0, ply)} cursor={ply} onSelect={go} />

        <div className="nav-row">
          <Button variant="ghost" title="Zum Anfang" onClick={() => go(0)}>⏮</Button>
          <Button variant="ghost" title="Zurück (←)" onClick={() => go(ply - 1)}>◀</Button>
          <Button variant="ghost" title="Weiter (→)" onClick={() => go(ply + 1)}>▶</Button>
          <Button variant="ghost" title="Zum Ende" onClick={() => go(total)}>⏭</Button>
        </div>

        <div className="action-row">
          <Button onClick={() => go(ply + 1)} disabled={!next}>Weiter ▶</Button>
          <Button variant="primary" onClick={() => onPractice(line.id)}>🎯 Üben</Button>
        </div>
      </aside>
    </div>
  )
}
