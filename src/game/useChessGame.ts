import { Chess, type Move, type Square } from 'chess.js'
import { useCallback, useMemo, useState } from 'react'

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

export interface MoveInput {
  from: string
  to: string
  promotion?: string
}

export type GameResult =
  | { over: false }
  | { over: true; winner: 'w' | 'b' | null; reason: string }

/**
 * Zentraler Spielzustand: komplette Zugliste plus Cursor.
 * Der Cursor erlaubt, beliebig in der Partie zurückzuspringen. Wird an einer früheren
 * Stelle ein neuer Zug gemacht, wird die Partie ab dort neu verzweigt (alte Fortsetzung verworfen).
 * Wiederverwendbar für Bot-Partien, Eröffnungstrainer und Online-Partien.
 */
export function useChessGame(initialFen: string = START_FEN) {
  const [startFen, setStartFen] = useState(initialFen)
  const [moves, setMoves] = useState<Move[]>([])
  const [cursor, setCursor] = useState(0)

  const game = useMemo(() => {
    const chess = new Chess(startFen)
    for (const m of moves.slice(0, cursor)) chess.move(m.san)
    return chess
  }, [startFen, moves, cursor])

  const fen = game.fen()
  const lastMove = cursor > 0 ? moves[cursor - 1] : undefined
  const atLatest = cursor === moves.length

  const makeMove = useCallback(
    (input: MoveInput | string): Move | null => {
      const probe = new Chess(game.fen())
      let move: Move
      try {
        move = probe.move(input)
      } catch {
        return null
      }
      setMoves((prev) => [...prev.slice(0, cursor), move])
      setCursor(cursor + 1)
      return move
    },
    [game, cursor],
  )

  /** Nimmt `plies` Halbzüge zurück und verwirft sie. */
  const undo = useCallback(
    (plies = 1) => {
      const target = Math.max(0, cursor - plies)
      setMoves((prev) => prev.slice(0, target))
      setCursor(target)
    },
    [cursor],
  )

  /** Springt zu einer Stellung, ohne Züge zu verwerfen. */
  const goTo = useCallback((ply: number) => setCursor(Math.max(0, Math.min(ply, moves.length))), [moves.length])

  const reset = useCallback((fenToLoad: string = START_FEN) => {
    setStartFen(fenToLoad)
    setMoves([])
    setCursor(0)
  }, [])

  const legalTargets = useCallback(
    (square: string) => game.moves({ square: square as Square, verbose: true }).map((m) => m.to),
    [game],
  )

  const result: GameResult = useMemo(() => {
    if (!game.isGameOver()) return { over: false }
    if (game.isCheckmate()) return { over: true, winner: game.turn() === 'w' ? 'b' : 'w', reason: 'Schachmatt' }
    if (game.isStalemate()) return { over: true, winner: null, reason: 'Patt' }
    if (game.isThreefoldRepetition()) return { over: true, winner: null, reason: 'Dreifache Wiederholung' }
    if (game.isInsufficientMaterial()) return { over: true, winner: null, reason: 'Ungenügendes Material' }
    return { over: true, winner: null, reason: 'Remis (50-Züge-Regel)' }
  }, [game])

  return {
    game,
    fen,
    turn: game.turn(),
    moves,
    cursor,
    atLatest,
    lastMove,
    result,
    startFen,
    makeMove,
    undo,
    goTo,
    reset,
    legalTargets,
  }
}

export type ChessGameApi = ReturnType<typeof useChessGame>

/** Wandelt einen UCI-Zug ("e7e8q") in ein MoveInput um. */
export function uciToMove(uci: string): MoveInput {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }
}
