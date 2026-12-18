import { useEffect, useState } from 'react'
import type { Move } from 'chess.js'
import { onOnlineGameFinished } from '../multiplayer/events'
import { newGameId, saveGame } from './storage'
import type { ResultCode, SavedGame, Side } from './types'

export interface RecordBotGameInput {
  /** Ändert sich bei jeder neuen Partie (z. B. das Settings-Objekt). */
  gameKey: unknown
  over: boolean
  winner: Side | null | undefined
  reason?: string
  startFen: string
  moves: Move[]
  playerColor: Side
  botName: string
  playerName: string
  continuedFrom?: SavedGame['continuedFrom']
}

/**
 * Speichert eine beendete Bot-Partie für Analyse und Statistik und gibt deren id zurück (null, solange nicht beendet).
 * Einbinden: `const analysisId = useRecordBotGame({...})` und dann `<AnalyseLink id={analysisId} />`.
 */
export function useRecordBotGame(input: RecordBotGameInput): string | null {
  const [slot, setSlot] = useState(() => ({ key: input.gameKey, id: newGameId('bot') }))
  // Neue Partie → neue id (State-Update während des Renderns, von React so vorgesehen)
  if (slot.key !== input.gameKey) setSlot({ key: input.gameKey, id: newGameId('bot') })
  const id = slot.key === input.gameKey ? slot.id : ''
  const sans = input.moves.map((m) => m.san).join(' ')

  useEffect(() => {
    if (!id || !input.over || input.moves.length < 2) return
    const result: ResultCode = input.winner === 'w' ? '1-0' : input.winner === 'b' ? '0-1' : '1/2-1/2'
    saveGame({
      id,
      createdAt: Date.now(),
      source: 'bot',
      startFen: input.startFen,
      moves: input.moves.map((m) => m.san),
      playerColor: input.playerColor,
      names: input.playerColor === 'w' ? { w: input.playerName, b: input.botName } : { w: input.botName, b: input.playerName },
      result,
      reason: input.reason,
      continuedFrom: input.continuedFrom,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input.over, sans, id])

  return input.over && input.moves.length >= 2 ? id : null
}

export const onlineGameId = (gameId: string) => `online-${gameId}`

let registered = false
/** Speichert beendete Online-Partien automatisch (einmal beim App-Start aufrufen). */
export function registerOnlineRecorder() {
  if (registered) return
  registered = true
  onOnlineGameFinished((g) => {
    const opp = g.myColor === 'w' ? 'b' : 'w'
    saveGame({
      id: onlineGameId(g.gameId),
      createdAt: Date.now(),
      source: 'online',
      startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      moves: g.moves,
      playerColor: g.myColor,
      names: { [g.myColor]: 'Du', [opp]: 'Online-Gegner' } as Record<Side, string>,
      result: g.result,
      reason: g.reason,
    })
  })
}
