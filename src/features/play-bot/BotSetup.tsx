import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { BOT_LEVELS, type BotLevel } from '../../engine/botLevels'

export type ColorChoice = 'w' | 'b' | 'random'

export function BotSetup({ onStart }: { onStart: (level: BotLevel, color: ColorChoice) => void }) {
  const [level, setLevel] = useState(BOT_LEVELS[2])
  const [color, setColor] = useState<ColorChoice>('w')

  return (
    <div className="page setup-page">
      <div className="card setup-card">
        <h1>Gegen den Bot spielen</h1>
        <p className="muted">Wähle eine Stärke. Du kannst jederzeit Züge zurücknehmen und den Hilfsmodus einschalten.</p>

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
