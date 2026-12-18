import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Chessboard, type Arrow, type PieceDropHandlerArgs, type SquareHandlerArgs } from 'react-chessboard'
import type { Chess, Move } from 'chess.js'
import type { MoveInput } from '../../game/useChessGame'
import { playSound, useBoardSettings, useMoveSound } from '../../features/settings'
import { PromotionPicker, type PromotionPiece } from './PromotionPicker'
import './board.css'

export interface GameBoardProps {
  game: Chess
  lastMove?: Move
  orientation?: 'white' | 'black'
  /** Welche Farbe der Nutzer ziehen darf. `null` = Brett gesperrt. */
  playerColor?: 'w' | 'b' | 'both' | null
  /** Wird für jeden Zugversuch aufgerufen. `true` = Zug angenommen. */
  onMove: (move: MoveInput) => boolean
  /** Zusätzliche Feld-Styles (z. B. vom Hilfsmodus oder Trainer). */
  squareStyles?: Record<string, CSSProperties>
  arrows?: Arrow[]
  /** Erweiterungspunkt: eigenes Overlay pro Feld (z. B. Pin-Icon im Hilfsmodus). */
  renderSquareOverlay?: (square: string) => ReactNode
}

const LAST_MOVE = 'rgba(245, 197, 66, 0.42)'
const SELECTED = 'rgba(245, 197, 66, 0.6)'

export function GameBoard({
  game,
  lastMove,
  orientation = 'white',
  playerColor = 'w',
  onMove,
  squareStyles,
  arrows,
  renderSquareOverlay,
}: GameBoardProps) {
  const [selected, setSelected] = useState<string | null>(null)
  const [promotion, setPromotion] = useState<{ from: string; to: string; fen: string } | null>(null)
  const fen = game.fen()
  const turn = game.turn()
  const canMoveNow = playerColor === 'both' || playerColor === turn
  // Figurenset, Koordinaten, Animationen und Zug-Sounds aus den Einstellungen
  const appearance = useBoardSettings()
  useMoveSound(game, lastMove)

  const targets = useMemo(() => {
    if (!selected) return []
    return game.moves({ square: selected as never, verbose: true }).map((m) => ({ to: m.to, capture: !!m.captured }))
    // fen als Abhängigkeit, damit sich die Ziele bei Stellungswechsel aktualisieren
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, fen])

  const isOwnPiece = (square: string) => {
    const p = game.get(square as never)
    return !!p && p.color === turn && canMoveNow
  }

  const tryMove = (from: string, to: string) => {
    const piece = game.get(from as never)
    const isPromotion = piece?.type === 'p' && (to[1] === '8' || to[1] === '1')
    setSelected(null)
    if (isPromotion) {
      // Nur bei legalem Zug nachfragen; die Figur springt bis zur Auswahl zurück
      const legal = game.moves({ square: from as never, verbose: true }).some((m) => m.to === to && m.promotion)
      if (legal) setPromotion({ from, to, fen })
      else playSound('illegal')
      return false
    }
    const ok = onMove({ from, to })
    if (!ok && from !== to) playSound('illegal')
    return ok
  }

  const choosePromotion = (piece: PromotionPiece) => {
    if (!promotion) return
    setPromotion(null)
    onMove({ from: promotion.from, to: promotion.to, promotion: piece })
  }

  const onPieceDrop = ({ sourceSquare, targetSquare }: PieceDropHandlerArgs) => {
    if (!targetSquare || !canMoveNow) return false
    return tryMove(sourceSquare, targetSquare)
  }

  const onSquareClick = ({ square }: SquareHandlerArgs) => {
    if (!canMoveNow) return
    if (selected && targets.some((t) => t.to === square)) {
      tryMove(selected, square)
      return
    }
    setSelected(isOwnPiece(square) && square !== selected ? square : null)
  }

  const styles = useMemo(() => {
    const s: Record<string, CSSProperties> = {}
    if (lastMove) {
      s[lastMove.from] = { background: LAST_MOVE }
      s[lastMove.to] = { background: LAST_MOVE }
    }
    if (game.inCheck()) {
      const king = game
        .board()
        .flat()
        .find((p) => p && p.type === 'k' && p.color === turn)
      if (king) s[king.square] = { background: 'radial-gradient(circle, rgba(239,68,68,.95) 0%, rgba(239,68,68,.5) 45%, transparent 75%)' }
    }
    if (selected) s[selected] = { ...s[selected], background: SELECTED }
    for (const t of targets) {
      s[t.to] = {
        ...s[t.to],
        backgroundImage: t.capture
          ? 'radial-gradient(circle, transparent 58%, rgba(15,23,42,.28) 60%)'
          : 'radial-gradient(circle, rgba(15,23,42,.28) 22%, transparent 24%)',
      }
    }
    return { ...s, ...squareStyles }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, lastMove, selected, targets, squareStyles])

  return (
    <div className="board-frame">
      {promotion && promotion.fen === fen && canMoveNow && (
        <PromotionPicker
          square={promotion.to}
          color={turn}
          orientation={orientation}
          onSelect={choosePromotion}
          onCancel={() => setPromotion(null)}
        />
      )}
      <Chessboard
        options={{
          ...appearance,
          position: fen,
          boardOrientation: orientation,
          onPieceDrop,
          onSquareClick,
          canDragPiece: ({ square }) => !!square && isOwnPiece(square),
          squareStyles: styles,
          arrows,
          animationDurationInMs: 180,
          darkSquareStyle: { backgroundColor: 'var(--sq-dark)' },
          lightSquareStyle: { backgroundColor: 'var(--sq-light)' },
          boardStyle: { borderRadius: '6px', overflow: 'hidden' },
          squareRenderer: renderSquareOverlay
            ? ({ square, children }) => (
                // Eigener Renderer ersetzt react-chessboards Standard-Div, daher squareStyles hier selbst anwenden
                <div className="sq" style={styles[square]}>
                  {children}
                  <div className="sq-overlay">{renderSquareOverlay(square)}</div>
                </div>
              )
            : undefined,
        }}
      />
    </div>
  )
}
