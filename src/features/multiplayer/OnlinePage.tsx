import { useEffect, useState } from 'react'
import { Link, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { useAuth } from '../auth'
import * as api from './api'
import { GamePage } from './GamePage'
import { useMe, useServerTimeSync } from './hooks'
import { Lobby } from './Lobby'
import { SignInCard } from './SignInCard'
import './online.css'

export default function OnlinePage() {
  useServerTimeSync()
  return (
    <Routes>
      <Route index element={<RequireLogin>{<Lobby />}</RequireLogin>} />
      <Route path="game/:id" element={<GamePage />} />
      <Route path="add/:uid" element={<RequireLogin>{<AddFriend />}</RequireLogin>} />
    </Routes>
  )
}

function RequireLogin({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="page muted">Lädt…</div>
  if (!user)
    return (
      <div className="page">
        <SignInCard />
      </div>
    )
  return <>{children}</>
}

/** Freundeslink: /play/online/add/{uid} */
function AddFriend() {
  const { uid = '' } = useParams()
  const me = useMe()!
  const navigate = useNavigate()
  const [name, setName] = useState<string | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.getUserName(uid).then(setName).catch(() => setName(null))
  }, [uid])

  if (name === undefined) return <div className="page muted">Lädt…</div>
  return (
    <div className="page">
      <div className="card online-signin">
        <div className="cs-icon">🤝</div>
        {name === null ? (
          <h1>Spieler nicht gefunden</h1>
        ) : uid === me.uid ? (
          <>
            <h1>Das ist dein eigener Freundeslink</h1>
            <p className="muted">Schick ihn an Freunde, damit sie dich hinzufügen können.</p>
          </>
        ) : (
          <>
            <h1>{name} als Freund hinzufügen?</h1>
            <Button
              variant="primary"
              className="btn-lg"
              onClick={() =>
                api
                  .sendFriendRequest(me, { uid, name })
                  .then(() => navigate('/play/online'))
                  .catch((e) => setError(String(e.message ?? e)))
              }
            >
              Freundschaftsanfrage senden
            </Button>
          </>
        )}
        {error && <p className="form-error">{error}</p>}
        <Link to="/play/online" className="btn btn-ghost">
          Zur Lobby
        </Link>
      </div>
    </div>
  )
}
