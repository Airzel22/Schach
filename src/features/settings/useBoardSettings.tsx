import { useEffect, useMemo, useRef } from 'react'
import { defaultPieces, type ChessboardOptions, type PieceRenderObject } from 'react-chessboard'
import type { Chess, Move } from 'chess.js'
import { useSettings } from './store'
import { playSound, soundForMove } from './sounds'

const PIECE_KEYS = ['wK', 'wQ', 'wR', 'wB', 'wN', 'wP', 'bK', 'bQ', 'bR', 'bB', 'bN', 'bP']

export function pieceUrl(set: string, piece: string) {
  return `${import.meta.env.BASE_URL}pieces/${set}/${piece}.svg`
}

const pieceCache = new Map<string, PieceRenderObject>()

/** Figuren-Renderer für react-chessboard; Standard-Set ist das eingebaute von react-chessboard. */
export function piecesFor(set: string): PieceRenderObject {
  if (set === 'standard') return defaultPieces
  let pieces = pieceCache.get(set)
  if (!pieces) {
    pieces = Object.fromEntries(
      PIECE_KEYS.map((key) => [
        key,
        (props?: { svgStyle?: React.CSSProperties }) => (
          <img
            src={pieceUrl(set, key)}
            alt=""
            draggable={false}
            style={{ width: '100%', height: '100%', display: 'block', ...props?.svgStyle }}
          />
        ),
      ]),
    )
    pieceCache.set(set, pieces)
  }
  return pieces
}

/**
 * Darstellungs-Optionen für jedes Brett. Brettfarben kommen über die CSS-Variablen
 * --sq-light/--sq-dark (gesetzt von AppearanceSync), hier nur Figuren, Koordinaten und Animation.
 */
export function useBoardSettings(): Partial<ChessboardOptions> {
  const pieceSet = useSettings((s) => s.pieceSet)
  const showCoordinates = useSettings((s) => s.showCoordinates)
  const animations = useSettings((s) => s.animations)
  return useMemo(
    () => ({
      pieces: piecesFor(pieceSet),
      showNotation: showCoordinates,
      showAnimations: animations,
      darkSquareNotationStyle: { color: 'var(--sq-light)', fontWeight: 600 },
      lightSquareNotationStyle: { color: 'var(--sq-dark)', fontWeight: 600 },
    }),
    [pieceSet, showCoordinates, animations],
  )
}

/** Spielt bei jedem neuen Zug auf dem Brett den passenden Sound (nicht beim ersten Anzeigen). */
export function useMoveSound(game: Chess, lastMove: Move | undefined) {
  const fen = game.fen()
  const prev = useRef<string | null>(null)
  useEffect(() => {
    const first = prev.current === null
    const changed = prev.current !== fen
    prev.current = fen
    if (!first && changed && lastMove) playSound(soundForMove(lastMove, game))
    // game ändert sich mit fen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, lastMove])
}
