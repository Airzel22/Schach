import { useEffect, useState } from 'react'
import { NavLink, Route, Routes, useParams } from 'react-router-dom'
import { useAuth } from '../auth'
import { isFirebaseConfigured } from '../../lib/firebase'
import { CATEGORIES, type RatingCategory } from './categories'
import { isProvisional } from './glicko2'
import { RatingChart } from './RatingChart'
import { ensureUserProfile, getLeaderboard, getRatingHistory, getUserProfile } from './ratingService'
import { demoHistory, demoLeaderboard, demoProfile } from './demoData'
import type { CategoryRating, RatingHistoryEntry, UserProfile } from './types'
import './ratings.css'

/** Routen unter /profile: eigenes Profil, /profile/u/:uid fremdes Profil, /profile/leaderboard Rangliste */
export default function RatingsPage() {
  return (
    <div className="page rt-page">
      <div className="rt-tabs">
        <NavLink to="/profile" end className="rt-tab">
          Profil
        </NavLink>
        <NavLink to="/profile/leaderboard" className="rt-tab">
          Rangliste
        </NavLink>
      </div>
      {!isFirebaseConfigured && (
        <div className="rt-demo-note small">
          Vorschau mit Beispieldaten. Echte Ratings erscheinen, sobald Firebase eingerichtet ist und du online spielst.
        </div>
      )}
      <Routes>
        <Route index element={<OwnProfile />} />
        <Route path="u/:uid" element={<OtherProfile />} />
        <Route path="leaderboard" element={<Leaderboard />} />
      </Routes>
    </div>
  )
}

// ---------- Datenladen ----------

interface Loaded {
  profile: UserProfile | null
  history: RatingHistoryEntry[]
  error?: string
}

const DEMO: Loaded = { profile: demoProfile, history: demoHistory }

function useProfileData(uid: string | null): Loaded | null {
  const { user } = useAuth()
  const [state, setState] = useState<{ uid: string; data: Loaded } | null>(null)
  useEffect(() => {
    if (!isFirebaseConfigured || !uid) return
    let cancelled = false
    const load = async () => {
      let data: Loaded
      try {
        const profile = user && user.uid === uid ? await ensureUserProfile(user) : await getUserProfile(uid)
        data = { profile, history: profile ? await getRatingHistory(uid) : [] }
      } catch (e) {
        data = { profile: null, history: [], error: (e as Error).message }
      }
      if (!cancelled) setState({ uid, data })
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [uid, user])
  if (!isFirebaseConfigured) return DEMO
  return state && state.uid === uid ? state.data : null
}

// ---------- Profil ----------

function OwnProfile() {
  const { user, loading, signIn } = useAuth()
  const data = useProfileData(user?.uid ?? null)
  if (isFirebaseConfigured && !loading && !user) {
    return (
      <div className="card rt-empty">
        <h2>Melde dich an, um dein Profil zu sehen</h2>
        <p className="muted">Deine Ratings werden nach jeder Online-Partie gespeichert.</p>
        <button className="btn btn-primary" onClick={signIn}>
          Mit Google anmelden
        </button>
      </div>
    )
  }
  return <ProfileView data={data} />
}

function OtherProfile() {
  const { uid } = useParams()
  return <ProfileView data={useProfileData(uid ?? null)} />
}

function ProfileView({ data }: { data: Loaded | null }) {
  const [category, setCategory] = useState<RatingCategory>('blitz')
  if (!data) return <div className="muted">Lädt…</div>
  if (data.error) return <div className="card rt-empty">Profil konnte nicht geladen werden: {data.error}</div>
  if (!data.profile) return <div className="card rt-empty">Dieses Profil gibt es nicht.</div>

  const { profile, history } = data
  const catHistory = history.filter((h) => h.category === category)
  const r = profile.ratings[category]
  const best = catHistory.length ? Math.max(...catHistory.map((h) => Math.round(h.after.rating))) : null

  return (
    <>
      <header className="rt-header">
        {profile.photoURL ? (
          <img className="rt-avatar" src={profile.photoURL} alt="" referrerPolicy="no-referrer" />
        ) : (
          <div className="rt-avatar rt-avatar-fallback">{profile.displayName.slice(0, 1)}</div>
        )}
        <div>
          <h1>{profile.displayName}</h1>
          <span className="muted small">
            {CATEGORIES.reduce((n, c) => n + profile.ratings[c.id].games, 0)} gewertete Partien
          </span>
        </div>
      </header>

      <div className="rt-cards">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            className={`card rt-cat ${c.id === category ? 'active' : ''}`}
            onClick={() => setCategory(c.id)}
          >
            <span className="rt-cat-label">
              {c.icon} {c.label}
            </span>
            <RatingValue r={profile.ratings[c.id]} className="rt-cat-value" />
            <span className="muted small">{profile.ratings[c.id].games} Partien</span>
          </button>
        ))}
      </div>

      <section className="card rt-section">
        <div className="rt-section-head">
          <h2>Verlauf {CATEGORIES.find((c) => c.id === category)!.label}</h2>
          <div className="rt-stats small">
            <span className="rt-win">{r.wins} S</span>
            <span>{r.draws} R</span>
            <span className="rt-loss">{r.losses} N</span>
            {best !== null && <span className="muted">Höchstwert {best}</span>}
          </div>
        </div>
        <RatingChart history={catHistory} start={Math.round(r.rating)} />
      </section>

      {catHistory.length > 0 && (
        <section className="card rt-section">
          <h2>Letzte Partien</h2>
          <table className="rt-table">
            <thead>
              <tr>
                <th>Gegner</th>
                <th>Ergebnis</th>
                <th className="num">Rating</th>
                <th className="num">Datum</th>
              </tr>
            </thead>
            <tbody>
              {catHistory
                .slice(-15)
                .reverse()
                .map((h) => {
                  const d = Math.round(h.after.rating) - Math.round(h.before.rating)
                  return (
                    <tr key={h.gameId}>
                      <td>
                        <span className={`rt-color rt-color-${h.color}`} />
                        {h.opponentName} <span className="muted">({h.opponentRating})</span>
                      </td>
                      <td>{h.score === 1 ? 'Sieg' : h.score === 0 ? 'Niederlage' : 'Remis'}</td>
                      <td className="num">
                        {Math.round(h.after.rating)}{' '}
                        <span className={d > 0 ? 'rt-win' : d < 0 ? 'rt-loss' : 'muted'}>
                          {d > 0 ? `+${d}` : d < 0 ? `−${-d}` : '±0'}
                        </span>
                      </td>
                      <td className="num muted">{new Date(h.playedAt).toLocaleDateString('de-DE')}</td>
                    </tr>
                  )
                })}
            </tbody>
          </table>
        </section>
      )}
    </>
  )
}

