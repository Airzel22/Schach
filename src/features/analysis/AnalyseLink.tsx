import { Link } from 'react-router-dom'
import { saveGame } from './storage'
import { onlineGameId } from './recorder'
import type { ResultCode, Side } from './types'

/** Button „Partie analysieren“ für das Ergebnis-Banner (Bot-Partie: id aus useRecordBotGame). */
export function AnalyseLink({ id }: { id: string | null }) {
  if (!id) return null
  return (
    <Link to={`/analysis/${id}`} className="btn btn-secondary" style={{ marginTop: 10, width: '100%' }}>
      🔍 Partie analysieren
    </Link>
  )
}

interface OnlineGameLike {
  id: string
  moves: string[]
  names: { w: string | null; b: string | null }
  result: ResultCode | null
  reason: string | null
}

/** Button für beendete Online-Partien: speichert die Partie (mit Namen) und öffnet die Analyse. */
export function AnalyseOnlineLink({ game, myColor }: { game: OnlineGameLike; myColor: Side | null }) {
  if (!game.result || game.moves.length < 2) return null
  const id = onlineGameId(game.id)
  const save = () =>
    saveGame({
      id,
      createdAt: Date.now(),
      source: 'online',
      startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      moves: game.moves,
      playerColor: myColor,
      names: { w: game.names.w ?? 'Weiß', b: game.names.b ?? 'Schwarz' },
      result: game.result!,
      reason: game.reason ?? undefined,
    })
  return (
    <Link to={`/analysis/${id}`} className="btn btn-secondary" style={{ marginTop: 10, width: '100%' }} onClick={save}>
      🔍 Partie analysieren
    </Link>
  )
}
