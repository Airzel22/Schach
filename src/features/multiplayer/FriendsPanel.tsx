import { useEffect, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { useAuth } from '../auth'
import * as api from './api'
import { useFriendships, useMe } from './hooks'

interface Props {
  /** Freund herausfordern (öffnet Partie-Einstellungen). */
  onChallenge: (friend: { uid: string; name: string }) => void
}

export function FriendsPanel({ onChallenge }: Props) {
  const me = useMe()!
  const { user } = useAuth()
  const { friends, incoming, outgoing } = useFriendships()
  const [q, setQ] = useState('')
  const [results, setResults] = useState<{ uid: string; displayName: string }[]>([])
  const [copied, setCopied] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    if (q.trim().length < 2) {
      setResults([])
      return
    }
    const t = setTimeout(() => {
      api.searchUsers(q, me.uid).then(setResults).catch((e) => setMsg(String(e.message ?? e)))
    }, 250)
    return () => clearTimeout(t)
  }, [q, me.uid])

  const known = new Set([...friends, ...incoming, ...outgoing].map((f) => f.uid))
  const friendLink = `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}/play/online/add/${me.uid}`

  const add = async (uid: string, name: string) => {
    try {
      await api.sendFriendRequest(me, { uid, name })
      setMsg(`Anfrage an ${name} gesendet.`)
      setQ('')
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <section className="card online-card friends-panel">
      <div className="panel-header">
        <h2>Freunde</h2>
        <span className="badge">{friends.length}</span>
      </div>

      {incoming.length > 0 && (
        <div className="friend-group">
          <h3>Anfragen</h3>
          {incoming.map((f) => (
            <div key={f.id} className="friend-row">
              <span className="friend-avatar">{f.name[0]}</span>
              <span className="friend-name">{f.name}</span>
              <Button variant="primary" className="btn-sm" onClick={() => api.acceptFriendRequest(f.id, me)}>
                Annehmen
              </Button>
              <Button variant="ghost" className="btn-sm" title="Ablehnen" onClick={() => api.removeFriendship(f.id)}>
                ✕
              </Button>
            </div>
          ))}
        </div>
      )}

      <div className="friend-group">
        {friends.length === 0 && <p className="muted small">Noch keine Freunde. Suche nach Namen oder teile deinen Freundeslink.</p>}
        {friends.map((f) => (
          <div key={f.id} className="friend-row">
            <span className="friend-avatar">{f.name[0]}</span>
            <span className="friend-name">{f.name}</span>
            <Button className="btn-sm" onClick={() => onChallenge(f)}>
              ⚔ Herausfordern
            </Button>
            <Button
              variant="ghost"
              className="btn-sm"
              title="Freund entfernen"
              onClick={() => confirm(`${f.name} aus der Freundesliste entfernen?`) && api.removeFriendship(f.id)}
            >
              ✕
            </Button>
          </div>
        ))}
        {outgoing.map((f) => (
          <div key={f.id} className="friend-row pending">
            <span className="friend-avatar">{f.name[0]}</span>
            <span className="friend-name">{f.name}</span>
            <span className="muted small">angefragt</span>
            <Button variant="ghost" className="btn-sm" title="Anfrage zurückziehen" onClick={() => api.removeFriendship(f.id)}>
              ✕
            </Button>
          </div>
        ))}
      </div>

      <div className="friend-group">
        <h3>Freund hinzufügen</h3>
        <input className="input" placeholder="Name suchen…" value={q} onChange={(e) => setQ(e.target.value)} />
        {results.map((u) => (
          <div key={u.uid} className="friend-row">
            <span className="friend-avatar">{u.displayName[0]}</span>
            <span className="friend-name">{u.displayName}</span>
            {known.has(u.uid) ? (
              <span className="muted small">schon verbunden</span>
            ) : (
              <Button className="btn-sm" onClick={() => add(u.uid, u.displayName)}>
                + Hinzufügen
              </Button>
            )}
          </div>
        ))}
        {q.trim().length >= 2 && results.length === 0 && <p className="muted small">Niemand gefunden.</p>}
        <button
          className="link-box"
          onClick={() => {
            navigator.clipboard?.writeText(friendLink)
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          }}
          title="Freundeslink kopieren"
        >
          <span className="link-text">{friendLink}</span>
          <span className="link-copy">{copied ? '✓ Kopiert' : 'Kopieren'}</span>
        </button>
        {user?.isAnonymous && <p className="muted small">Tipp: Als Gast geht die Freundesliste verloren, wenn du dich abmeldest.</p>}
        {msg && <p className="muted small">{msg}</p>}
      </div>
    </section>
  )
}
