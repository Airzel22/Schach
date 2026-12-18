import { GameBoard } from '../../components/board/GameBoard'
import { useChessGame } from '../../game/useChessGame'
import { useSettings } from './store'
import { playSound, SOUND_SETS, type SoundKind } from './sounds'
import { APP_THEMES, BOARD_THEMES, PIECE_SETS } from './themes'
import { pieceUrl } from './useBoardSettings'
import { defaultPieces } from 'react-chessboard'
import './settings.css'

const TEST_SOUNDS: { kind: SoundKind; label: string }[] = [
  { kind: 'move', label: 'Zug' },
  { kind: 'capture', label: 'Schlagen' },
  { kind: 'check', label: 'Schach' },
  { kind: 'castle', label: 'Rochade' },
  { kind: 'promote', label: 'Umwandlung' },
  { kind: 'end', label: 'Partieende' },
]

function PiecePreview({ set }: { set: string }) {
  return (
    <span className="set-pieces">
      {['wN', 'bK', 'wQ'].map((p) =>
        set === 'standard' ? (
          <span key={p} className="set-piece">
            {defaultPieces[p]()}
          </span>
        ) : (
          <img key={p} className="set-piece" src={pieceUrl(set, p)} alt="" />
        ),
      )}
    </span>
  )
}

export default function SettingsPage() {
  const s = useSettings()
  const preview = useChessGame()

  return (
    <div className="page settings-page">
      <header className="settings-head">
        <div>
          <h1>Einstellungen</h1>
          <p className="muted">Wird nur in diesem Browser gespeichert und gilt für alle Bretter.</p>
        </div>
        <button className="btn btn-ghost" onClick={s.resetAll}>
          Zurücksetzen
        </button>
      </header>

      <div className="settings-layout">
        <div className="settings-sections">
          <section className="card settings-card">
            <h2>Erscheinungsbild</h2>
            <div className="settings-segmented">
              {APP_THEMES.map((t) => (
                <button key={t.id} className={s.appTheme === t.id ? 'active' : ''} onClick={() => s.set({ appTheme: t.id })}>
                  {t.id === 'dark' ? '🌙' : '☀️'} {t.name}
                </button>
              ))}
            </div>
          </section>

          <section className="card settings-card">
            <h2>Brettfarben</h2>
            <div className="swatch-grid">
              {BOARD_THEMES.map((t) => (
                <button
                  key={t.id}
                  className={`swatch ${s.boardTheme === t.id ? 'active' : ''}`}
                  onClick={() => s.set({ boardTheme: t.id })}
                  title={t.name}
                >
                  <span className="swatch-board">
                    {[0, 1, 2, 3].map((i) => (
                      <span key={i} style={{ background: i === 0 || i === 3 ? t.light : t.dark }} />
                    ))}
                  </span>
                  <span className="swatch-name">{t.name}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="card settings-card">
            <h2>Figuren</h2>
            <div className="set-grid">
              {PIECE_SETS.map((p) => (
                <button
                  key={p.id}
                  className={`set-option ${s.pieceSet === p.id ? 'active' : ''}`}
                  onClick={() => s.set({ pieceSet: p.id })}
                >
                  <PiecePreview set={p.id} />
                  <span className="set-name">{p.name}</span>
                  <span className="muted small">{p.credit}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="card settings-card">
            <h2>Sounds</h2>
            <div className="settings-segmented">
              {SOUND_SETS.map((set) => (
                <button
                  key={set.id}
                  title={set.hint}
                  className={s.soundSet === set.id ? 'active' : ''}
                  onClick={() => {
                    s.set({ soundSet: set.id })
                    playSound('move', set.id)
                  }}
                >
                  {set.name}
                </button>
              ))}
            </div>
            <label className="settings-row">
              <span>Lautstärke</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={s.volume}
                disabled={s.soundSet === 'aus'}
                onChange={(e) => s.set({ volume: Number(e.target.value) })}
                onPointerUp={() => playSound('move')}
              />
              <span className="muted small vol">{Math.round(s.volume * 100)}%</span>
            </label>
            <div className="sound-tests">
              {TEST_SOUNDS.map((t) => (
                <button key={t.kind} className="sound-chip" disabled={s.soundSet === 'aus'} onClick={() => playSound(t.kind)}>
                  ▶ {t.label}
                </button>
              ))}
            </div>
          </section>

          <section className="card settings-card">
            <h2>Brett</h2>
            <label className="settings-row settings-toggle">
              <span>
                Koordinaten anzeigen
                <span className="muted small"> (a–h und 1–8 am Rand)</span>
              </span>
              <input type="checkbox" checked={s.showCoordinates} onChange={(e) => s.set({ showCoordinates: e.target.checked })} />
            </label>
            <label className="settings-row settings-toggle">
              <span>Figuren-Animationen</span>
              <input type="checkbox" checked={s.animations} onChange={(e) => s.set({ animations: e.target.checked })} />
            </label>
            <label className="settings-row settings-toggle">
              <span>
                Premoves
                <span className="muted small"> (Zug vormerken, während der Gegner überlegt; Rechtsklick löscht)</span>
              </span>
              <input type="checkbox" checked={s.premoves} onChange={(e) => s.set({ premoves: e.target.checked })} />
            </label>
          </section>
        </div>

        <aside className="settings-preview">
          <div className="card settings-card">
            <h2>Vorschau</h2>
            <p className="muted small">Zieh hier ruhig ein paar Züge, um Design und Sounds auszuprobieren.</p>
            <GameBoard game={preview.game} lastMove={preview.lastMove} playerColor="both" onMove={(m) => !!preview.makeMove(m)} />
            <button className="btn btn-secondary settings-reset-board" onClick={() => preview.reset()}>
              Stellung zurücksetzen
            </button>
          </div>
        </aside>
      </div>
    </div>
  )
}
