import type { CSSProperties } from 'react'
import { Chessboard, type Arrow } from 'react-chessboard'
import '../../components/board/board.css'

interface Props {
  fen?: string
  orientation?: 'white' | 'black'
  /** Buchstaben/Zahlen am Brettrand. */
  showCoords?: boolean
  /** Feldnamen in jedes Feld schreiben (Lernhilfe). */
  showLabels?: boolean
  squareStyles?: Record<string, CSSProperties>
  arrows?: Arrow[]
  onSquareClick?: (square: string) => void
  onHover?: (square: string | null) => void
}

const EMPTY = '8/8/8/8/8/8/8/8 w - - 0 1'

/** Schlankes Brett nur zum Anklicken/Anschauen (keine Züge). Eigenes Brett, damit die Randkoordinaten abschaltbar sind. */
export function NotationBoard({ fen = EMPTY, orientation = 'white', showCoords = true, showLabels, squareStyles, arrows, onSquareClick, onHover }: Props) {
  return (
    <div className="board-frame nt-board">
      <Chessboard
        options={{
          position: fen,
          boardOrientation: orientation,
          showNotation: showCoords,
          allowDragging: false,
          allowDrawingArrows: false,
          arrows: arrows ?? [],
          squareStyles,
          onSquareClick: onSquareClick ? ({ square }) => onSquareClick(square) : undefined,
          onMouseOverSquare: onHover ? ({ square }) => onHover(square) : undefined,
          onMouseOutSquare: onHover ? () => onHover(null) : undefined,
          animationDurationInMs: 200,
          darkSquareStyle: { backgroundColor: 'var(--sq-dark)' },
          lightSquareStyle: { backgroundColor: 'var(--sq-light)' },
          boardStyle: { borderRadius: '6px', overflow: 'hidden' },
          squareRenderer: showLabels
            ? ({ square, children }) => (
                <div className="sq" style={squareStyles?.[square]}>
                  {children}
                  <span className="nt-label">{square}</span>
                </div>
              )
            : undefined,
        }}
      />
    </div>
  )
}
