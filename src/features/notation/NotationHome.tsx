import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { DRILLS } from './drills'
import { FILES, isLight } from './notation'
import { topConfusions, useNotationProgress, type DrillMode } from './progress'

const ORDER: DrillMode[] = ['find', 'name', 'read', 'play']

/** Übersicht: Grundlagen-Lektion, vier Übungsspiele und eine Fehler-Landkarte der Felder. */
export default function NotationHome() {
  const { progress, reset } = useNotationProgress()
  const confusions = topConfusions(progress)
  const maxErr = Math.max(1, ...Object.values(progress.squareErrors))
  const weak = Object.entries(progress.squareErrors)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([s]) => s)
  const accuracy = progress.answered ? Math.round((progress.correct / progress.answered) * 100) : null

  return (
    <div className="page nt-home">
      <header className="op-hero">
        <h1>Notation lernen</h1>
        <p className="muted">
          Was heißt eigentlich <b>Sc6</b> und wo ist <b>e6</b>? Hier lernst du die Schachsprache – erst in Ruhe, dann als Spiel auf Zeit.
        </p>
      </header>

      <div className="nt-grid">
        <Link to="basics" className="card nt-card nt-card-main">
          <span className="home-icon">📘</span>
          <h2>Grundlagen</h2>
          <p className="muted">Felder, Figurenkürzel, Zeichen wie x, + und O-O – und eine Beispielpartie zum Durchklicken.</p>
          <span className="badge">Hier anfangen</span>
        </Link>
        {ORDER.map((m) => (
          <Link key={m} to={m} className="card nt-card">
            <span className="home-icon">{DRILLS[m].icon}</span>
            <h2>{DRILLS[m].title}</h2>
            <p className="muted">{DRILLS[m].short}</p>
            <span className="small muted">
              Rekord: <b className="accent">{progress.best[m] ?? '–'}</b>
            </span>
          </Link>
        ))}
      </div>

      <section className="card nt-weak">
        <div className="nt-weak-board" aria-label="Fehler je Feld">
          {[8, 7, 6, 5, 4, 3, 2, 1].map((r) =>
            FILES.map((f) => {
              const sq = f + r
              const e = progress.squareErrors[sq] ?? 0
              return (
                <span
                  key={sq}
                  className={isLight(sq) ? 'light' : 'dark'}
                  title={e ? `${sq}: ${e} Fehler` : sq}
                  style={e ? { boxShadow: `inset 0 0 0 40px rgba(239, 68, 68, ${0.25 + (0.6 * e) / maxErr})` } : undefined}
                >
                  {e ? sq : ''}
                </span>
              )
            }),
          )}
        </div>
        <div className="nt-weak-text">
          <h2>Deine Fehler-Landkarte</h2>
          {progress.answered === 0 ? (
            <p className="muted">Noch keine Übungen gemacht. Rot markierte Felder zeigen später, wo du dich oft vertust.</p>
          ) : (
            <>
              <p className="muted">
                {progress.answered} Aufgaben gelöst{accuracy !== null && <>, davon <b className="accent">{accuracy} %</b> richtig</>}.
              </p>
              {weak.length > 0 ? (
                <p>
                  Schwierige Felder: <b>{weak.join(', ')}</b>. Die kommen beim Üben automatisch öfter dran.
                </p>
              ) : (
                <p>Aktuell keine Problemfelder – stark!</p>
              )}
              {confusions.length > 0 && (
                <ul className="nt-confusions">
                  {confusions.map(([want, got, n]) => (
                    <li key={want + got}>
                      {want} mit {got} verwechselt ({n}×){hint(want, got) && <span className="muted"> – {hint(want, got)}</span>}
                    </li>
                  ))}
                </ul>
              )}
              <div className="nt-weak-actions">
                <Link to="find" className="btn btn-primary">
                  Schwache Felder üben
                </Link>
                <Button variant="ghost" onClick={reset}>
                  Zurücksetzen
                </Button>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  )
}

/** Kurzer Tipp, warum man zwei Felder verwechselt haben könnte. */
function hint(want: string, got: string): string | null {
  if (got.length !== 2) return null
  if (want[0] === got[0] && Number(want[1]) + Number(got[1]) === 9) return 'Reihen von unten gezählt (Weiß = 1)'
  if (want[1] === got[1] && FILES.indexOf(want[0] as never) + FILES.indexOf(got[0] as never) === 7) return 'Linie gespiegelt: a ist links aus Sicht von Weiß'
  if (want[0] === got[0]) return 'richtige Linie, Reihe daneben'
  if (want[1] === got[1]) return 'richtige Reihe, Linie daneben'
  return null
}
