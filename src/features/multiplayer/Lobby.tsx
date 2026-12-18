import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { renameProfile, useAuth } from '../auth'
import * as api from './api'
import { FriendsPanel } from './FriendsPanel'
import { ratingFor, useIncomingChallenges, useMatchmaking, useMe, useMyGames, useTicker } from './hooks'
import { TIME_CONTROLS, UNLIMITED, tcKey, tcLabel, type TimeControlPreset } from './timeControls'
import type { OnlineGame, Side } from './types'

export function Lobby() {
  const me = useMe()!
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const isGuest = !!user?.isAnonymous

  const [searchTc, setSearchTc] = useState<TimeControlPreset>(TIME_CONTROLS[4])
  const [searchRated, setSearchRated] = useState(!isGuest)
  const mm = useMatchmaking((id) => navigate(`game/${id}`))
  useTicker(!!mm.searching, 1000)

  const [friend, setFriend] = useState<{ uid: string; name: string } | null>(null)
  const [gameTc, setGameTc] = useState<TimeControlPreset>(TIME_CONTROLS[5])
  const [color, setColor] = useState<Side | 'random'>('random')
  const [gameRated, setGameRated] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const challenges = useIncomingChallenges()
  const myGames = useMyGames()
  const active = myGames.filter((g) => g.status === 'active')
  const waiting = myGames.filter((g) => g.status === 'waiting')
  const recent = myGames.filter((g) => g.status === 'finished').slice(0, 6)

  const createGame = async () => {
    setBusy(true)
    setError(null)
    try {
      const id = await api.createGame(me, { timeControl: gameTc, color, rated: gameRated && !isGuest && gameTc.initial > 0, invite: friend?.uid ?? null })
      navigate(`game/${id}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setBusy(false)
    }
  }

  const accept = async (g: OnlineGame) => {
    try {
      await api.joinGame(g, me)
      navigate(`game/${g.id}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <div className="page online-lobby">
      <header className="lobby-header">
        <div>
          <h1>Online spielen</h1>
          <p className="muted">
            Angemeldet als <NameEditor uid={me.uid} name={me.name} />
            {isGuest && <span className="badge guest-badge">Gast</span>}
          </p>
        </div>
      </header>

      {challenges.length > 0 && (
        <section className="card online-card challenge-card">
          <h2>⚔ Herausforderungen</h2>
          {challenges.map((g) => {
            const from = g.names.w ?? g.names.b ?? 'Jemand'
            return (
              <div key={g.id} className="game-row">
                <span className="game-row-main">
                  <strong>{from}</strong> fordert dich heraus · {tcLabel(g.timeControl)} · {g.rated ? 'gewertet' : 'ungewertet'}
                </span>
                <Button variant="primary" className="btn-sm" onClick={() => accept(g)}>
                  Annehmen
                </Button>
                <Button variant="ghost" className="btn-sm" onClick={() => api.cancelGame(g.id)}>
                  Ablehnen
                </Button>
              </div>
            )
          })}
        </section>
      )}

      <div className="lobby-grid">
        <div className="lobby-main">
          <section className="card online-card">
            <div className="panel-header">
              <h2>🔎 Partie suchen</h2>
              <span className="muted small">Gegner mit gleicher Bedenkzeit und ähnlichem Rating</span>
            </div>
            <TcGrid value={searchTc} onChange={setSearchTc} disabled={!!mm.searching} />
            <RatedToggle value={searchRated && !isGuest} onChange={setSearchRated} disabled={isGuest || !!mm.searching} />
            {mm.searching ? (
              <div className="searching">
                <span className="spinner" />
                <span>
                  Suche Gegner für {tcLabel(mm.searching.tc)} … {Math.floor((Date.now() - mm.searching.since) / 1000)} s
                  <span className="muted small"> · dein Rating {ratingFor(profile, mm.searching.tc)}</span>
                </span>
                <Button variant="ghost" onClick={mm.cancel}>
                  Abbrechen
                </Button>
              </div>
            ) : (
              <Button variant="primary" className="btn-lg" onClick={() => mm.start(searchTc, searchRated && !isGuest)}>
                Spielen · {searchTc.label}
              </Button>
            )}
            {mm.error && <p className="form-error">{mm.error}</p>}
          </section>

          <section className="card online-card" id="friend-game">
            <div className="panel-header">
              <h2>{friend ? `⚔ ${friend.name} herausfordern` : '🔗 Freund per Link einladen'}</h2>
              {friend && (
                <Button variant="ghost" className="btn-sm" onClick={() => setFriend(null)}>
                  Stattdessen Link
                </Button>
              )}
            </div>
            <p className="muted small">
              {friend
                ? `${friend.name} bekommt die Herausforderung in der Lobby angezeigt.`
                : 'Du bekommst einen Link, den du verschicken kannst. Wer ihn zuerst öffnet, spielt gegen dich.'}
            </p>
            <TcGrid value={gameTc} onChange={setGameTc} withUnlimited />
            <div className="option-row">
              <span className="option-label">Deine Farbe</span>
              <div className="segmented">
                {(
                  [
                    ['w', '♔ Weiß'],
                    ['random', '⚄ Zufall'],
                    ['b', '♚ Schwarz'],
                  ] as const
                ).map(([c, label]) => (
                  <button key={c} className={color === c ? 'selected' : ''} onClick={() => setColor(c)}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <RatedToggle value={gameRated && !isGuest && gameTc.initial > 0} onChange={setGameRated} disabled={isGuest || gameTc.initial === 0} />
            <Button variant="primary" className="btn-lg" disabled={busy} onClick={createGame}>
              {friend ? 'Herausforderung senden' : 'Einladungslink erstellen'}
            </Button>
            {error && <p className="form-error">{error}</p>}
          </section>
        </div>

        <div className="lobby-side">
          {(active.length > 0 || waiting.length > 0) && (
            <section className="card online-card">
              <h2>Laufende Partien</h2>
              {active.map((g) => (
                <GameRow key={g.id} g={g} uid={me.uid} />
              ))}
              {waiting.map((g) => (
                <GameRow key={g.id} g={g} uid={me.uid} />
              ))}
            </section>
          )}

          <FriendsPanel
            onChallenge={(f) => {
              setFriend(f)
              document.getElementById('friend-game')?.scrollIntoView({ behavior: 'smooth' })
            }}
          />

          {recent.length > 0 && (
            <section className="card online-card">
              <h2>Letzte Partien</h2>
              {recent.map((g) => (
                <GameRow key={g.id} g={g} uid={me.uid} />
              ))}
            </section>
          )}
        </div>
      </div>
    </div>
  )
}

function GameRow({ g, uid }: { g: OnlineGame; uid: string }) {
  const my = api.colorOf(g, uid)
  const opp = my ? g.names[api.opposite(my)] : null
  let status: string
  if (g.status === 'waiting') status = g.invited ? 'wartet auf Annahme' : 'wartet auf Gegner'
  else if (g.status === 'active') status = api.turnOf(g) === my ? 'Du bist am Zug' : 'Gegner am Zug'
  else status = g.winner === null ? '½–½' : g.winner === my ? 'Gewonnen' : 'Verloren'
  const tone = g.status === 'finished' ? (g.winner === null ? 'draw' : g.winner === my ? 'win' : 'loss') : ''
  return (
    <Link to={`game/${g.id}`} className="game-row link">
      <span className="game-row-main">
        <strong>{opp ?? '…'}</strong>
        <span className="muted small"> · {tcLabel(g.timeControl)}</span>
      </span>
      <span className={`game-status ${tone}`}>{status}</span>
    </Link>
  )
}

function TcGrid({
  value,
  onChange,
  disabled,
  withUnlimited,
}: {
  value: TimeControlPreset
  onChange: (tc: TimeControlPreset) => void
  disabled?: boolean
  withUnlimited?: boolean
}) {
  const list = withUnlimited ? [...TIME_CONTROLS, UNLIMITED] : TIME_CONTROLS
  return (
    <div className="tc-grid">
      {list.map((tc) => (
        <button
          key={tc.key}
          disabled={disabled}
          className={`tc ${tcKey(tc) === tcKey(value) ? 'selected' : ''}`}
          onClick={() => onChange(tc)}
        >
          <span className="tc-label">{tc.label}</span>
          <span className="tc-cat">{tc.category}</span>
        </button>
      ))}
    </div>
  )
}

function RatedToggle({ value, onChange, disabled }: { value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className={`toggle ${disabled ? 'disabled' : ''}`}>
      <input type="checkbox" checked={value} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-track" />
      <span>Gewertet</span>
    </label>
  )
}

function NameEditor({ uid, name }: { uid: string; name: string }) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(name)
  const [error, setError] = useState<string | null>(null)
  if (!editing)
    return (
      <button className="name-edit" title="Namen ändern" onClick={() => (setValue(name), setEditing(true))}>
        <strong>{name}</strong> ✎
      </button>
    )
  return (
    <form
      className="name-form"
      onSubmit={async (e) => {
        e.preventDefault()
        try {
          await renameProfile(uid, value)
          setEditing(false)
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err))
        }
      }}
    >
      <input className="input input-sm" autoFocus value={value} maxLength={24} onChange={(e) => setValue(e.target.value)} />
      <Button type="submit" className="btn-sm">
        Speichern
      </Button>
      {error && <span className="form-error">{error}</span>}
    </form>
  )
}
