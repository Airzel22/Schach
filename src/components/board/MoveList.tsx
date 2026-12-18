import type { Move } from 'chess.js'
import { useEffect, useRef } from 'react'

interface Props {
  moves: Move[]
  cursor: number
  onSelect: (ply: number) => void
}

/** Zugliste in Zweierspalten. Klick auf einen Zug springt in die Stellung danach. */
export function MoveList({ moves, cursor, onSelect }: Props) {
  const endRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' })
  }, [moves.length])

  const rows = []
  for (let i = 0; i < moves.length; i += 2) {
    rows.push(
      <div className="ml-row" key={i}>
        <span className="ml-num">{i / 2 + 1}.</span>
        {[i, i + 1].map((idx) =>
          moves[idx] ? (
            <button
              key={idx}
              className={`ml-move ${cursor === idx + 1 ? 'active' : ''}`}
              onClick={() => onSelect(idx + 1)}
            >
              {moves[idx].san}
            </button>
          ) : (
            <span key={idx} />
          ),
        )}
      </div>,
    )
  }
  return (
    <div className="move-list">
      {rows.length === 0 && <p className="muted small">Noch keine Züge.</p>}
      {rows}
      <div ref={endRef} />
    </div>
  )
}
