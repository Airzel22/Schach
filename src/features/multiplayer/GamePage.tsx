import { Chess, type Move } from 'chess.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { GameBoard } from '../../components/board/GameBoard'
import { MoveList } from '../../components/board/MoveList'
import { PlayerBar } from '../../components/board/PlayerBar'
import { Button } from '../../components/ui/Button'
import { materialInfo } from '../../game/material'
import { useAuth } from '../auth'
import { CATEGORIES, recordGameResult, type RecordResult } from '../ratings'
import * as api from './api'
import { ChatPanel } from './ChatPanel'
import { emitOnlineGameFinished } from './events'
import { AnalyseOnlineLink } from '../analysis/AnalyseLink'
import { useMe, useTicker } from './hooks'
import { SignInCard } from './SignInCard'
import { formatClock, tcLabel } from './timeControls'
import type { OnlineGame, Side } from './types'
// Brett-Layout (Spielerleisten, Seitenpanel) teilen wir mit dem Bot-Spiel
import '../play-bot/play-bot.css'

export function GamePage() {
  const { id = '' } = useParams()
  const [game, setGame] = useState<OnlineGame | null | undefined>(undefined)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    setGame(undefined)
    return api.watchGame(id, setGame, (e) => setLoadError(e.message))
  }, [id])

  if (loadError) return <Notice title="Partie konnte nicht geladen werden">{loadError}</Notice>
  if (game === undefined) return <div className="page muted">Partie wird geladen…</div>
  if (game === null)
    return <Notice title="Partie nicht gefunden">Die Einladung wurde zurückgezogen oder abgelehnt, oder der Link ist falsch.</Notice>
  if (game.status === 'waiting') return <WaitingRoom game={game} />
  return <OnlineBoard game={game} />
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="page">
      <div className="card online-signin">
        <h1>{title}</h1>
        <p className="muted">{children}</p>
        <Link to="/play/online" className="btn btn-primary btn-lg">
          Zur Lobby
        </Link>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ Warteraum

