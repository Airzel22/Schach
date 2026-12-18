import { useEffect, useRef } from 'react'
import { toGermanSan } from './coach'
import type { MoveReview } from './types'
import { CLASS_INFO } from './winChance'

interface Props {
  sans: string[]
  reviews?: MoveReview[]
  cursor: number
  onSelect: (ply: number) => void
  /** Halbzug-Index des ersten Zuges (1, wenn Schwarz anfängt) */
  firstMoveNumber?: number
  blackStarts?: boolean
}

/** Zugliste der Analyse: Züge mit Einstufungs-Symbol, Klick springt in die Stellung nach dem Zug. */
export function ReviewMoveList({ sans, reviews, cursor, onSelect, firstMoveNumber = 1, blackStarts = false }: Props) {
  const activeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest' })
  }, [cursor])

  const offset = blackStarts ? 1 : 0
  const rows: React.ReactNode[] = []
  for (let slot = 0; slot < sans.length + offset; slot += 2) {
    rows.push(
      <div className="ml-row" key={slot}>
        <span className="ml-num">{firstMoveNumber + slot / 2}.</span>
        {[slot, slot + 1].map((s) => {
          const idx = s - offset
          if (idx < 0 || idx >= sans.length) return <span key={s}>{idx < 0 ? '…' : ''}</span>
          const r = reviews?.[idx]
          const info = r ? CLASS_INFO[r.classification] : null
          const showIcon = r && !['best', 'excellent', 'good', 'book'].includes(r.classification)
          return (
            <button
              key={s}
              ref={cursor === idx + 1 ? activeRef : undefined}
              className={`ml-move rv-move ${cursor === idx + 1 ? 'active' : ''}`}
              onClick={() => onSelect(idx + 1)}
              title={info?.label}
            >
              {toGermanSan(sans[idx])}
              {showIcon && (
                <span className="rv-icon" style={{ background: info!.color }}>
                  {info!.icon}
                </span>
              )}
            </button>
          )
        })}
      </div>,
    )
  }
  return <div className="move-list rv-list">{rows}</div>
}