function RatingValue({ r, className }: { r: CategoryRating; className?: string }) {
  return (
    <span
      className={className}
      title={isProvisional(r) ? 'Vorläufig: wird nach ein paar weiteren Partien genauer' : `± ${Math.round(r.rd * 2)}`}
    >
      {Math.round(r.rating)}
      {isProvisional(r) && <span className="rt-prov">?</span>}
    </span>
  )
}

// ---------- Rangliste ----------

function Leaderboard() {
  const { user } = useAuth()
  const [category, setCategory] = useState<RatingCategory>('blitz')
  const [state, setState] = useState<{ category: RatingCategory; rows: UserProfile[] | null; error?: string }>()

  useEffect(() => {
    if (!isFirebaseConfigured) return
    let cancelled = false
    getLeaderboard(category)
      .then((rows) => {
        if (!cancelled) setState({ category, rows })
      })
      .catch((e: Error) => {
        if (!cancelled) setState({ category, rows: null, error: e.message })
      })
    return () => {
      cancelled = true
    }
  }, [category])

  const current = state?.category === category ? state : undefined
  const rows = isFirebaseConfigured ? (current?.rows ?? null) : demoLeaderboard(category)
  const error = current?.error

  return (
    <>
      <h1>Rangliste</h1>
      <div className="rt-seg">
        {CATEGORIES.map((c) => (
          <button key={c.id} className={c.id === category ? 'active' : ''} onClick={() => setCategory(c.id)}>
            {c.icon} {c.label}
          </button>
        ))}
      </div>
      <section className="card rt-section">
        {error ? (
          <p className="muted">Rangliste konnte nicht geladen werden: {error}</p>
        ) : !rows ? (
          <p className="muted">Lädt…</p>
        ) : rows.length === 0 ? (
          <p className="muted">Noch niemand hat in dieser Kategorie gewertet gespielt.</p>
        ) : (
          <table className="rt-table">
            <thead>
              <tr>
                <th className="num">#</th>
                <th>Spieler</th>
                <th className="num">Rating</th>
                <th className="num">Partien</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p, i) => (
                <tr key={p.uid} className={p.uid === user?.uid ? 'rt-me' : ''}>
                  <td className="num rt-rank">{i + 1}</td>
                  <td>
                    {isFirebaseConfigured ? <NavLink to={`/profile/u/${p.uid}`}>{p.displayName}</NavLink> : p.displayName}
                  </td>
                  <td className="num">
                    <RatingValue r={p.ratings[category]} />
                  </td>
                  <td className="num muted">{p.ratings[category].games}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  )
}