function WaitingRoom({ game }: { game: OnlineGame }) {
  const { user, loading } = useAuth()
  const me = useMe()
  const navigate = useNavigate()
  const location = useLocation()
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const creatorName = game.names.w ?? game.names.b ?? 'Jemand'
  const creatorColor: Side = game.white ? 'w' : 'b'
  const isCreator = user?.uid === game.createdBy
  const isInvited = !!game.invited && user?.uid === game.invited
  const autoJoin = (location.state as { autoJoin?: boolean } | null)?.autoJoin

  const join = async () => {
    if (!me) return
    try {
      await api.joinGame(game, me)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  // Revanche: der Eingeladene tritt automatisch bei
  useEffect(() => {
    if (autoJoin && isInvited && me) join()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoJoin, isInvited, !!me])

  if (loading) return <div className="page muted">Lädt…</div>

  if (isCreator) {
    const link = window.location.href
    return (
      <div className="page">
        <div className="card online-signin waiting-card">
          <span className="spinner big" />
          <h1>{game.invited ? 'Warte auf Annahme…' : 'Warte auf deinen Gegner…'}</h1>
          <p className="muted">
            {tcLabel(game.timeControl)} · {game.rated ? 'gewertet' : 'ungewertet'} · du spielst {creatorColor === 'w' ? 'Weiß' : 'Schwarz'}
          </p>
          {!game.invited && (
            <>
              <p>Schick diesen Link an deinen Freund. Die Partie startet, sobald er ihn öffnet.</p>
              <button
                className="link-box"
                onClick={() => {
                  navigator.clipboard?.writeText(link)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 1500)
                }}
              >
                <span className="link-text">{link}</span>
                <span className="link-copy">{copied ? '✓ Kopiert' : 'Kopieren'}</span>
              </button>
              {'share' in navigator && (
                <Button onClick={() => navigator.share({ title: 'Schach mit mir!', url: link }).catch(() => {})}>Teilen…</Button>
              )}
            </>
          )}
          <Button
            variant="ghost"
            onClick={async () => {
              await api.cancelGame(game.id)
              navigate('/play/online')
            }}
          >
            Einladung zurückziehen
          </Button>
        </div>
      </div>
    )
  }

  if (!user)
    return (
      <div className="page">
        <SignInCard
          title={`${creatorName} lädt dich ein`}
          text={`${tcLabel(game.timeControl)}. Melde dich an oder spiel als Gast, um die Partie anzunehmen.`}
        />
      </div>
    )

  if (game.invited && !isInvited) return <Notice title="Private Herausforderung">Diese Partie ist für jemand anderen gedacht.</Notice>

  return (
    <div className="page">
      <div className="card online-signin">
        <div className="cs-icon">⚔</div>
        <h1>{creatorName} fordert dich heraus</h1>
        <p className="muted">
          {tcLabel(game.timeControl)} · {game.rated ? 'gewertet' : 'ungewertet'} · du spielst {creatorColor === 'w' ? 'Schwarz' : 'Weiß'}
        </p>
        <Button variant="primary" className="btn-lg" onClick={join}>
          Annehmen und spielen
        </Button>
        {isInvited && (
          <Button
            variant="ghost"
            onClick={async () => {
              await api.cancelGame(game.id)
              navigate('/play/online')
            }}
          >
            Ablehnen
          </Button>
        )}
        {error && <p className="form-error">{error}</p>}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ Brett

function OnlineBoard({ game: g }: { game: OnlineGame }) {
  const { user } = useAuth()
  const me = useMe()
  const navigate = useNavigate()
  const myColor = api.colorOf(g, user?.uid)
  const [flipped, setFlipped] = useState(false)
  const [view, setView] = useState<number | null>(null) // null = aktuelle Stellung
  const [error, setError] = useState<string | null>(null)
  const [confirmResign, setConfirmResign] = useState(false)

  // Alle Stellungen aus der SAN-Liste aufbauen
  const { history, final } = useMemo(() => {
    const c = new Chess()
    const h: Move[] = []
    for (const san of g.moves) h.push(c.move(san))
    return { history: h, final: c }
  }, [g.moves])
  const ply = view ?? history.length
  const shown = useMemo(() => {
    if (ply === history.length) return final
    const c = new Chess()
    for (const m of history.slice(0, ply)) c.move(m.san)
    return c
  }, [ply, history, final])
  const material = useMemo(() => materialInfo(shown), [shown])

  const live = g.status === 'active'
  const timed = g.timeControl.initial > 0
  useTicker(live && timed, 100)
  const clocks = api.liveClocks(g)
  const turn = api.turnOf(g)

  // Neue Züge: zur aktuellen Stellung springen
  useEffect(() => {
    setView(null)
  }, [g.moves.length])

  // Zeitüberschreitung des Gegners melden (Regeln prüfen die Serverzeit, daher ggf. erneut versuchen)
  const claimedAt = useRef<number>(0)
  const oppOut = live && timed && myColor && turn !== myColor && g.moves.length >= 2 && clocks[turn] <= 0
  useEffect(() => {
    if (!oppOut || Date.now() - claimedAt.current < 1500) return
    claimedAt.current = Date.now()
    api.claimTimeout(g, user!.uid).catch(() => {})
  })

  // Hook für Ratings & Co.: Partie ist (live beobachtet) zu Ende gegangen
  const prevStatus = useRef(g.status)
  useEffect(() => {
    const was = prevStatus.current
    prevStatus.current = g.status
    if (was === 'active' && g.status === 'finished' && myColor && user && g.result && g.white && g.black) {
      emitOnlineGameFinished({
        gameId: g.id,
        mode: g.mode,
        rated: g.rated,
        timeControl: g.timeControl,
        white: g.white,
        black: g.black,
        result: g.result,
        winner: g.winner,
        reason: g.reason ?? '',
        moves: g.moves,
        myColor,
        myUid: user.uid,
      })
    }
  }, [g, myColor, user])

  // Rating eintragen (idempotent, auch wenn die Partie endete, während man weg war)
  const [rating, setRating] = useState<RecordResult | null>(null)
  const finishedRated = g.status === 'finished' && g.rated && !!myColor && !!user && !user.isAnonymous
  useEffect(() => {
    if (!finishedRated) return
    recordGameResult(g.id, user!.uid)
      .then(setRating)
      .catch((e) => console.warn('Rating konnte nicht eingetragen werden', e))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finishedRated, g.id])

  // Revanche angenommen (während die Seite offen ist) → zur neuen Partie
  const initialRematch = useRef(g.rematchGameId)
  useEffect(() => {
    if (g.rematchGameId && g.rematchGameId !== initialRematch.current && myColor) navigate(`/play/online/game/${g.rematchGameId}`, { state: { autoJoin: true } })
  }, [g.rematchGameId, myColor, navigate])

  // Pfeiltasten zum Durchblättern
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setView(Math.max(0, ply - 1))
      if (e.key === 'ArrowRight') setView(ply + 1 >= history.length ? null : ply + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ply, history.length])

  const run = (p: Promise<unknown>) =>
    p.catch((e) => {
      setError(e instanceof Error ? e.message : String(e))
      setTimeout(() => setError(null), 4000)
    })

  const onMove = (m: { from: string; to: string; promotion?: string }) => {
    if (!user || !live || view !== null) return false
    const probe = new Chess(final.fen())
    let mv: Move
    try {
      mv = probe.move(m)
    } catch {
      return false
    }
    run(api.sendMove(g, user.uid, mv.san))
    return true
  }

  const orientation = ((myColor ?? 'w') === 'w') !== flipped ? 'white' : 'black'
  const top: Side = orientation === 'white' ? 'b' : 'w'
  const bar = (c: Side) => (
    <div className="online-bar">
      <PlayerBar
        name={g.names[c] ?? '…'}
        avatar={(g.names[c] ?? '?')[0]}
        color={c}
        captured={material.captured[c]}
        advantage={c === 'w' ? material.balance : -material.balance}
        active={live && turn === c}
      />
      {timed && (
        <div className={`clock ${live && turn === c ? 'running' : ''} ${clocks[c] < 20_000 ? 'low' : ''}`}>
          {formatClock(clocks[c])}
        </div>
      )}
    </div>
  )

  const resultText =
    g.status === 'aborted'
      ? 'Partie abgebrochen'
      : g.status === 'finished'
        ? g.winner === null
          ? `Remis · ${g.reason}`
          : myColor
            ? g.winner === myColor
              ? `Du hast gewonnen! · ${g.reason}`
              : `${g.names[g.winner] ?? 'Gegner'} hat gewonnen · ${g.reason}`
            : `${g.names[g.winner] ?? (g.winner === 'w' ? 'Weiß' : 'Schwarz')} gewinnt · ${g.reason}`
        : null

  const oppColor = myColor ? api.opposite(myColor) : null
  const drawOfferedToMe = live && !!myColor && g.drawOffer === oppColor
  const iOfferedDraw = live && !!myColor && g.drawOffer === myColor
  const canAbort = live && g.moves.length < 2

  return (
    <div className="play-layout">
      <div className="board-column">
        {bar(top)}
        <GameBoard
          game={shown}
          lastMove={history[ply - 1]}
          orientation={orientation}
          playerColor={live && myColor && view === null ? myColor : null}
          allowPremoves
          onMove={onMove}
        />
        {bar(api.opposite(top))}
      </div>

      <aside className="side-panel card online-side">
        <div className="panel-header">
          <h2>{myColor ? 'Online-Partie' : 'Zuschauen'}</h2>
          <span className="badge">
            {tcLabel(g.timeControl)}
            {g.rated ? ' · gewertet' : ''}
          </span>
        </div>

        {resultText && (
          <div className="result-banner">
            {resultText}
            {rating && (
              <div className="rating-delta">
                {CATEGORIES.find((c) => c.id === rating.category)?.label}: {rating.after}{' '}
                <span className={rating.delta >= 0 ? 'up' : 'down'}>
                  ({rating.delta >= 0 ? '+' : ''}
                  {rating.delta})
                </span>
              </div>
            )}
            {g.status === 'finished' && <AnalyseOnlineLink game={g} myColor={myColor ?? null} />}
          </div>
        )}
        {live && myColor && (
          <div className="turn-banner">
            {turn === myColor ? 'Du bist am Zug' : `${g.names[turn] ?? 'Gegner'} ist am Zug`}
            {g.moves.length < 2 && timed && <span className="muted small"> · Uhr startet nach dem ersten Zugpaar</span>}
          </div>
        )}
        {drawOfferedToMe && (
          <div className="info-banner offer">
            <span>{g.names[oppColor!]} bietet Remis an.</span>
            <Button variant="primary" className="btn-sm" onClick={() => run(api.acceptDraw(g))}>
              Annehmen
            </Button>
            <Button variant="ghost" className="btn-sm" onClick={() => run(api.declineDraw(g))}>
              Ablehnen
            </Button>
          </div>
        )}
        {view !== null && live && (
          <div className="info-banner">
            Du schaust dir eine frühere Stellung an.{' '}
            <button className="inline-link" onClick={() => setView(null)}>
              Zur aktuellen Stellung
            </button>
          </div>
        )}
        {error && <p className="form-error">{error}</p>}

        <MoveList moves={history} cursor={ply} onSelect={(p) => setView(p >= history.length ? null : p)} />

        <div className="nav-row">
          <Button variant="ghost" title="Zum Anfang" onClick={() => setView(0)}>⏮</Button>
          <Button variant="ghost" title="Zurück (←)" onClick={() => setView(Math.max(0, ply - 1))}>◀</Button>
          <Button variant="ghost" title="Vor (→)" onClick={() => setView(ply + 1 >= history.length ? null : ply + 1)}>▶</Button>
          <Button variant="ghost" title="Zum Ende" onClick={() => setView(null)}>⏭</Button>
          <Button variant="ghost" title="Brett drehen" onClick={() => setFlipped((f) => !f)}>⟲</Button>
        </div>

        {myColor && me && <ChatPanel gameId={g.id} me={me} />}

        {live && myColor && (
          <div className="action-row">
            {canAbort ? (
              <Button onClick={() => run(api.abort(g))}>✕ Abbrechen</Button>
            ) : (
              <Button disabled={iOfferedDraw || drawOfferedToMe} onClick={() => run(api.offerDraw(g, user!.uid))}>
                {iOfferedDraw ? 'Remis angeboten' : '½ Remis anbieten'}
              </Button>
            )}
            {confirmResign ? (
              <Button
                variant="primary"
                onClick={() => {
                  setConfirmResign(false)
                  run(api.resign(g, user!.uid))
                }}
              >
                Wirklich aufgeben?
              </Button>
            ) : (
              <Button onClick={() => setConfirmResign(true)} disabled={canAbort}>
                🏳 Aufgeben
              </Button>
            )}
          </div>
        )}

        {!live && myColor && me && (
          <div className="action-row">
            {g.rematchOffer === oppColor ? (
              <Button variant="primary" onClick={() => run(api.acceptRematch(g, me).then((nid) => navigate(`/play/online/game/${nid}`)))}>
                Revanche annehmen
              </Button>
            ) : (
              <Button disabled={g.rematchOffer === myColor} onClick={() => run(api.offerRematch(g, me.uid))}>
                {g.rematchOffer === myColor ? 'Revanche angeboten' : '↻ Revanche'}
              </Button>
            )}
            <Button variant="primary" onClick={() => navigate('/play/online')}>
              Neue Partie
            </Button>
          </div>
        )}
      </aside>
    </div>
  )
}
