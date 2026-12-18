import { useEffect } from 'react'
import { piecesFor, useSettings } from '../../features/settings'

export type PromotionPiece = 'q' | 'r' | 'b' | 'n'

const PIECES: { type: PromotionPiece; label: string }[] = [
  { type: 'q', label: 'Dame' },
  { type: 'n', label: 'Springer' },
  { type: 'r', label: 'Turm' },
  { type: 'b', label: 'Läufer' },
]

interface Props {
  /** Zielfeld der Umwandlung, z. B. "e8". */
  square: string
  color: 'w' | 'b'
  orientation: 'white' | 'black'
  onSelect: (piece: PromotionPiece) => void
  onCancel: () => void
}

/**
 * Auswahl der Umwandlungsfigur. Liegt als Spalte über dem Zielfeld (Dame direkt auf dem Feld,
 * dann Springer, Turm, Läufer Richtung Brettmitte). Klick daneben oder Esc bricht ab.
 */
export function PromotionPicker({ square, color, orientation, onSelect, onCancel }: Props) {
  // Gewähltes Figurenset aus den Einstellungen
  const pieces = piecesFor(useSettings((s) => s.pieceSet))
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
      const hit = PIECES.find((p) => p.type === e.key.toLowerCase())
      if (hit) onSelect(hit.type)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onSelect, onCancel])

  const file = square.charCodeAt(0) - 97
  const col = orientation === 'white' ? file : 7 - file
  const rankIsTop = (square[1] === '8') === (orientation === 'white')

  return (
    <div className="promo-backdrop" onClick={onCancel} role="dialog" aria-label="Umwandlungsfigur wählen">
      <div
        className={`promo-column ${rankIsTop ? 'from-top' : 'from-bottom'}`}
        style={{ left: `${col * 12.5}%` }}
        onClick={(e) => e.stopPropagation()}
      >
        {PIECES.map(({ type, label }) => {
          const Piece = pieces[`${color}${type.toUpperCase()}`]
          return (
            <button key={type} className="promo-piece" title={`${label} (${type.toUpperCase()})`} onClick={() => onSelect(type)}>
              <Piece />
            </button>
          )
        })}
      </div>
    </div>
  )
}
