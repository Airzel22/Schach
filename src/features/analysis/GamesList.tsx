import { Chess } from 'chess.js'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { START_FEN } from '../../game/useChessGame'
import { estimateGameRatings } from './gameRating'
import { deleteGame, newGameId, saveGame, useSavedGames } from './storage'
import type { ResultCode, SavedGame, Side } from './types'
import { isAnalysed } from './useGameAnalysis'

const SOURCE: Record<SavedGame['source'], string> = { bot: '🤖 Bot', online: '🌐 Online', import: '📋 Import' }

export function outcomeFor(g: SavedGame): 'win' | 'loss' | 'draw' | null {
  if (!g.playerColor || g.result === '*') return null
  if (g.result === '1/2-1/2') return 'draw'
  return (g.result === '1-0') === (g.playerColor === 'w') ? 'win' : 'loss'
}

const OUTCOME_LABEL = { win: 'Sieg', loss: 'Niederlage', draw: 'Remis' }

export default function GamesList() {
  const games = useSavedGames()
  const [importing, setImporting] = useState(false)

  return (
    <div className="page analysis-home">
      <header className="page-head">
        <div>
          <h1>Partieanalyse</h1>
          <p className="muted">
            Jede beendete Partie landet hier. Stockfish bewertet jeden Zug und der Coach erklärt dir, was gut war und was nicht.
          </p>
        </div>
        <div className="head-actions">
          <Link to="/stats" className="btn btn-secondary">
            📊 Statistiken
          </Link>
          <Button variant="primary" onClick={() => setImporting((v) => !v)}>
            PGN einfügen
          </Button>
        </div>
      </header>

      {importing && <ImportPgn onDone={() => setImporting(false)} />}

      {games.length === 0 ? (
        <div className="card empty-card">
          <p>Noch keine Partien gespeichert.</p>
          <p className="muted">
            Spiel eine Partie <Link className="link" to="/play/bot">gegen den Bot</Link> oder{' '}
            <Link className="link" to="/play/online">online</Link>, oder füge oben eine PGN ein.
          </p>
        </div>
      ) : (
        <div className="games-table card">
          {games.map((g) => {
            const o = outcomeFor(g)
            const acc = g.analysis && g.playerColor ? Math.round(g.analysis.sides[g.playerColor].accuracy) : null
            const elo = g.analysis && g.playerColor ? estimateGameRatings(g.analysis, g.result)[g.playerColor].elo : null
            return (
              <div key={g.id} className="game-row">
                <Link to={`/analysis/${g.id}`} className="game-row-main">
                  <span className={`outcome ${o ?? 'none'}`}>{o ? OUTCOME_LABEL[o] : g.result.replace('1/2', '½')}</span>
                  <span className="game-names">
                    <strong>{g.names.w}</strong> – <strong>{g.names.b}</strong>
                    <span className="muted small">
                      {SOURCE[g.source]} · {new Date(g.createdAt).toLocaleDateString('de-DE')} · {Math.ceil(g.moves.length / 2)} Züge
                      {g.opening ? ` · ${g.opening.name}` : ''}
                      {g.continuedFrom ? ' · weitergespielt' : ''}
                    </span>
                  </span>
                  <span className="game-acc">
                    {acc !== null ? (
                      <>
                        <strong>{acc}</strong>
                        <span className="muted small">Genauigkeit{elo !== null ? ` · ≈ ${elo} Elo` : ''}</span>
                      </>
                    ) : isAnalysed(g) ? (
                      <span className="muted small">analysiert</span>
                    ) : (
                      <span className="muted small">noch nicht analysiert</span>
                    )}
                  </span>
                </Link>
                <button className="icon-btn" title="Löschen" onClick={() => confirm('Partie löschen?') && deleteGame(g.id)}>
                  🗑
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

/** WhiteElo/BlackElo aus den PGN-Kopfzeilen (fehlen oft oder sind „?“). */
function pgnElos(headers: Record<string, string | undefined>): SavedGame['elos'] {
  const parse = (v?: string) => {
    const n = Number(v)
    return Number.isFinite(n) && n > 0 ? Math.round(n) : undefined
  }
  const w = parse(headers.WhiteElo)
  const b = parse(headers.BlackElo)
  return w || b ? { ...(w ? { w } : {}), ...(b ? { b } : {}) } : undefined
}

function ImportPgn({ onDone }: { onDone: () => void }) {
  const [pgn, setPgn] = useState('')
  const [color, setColor] = useState<Side | null>('w')
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

  const submit = () => {
    const chess = new Chess()
    try {
      chess.loadPgn(pgn.trim())
    } catch {
      // Notfalls als reine Zugliste versuchen ("1. e4 e5 2. Nf3 ...")
      setError('Die PGN konnte nicht gelesen werden. Prüfe, ob die Züge in englischer Notation sind (z. B. Nf3, nicht Sf3).')
      return
    }
    const headers = chess.getHeaders()
    const history = chess.history()
    if (history.length < 2) {
      setError('Die Partie hat zu wenige Züge.')
      return
    }
    const startFen = headers.FEN ?? START_FEN
    const result = (['1-0', '0-1', '1/2-1/2'].includes(headers.Result ?? '') ? headers.Result : chess.isCheckmate() ? (chess.turn() === 'w' ? '0-1' : '1-0') : '*') as ResultCode
    const saved = saveGame({
      id: newGameId('import'),
      createdAt: Date.now(),
      source: 'import',
      startFen,
      moves: history,
      playerColor: color,
      names: {
        w: headers.White && headers.White !== '?' ? headers.White : color === 'w' ? 'Du' : 'Weiß',
        b: headers.Black && headers.Black !== '?' ? headers.Black : color === 'b' ? 'Du' : 'Schwarz',
      },
      elos: pgnElos(headers),
      result,
    })
    onDone()
    navigate(`/analysis/${saved.id}`)
  }

  return (
    <div className="card import-card">
      <textarea
        value={pgn}
        onChange={(e) => {
          setPgn(e.target.value)
          setError(null)
        }}
        placeholder={'[White "Ich"]\n[Black "Gegner"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 …'}
        rows={7}
      />
      <div className="import-row">
        <span className="muted small">Ich hatte:</span>
        <div className="seg">
          {([['w', 'Weiß'], ['b', 'Schwarz'], [null, 'Keine (nur ansehen)']] as const).map(([c, label]) => (
            <button key={label} className={color === c ? 'on' : ''} onClick={() => setColor(c)}>
              {label}
            </button>
          ))}
        </div>
        <Button variant="primary" onClick={submit} disabled={!pgn.trim()}>
          Analysieren
        </Button>
      </div>
      {error && <p className="error small">{error}</p>}
    </div>
  )
}
