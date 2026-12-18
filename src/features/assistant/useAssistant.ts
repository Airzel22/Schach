import type { Arrow } from 'react-chessboard'
import type { Chess } from 'chess.js'
import type { CSSProperties, ReactNode } from 'react'

/**
 * Hilfsmodus – Erweiterungspunkt.
 *
 * Geplant (eigener Thread):
 *  - Pin-Icons auf gefesselten Figuren (über `renderSquareOverlay`)
 *  - Hängende Figuren / bedrohte Felder markieren (`squareStyles`)
 *  - Warnung vor einem Zug: "Wenn du das spielst, kann er X und du verlierst Y"
 *    (Engine-Analyse über getEngine().analyse(), siehe engine/stockfish.ts)
 *
 * Das Bot-Spiel bindet diesen Hook schon ein. Hier muss nur noch die Logik rein.
 */
export interface AssistantHint {
  kind: 'info' | 'warning' | 'danger'
  text: string
}

export interface AssistantOutput {
  squareStyles: Record<string, CSSProperties>
  arrows: Arrow[]
  renderSquareOverlay?: (square: string) => ReactNode
  hints: AssistantHint[]
}

const EMPTY: AssistantOutput = { squareStyles: {}, arrows: [], hints: [] }

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function useAssistant(game: Chess, enabled: boolean): AssistantOutput {
  if (!enabled) return EMPTY
  void game
  return {
    ...EMPTY,
    hints: [{ kind: 'info', text: 'Der Hilfsmodus wird gerade gebaut. Bald siehst du hier Fesselungen, Drohungen und Zugwarnungen.' }],
  }
}
