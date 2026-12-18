import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { BOT_LEVELS, type BotLevel } from '../../engine/botLevels'
import { loadAdaptive, resetAdaptive } from './adaptive'

export type ColorChoice = 'w' | 'b' | 'random'

/** Pseudo-Stufe für den adaptiven Bot (id 0); `elo` ist die aktuelle Schätzung deines Niveaus. */
export const ADAPTIVE_ID = 0
export const adaptiveLevel = (rating: number): BotLevel => ({
  id: ADAPTIVE_ID,
  name: 'Adaptiv',
  elo: rating,
  skill: 0,
  depth: 1,
  movetime: 0,
})

export function BotSetup({ onStart }: { onStart: (level: BotLevel, color: ColorChoice) => void }) {
  const [adaptive, setAdaptive] = useState(loadAdaptive)
  const [level, setLevel] = useState<BotLevel>(() => adaptiveLevel(loadAdaptive().rating))
  const adaptiveSelected = level.id === ADAPTIVE_ID
  const last = adaptive.history.slice(-5)
  const [color, setColor] = useState<ColorChoice>('w')

  return (
    <div className="page setup-page">
      <div className="card setup-card">
        <h1>Gegen den Bot spielen</h1>
        <p className="muted">Wähle eine Stärke. Du kannst jederzeit Züge zurücknehmen und den Hilfsmodus einschalten.</p>

        <button
          className={`level adaptive-card ${adaptiveSelected ? 'selected' : ''}`}
          onClick={() => setLevel(adaptiveLevel(adaptive.rating))}
        >
          <span className="adaptive-icon">🎯</span>
          <span className="adaptive-text">
            <strong>Adaptiver Gegner</strong>
            <span className="level-name">
              Spielt auf deinem Niveau und passt sich nach jeder Partie an.
              {adaptive.games === 0 ? ' Die ersten Partien dienen zum Einpendeln.' : ''}
            </span>
          </span>
          <span className="adaptive-rating">
            <span className="level-elo">{adaptive.rating}</span>
            <span className="level-name">{adaptive.games === 0 ? 'Startwert' : adaptive.games === 1 ? '1 Partie' : `${adaptive.games} Partien`}</span>
          </span>
        </button>
        {adaptiveSelected && adaptive.games > 0 && (
          <div className="adaptive-meta">
            <span className="muted">Letzte Partien:</span>
            {last.map((g) => (
              <span key={g.date} className={`adaptive-dot s${g.score * 2}`} title={`Bot ${g.botElo} · danach ${g.ratingAfter}`}>
                {g.score === 1 ? 'S' : g.score === 0 ? 'N' : 'R'}
              </span>
            ))}
            <button
              className="link-btn"
              onClick={() => {
                const s = resetAdaptive()
                setAdaptive(s)
                setLevel(adaptiveLevel(s.rating))
              }}
            >
              Zurücksetzen
            </button>
          </div>
        )}

        <h3>Oder feste Stärke</h3>
        <div className="level-grid">
          {BOT_LEVELS.map((l) => (
            <button key={l.id} className={`level ${l.id === level.id ? 'selected' : ''}`} onClick={() => setLevel(l)}>
              <span className="level-elo">{l.elo}</span>
              <span className="level-name">{l.name}</span>
            </button>
          ))}
        </div>

        <h3>Deine Farbe</h3>
        <div className="color-row">
          {(
            [
              ['w', '♔', 'Weiß'],
              ['random', '⚄', 'Zufall'],
              ['b', '♚', 'Schwarz'],
            ] as const
          ).map(([c, icon, label]) => (
            <button key={c} className={`color-btn ${color === c ? 'selected' : ''}`} onClick={() => setColor(c)}>
              <span className="color-icon">{icon}</span>
              {label}
            </button>
          ))}
        </div>

        <Button variant="primary" className="btn-lg" onClick={() => onStart(level, color)}>
          Spielen
        </Button>
      </div>
    </div>
  )
}
