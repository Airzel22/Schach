import { useEffect, useMemo, useState } from 'react'
import { Link, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { getEngine } from '../../engine/stockfish'
import { isProvisional } from '../ratings/glicko2'
import { findPuzzle, loadAround, loadDaily } from './data'
import { dayNumber, parsePuzzle, pickDaily, pickPuzzle, type ParsedPuzzle, type Puzzle } from './logic'
import { PuzzleBoard } from './PuzzleBoard'
import { markDaily, recordAttempt, setStartRating, themeStats, usePuzzleState } from './store'
import { THEME_GROUPS, THEMES, themeLabel } from './themes'
import '../play-bot/play-bot.css'
import './puzzles.css'

/** Taktik-Puzzles: Übersicht /train/puzzles, Training /play, Tagespuzzle /daily, Themen /themes, einzelnes Puzzle /p/:id */
export default function PuzzlesPage() {
  useEffect(() => {
    getEngine()
  }, [])
  return (
    <Routes>
      <Route index element={<PuzzleHub />} />
      <Route path="play" element={<RatedTraining />} />
      <Route path="daily" element={<DailyPuzzle />} />
      <Route path="themes" element={<ThemePicker />} />
      <Route path="p/:id" element={<SinglePuzzle />} />
    </Routes>
  )
}

const START_LEVELS = [
  { rating: 800, label: 'Einsteiger', text: 'Ich kenne die Regeln.' },
  { rating: 1100, label: 'Grundkenntnisse', text: 'Ich spiele ab und zu.' },
  { rating: 1500, label: 'Fortgeschritten', text: 'Ich spiele regelmäßig.' },
  { rating: 1900, label: 'Stark', text: 'Vereinsspieler oder besser.' },
]

function RatingValue({ value, provisional }: { value: number; provisional?: boolean }) {
  return (
    <>
      {Math.round(value)}
      {provisional && <span className="muted" title="Vorläufig: noch wenige Puzzles gelöst">?</span>}
    </>
  )
}

function Delta({ delta }: { delta: number | null }) {
  if (delta === null) return <span className="muted small">ungewertet</span>
  return <span className={delta >= 0 ? 'pz-plus' : 'pz-minus'}>{delta >= 0 ? `+${delta}` : `−${Math.abs(delta)}`}</span>
}

function PuzzleHub() {
  const st = usePuzzleState()
  const stats = useMemo(() => themeStats(st.history), [st.history])
  const firstTries = useMemo(() => new Set(st.history.map((h) => h.id)).size, [st.history])
  const solved = st.history.filter((h) => h.ok).length
  const today = dayNumber()
  const weak = stats.slice(0, 3)
  const strong = [...stats].reverse().slice(0, 3).filter((s) => !weak.includes(s))
  const curve = st.history.filter((h) => h.after !== undefined).map((h) => h.after as number)

  if (!st.rating) {
    return (
      <div className="page">
        <header className="op-hero">
          <h1>🧩 Taktik-Puzzles</h1>
          <p className="muted">
            Über 8.000 ausgewählte Aufgaben aus echten Partien. Die Schwierigkeit passt sich deinem Puzzle-Rating an: löst du
            eine Aufgabe, steigt es, sonst sinkt es.
          </p>
        </header>
        <h2>Wie stark bist du ungefähr?</h2>
        <p className="muted small">Nur ein Startwert. Nach ein paar Puzzles stimmt dein Rating von selbst.</p>
        <div className="pz-levels">
          {START_LEVELS.map((l) => (
            <button key={l.rating} className="card pz-level" onClick={() => setStartRating(l.rating)}>
              <strong>{l.label}</strong>
              <span className="muted small">{l.text}</span>
              <span className="badge">Start {l.rating}</span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <header className="op-hero">
        <h1>🧩 Taktik-Puzzles</h1>
        <p className="muted">Finde den besten Zug. Gewertet wird immer nur dein erster Versuch.</p>
      </header>

      <div className="pz-stats">
        <div className="card pz-stat">
          <span className="muted small">Puzzle-Rating</span>
          <strong className="pz-big">
            <RatingValue value={st.rating.rating} provisional={isProvisional(st.rating)} />
          </strong>
          <Sparkline values={curve} />
        </div>
        <div className="card pz-stat">
          <span className="muted small">Gelöst</span>
          <strong className="pz-big">{solved}</strong>
          <span className="muted small">{firstTries ? `${Math.round((st.history.filter((h) => h.ok).length / st.history.length) * 100)} % Erfolgsquote` : 'noch keine'}</span>
        </div>
        <div className="card pz-stat">
          <span className="muted small">Serie</span>
          <strong className="pz-big">🔥 {st.streak}</strong>
          <span className="muted small">Rekord {st.bestStreak}</span>
        </div>
      </div>

      <div className="home-grid pz-modes">
        <Link to="play" className="home-card card primary">
          <span className="home-icon">⚡</span>
          <h2>Puzzles lösen</h2>
          <p className="muted">Gemischte Aufgaben passend zu deinem Rating.</p>
        </Link>
        <Link to="daily" className="home-card card">
          <span className="home-icon">📅</span>
          <h2>Tagespuzzle {today in st.daily && (st.daily[today] ? '✅' : '❌')}</h2>
          <p className="muted">Jeden Tag ein neues, besonders schönes Puzzle.</p>
        </Link>
        <Link to="themes" className="home-card card">
          <span className="home-icon">🎯</span>
          <h2>Nach Thema</h2>
          <p className="muted">Gezielt Gabeln, Fesselungen, Opfer oder Mattbilder üben.</p>
        </Link>
        <Link to="/train/mates" className="home-card card">
          <span className="home-icon">♛</span>
          <h2>Mattübungen</h2>
          <p className="muted">Matt in 1, 2, 3 und die Grundmatts gegen Stockfish.</p>
        </Link>
      </div>

      <section className="pz-section">
        <h2>Deine Stärken und Schwächen</h2>
        {stats.length === 0 ? (
          <p className="muted">Löse ein paar Puzzles, dann siehst du hier, welche Motive dir liegen und welche du üben solltest.</p>
        ) : (
          <div className="pz-sw">
            <div className="card pz-sw-col">
              <h3>Hier verlierst du am meisten</h3>
              {weak.map((s) => (
                <ThemeRow key={s.theme} stat={s} />
              ))}
            </div>
            <div className="card pz-sw-col">
              <h3>Das kannst du gut</h3>
              {strong.length ? strong.map((s) => <ThemeRow key={s.theme} stat={s} />) : <p className="muted small">Noch zu wenige Daten.</p>}
            </div>
          </div>
        )}
      </section>

      {st.history.length > 0 && (
        <section className="pz-section">
          <h2>Zuletzt gelöst</h2>
          <div className="pz-recent">
            {[...st.history]
              .reverse()
              .slice(0, 12)
              .map((h, i) => (
                <Link key={`${h.id}-${i}`} to={`p/${h.id}`} className={`pz-chip ${h.ok ? 'ok' : 'fail'}`} title={h.themes.map(themeLabel).join(', ')}>
                  {h.ok ? '✓' : '✗'} {h.r}
                </Link>
              ))}
          </div>
        </section>
      )}
    </div>
  )
}

function ThemeRow({ stat }: { stat: { theme: string; tries: number; solved: number; rate: number } }) {
  return (
    <div className="pz-theme-row">
      <div>
        <strong>{themeLabel(stat.theme)}</strong>
        <div className="muted small">
          {stat.solved}/{stat.tries} gelöst · {THEMES[stat.theme]?.text}
        </div>
      </div>
      <div className="pz-rate">{Math.round(stat.rate * 100)} %</div>
      <Link to={`play?theme=${stat.theme}`} className="btn btn-secondary">
        Üben
      </Link>
    </div>
  )
}

function Sparkline({ values }: { values: number[] }) {
  const pts = values.slice(-40)
  if (pts.length < 2) return <span className="muted small">Verlauf nach ein paar Puzzles</span>
  const min = Math.min(...pts)
  const max = Math.max(...pts)
  const span = Math.max(20, max - min)
  const d = pts.map((v, i) => `${i ? 'L' : 'M'}${((i / (pts.length - 1)) * 160).toFixed(1)},${(36 - ((v - min) / span) * 32).toFixed(1)}`).join(' ')
  return (
    <svg className="pz-spark" viewBox="0 0 160 40" aria-label="Rating-Verlauf">
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  )
}

/** Gewertetes Training, optional auf ein Thema beschränkt (?theme=fork) */
function RatedTraining() {
  const [params] = useSearchParams()
  const theme = params.get('theme') ?? undefined
  const st = usePuzzleState()
  const navigate = useNavigate()
  const [puzzle, setPuzzle] = useState<ParsedPuzzle | null>(null)
  const [delta, setDelta] = useState<number | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const rating = st.rating?.rating ?? 1500

  const next = async () => {
    try {
      const s = st
      const pool = await loadAround(s.rating?.rating ?? 1500, theme ? 2 : 1)
      const seen = new Set(s.history.map((h) => h.id))
      const p = pickPuzzle(pool, s.rating?.rating ?? 1500, { seen, theme, exclude: puzzle?.id })
      if (!p) {
        setError('Für dieses Thema gibt es in deinem Bereich keine Puzzles.')
        return
      }
      setDelta(undefined)
      setPuzzle(parsePuzzle(p))
    } catch (e) {
      setError(String(e))
    }
  }

  useEffect(() => {
    if (!st.rating) navigate('/train/puzzles', { replace: true })
    else void next()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme])

  if (error) return <div className="page muted">{error}</div>
  if (!puzzle) return <div className="page muted">Puzzle wird geladen…</div>

  return (
    <PuzzleBoard
      key={puzzle.id}
      puzzle={puzzle}
      onResult={(ok) => setDelta(recordAttempt(puzzle, ok, true))}
      title={
        <div>
          <Link to="/train/puzzles" className="muted small">
            ← Puzzles
          </Link>
          <h2>{theme ? themeLabel(theme) : 'Puzzle-Training'}</h2>
        </div>
      }
      info={
        <div className="pz-rating-line">
          <span>
            Dein Rating <strong>{Math.round(rating)}</strong> {delta !== undefined && <Delta delta={delta} />}
          </span>
          <span className="muted">
            {delta !== undefined ? `Puzzle ${puzzle.rating}` : 'Puzzle ?'} · 🔥 {st.streak}
          </span>
        </div>
      }
      onNext={() => void next()}
    />
  )
}

function DailyPuzzle() {
  const [puzzle, setPuzzle] = useState<ParsedPuzzle | null>(null)
  const [delta, setDelta] = useState<number | null | undefined>(undefined)
  const st = usePuzzleState()
  const navigate = useNavigate()
  const day = dayNumber()

  useEffect(() => {
    loadDaily().then((list) => {
      const p = pickDaily(list)
      if (p) setPuzzle(parsePuzzle(p))
    })
  }, [])

  if (!puzzle) return <div className="page muted">Tagespuzzle wird geladen…</div>
  const done = day in st.daily
  return (
    <PuzzleBoard
      key={puzzle.id}
      puzzle={puzzle}
      onResult={(ok) => {
        if (!done) {
          markDaily(day, ok)
          setDelta(st.rating ? recordAttempt(puzzle, ok, true) : null)
        }
      }}
      title={
        <div>
          <Link to="/train/puzzles" className="muted small">
            ← Puzzles
          </Link>
          <h2>📅 Tagespuzzle {new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}</h2>
        </div>
      }
      info={
        <div className="pz-rating-line">
          <span className="muted">Rating {puzzle.rating}</span>
          {done && delta === undefined && <span className="muted small">heute schon gespielt (ungewertet)</span>}
          {delta !== undefined && <Delta delta={delta} />}
        </div>
      }
      onNext={() => navigate('/train/puzzles/play')}
      nextLabel="Weiter trainieren"
    />
  )
}

function SinglePuzzle() {
  const { id = '' } = useParams()
  const [puzzle, setPuzzle] = useState<ParsedPuzzle | null | undefined>(undefined)
  const navigate = useNavigate()
  useEffect(() => {
    findPuzzle(id).then((p?: Puzzle) => setPuzzle(p ? parsePuzzle(p) : null))
  }, [id])
  if (puzzle === undefined) return <div className="page muted">Puzzle wird geladen…</div>
  if (puzzle === null) return <div className="page muted">Puzzle nicht gefunden.</div>
  return (
    <PuzzleBoard
      key={puzzle.id}
      puzzle={puzzle}
      onResult={() => undefined}
      title={
        <div>
          <Link to="/train/puzzles" className="muted small">
            ← Puzzles
          </Link>
          <h2>Puzzle wiederholen</h2>
        </div>
      }
      info={<span className="muted small">Wiederholung, wird nicht gewertet · Rating {puzzle.rating}</span>}
      onNext={() => navigate('/train/puzzles/play')}
      nextLabel="Weiter trainieren"
    />
  )
}

function ThemePicker() {
  const st = usePuzzleState()
  const stats = useMemo(() => new Map(themeStats(st.history, 1).map((s) => [s.theme, s])), [st.history])
  return (
    <div className="page">
      <header className="op-hero">
        <Link to="/train/puzzles" className="muted small">
          ← Puzzles
        </Link>
        <h1>🎯 Nach Thema üben</h1>
        <p className="muted">Wähle ein Motiv. Die Puzzles passen weiter zu deinem Rating und zählen für deine Wertung.</p>
      </header>
      {THEME_GROUPS.map((g) => (
        <section key={g.id} className="pz-section">
          <h2>{g.label}</h2>
          <div className="pz-theme-grid">
            {Object.entries(THEMES)
              .filter(([, t]) => t.group === g.id)
              .map(([key, t]) => {
                const s = stats.get(key)
                return (
                  <Link key={key} to={`../play?theme=${key}`} className="card pz-theme-card">
                    <strong>{t.label}</strong>
                    <span className="muted small">{t.text}</span>
                    {s && (
                      <span className="small pz-theme-stat">
                        {s.solved}/{s.tries} gelöst
                      </span>
                    )}
                  </Link>
                )
              })}
          </div>
        </section>
      ))}
    </div>
  )
}
