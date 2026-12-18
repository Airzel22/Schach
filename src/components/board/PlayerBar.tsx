import type { Color, PieceSymbol } from 'chess.js'
import { PIECE_GLYPH } from '../../game/material'

interface Props {
  name: string
  rating?: number
  avatar: string
  color: Color
  captured: PieceSymbol[]
  advantage: number
  active?: boolean
  thinking?: boolean
}

export function PlayerBar({ name, rating, avatar, color, captured, advantage, active, thinking }: Props) {
  return (
    <div className={`player-bar ${active ? 'active' : ''}`}>
      <div className={`avatar ${color === 'w' ? 'avatar-w' : 'avatar-b'}`}>{avatar}</div>
      <div className="player-info">
        <div className="player-name">
          {name} {rating !== undefined && <span className="muted">({rating})</span>}
          {thinking && <span className="thinking">denkt nach…</span>}
        </div>
        <div className={`captured captured-${color === 'w' ? 'b' : 'w'}`}>
          {captured.map((p, i) => (
            <span key={i}>{PIECE_GLYPH[p]}</span>
          ))}
          {advantage > 0 && <span className="adv">+{advantage}</span>}
        </div>
      </div>
    </div>
  )
}
