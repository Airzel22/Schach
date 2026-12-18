import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { MOTIF_LESSON } from '../analysis/analyzeGame'
import { PHASE_NAME } from '../analysis/coach'
import { useSavedGames } from '../analysis/storage'
import { requestAnalysis } from '../analysis/useGameAnalysis'
import type { Phase } from '../analysis/types'
import { computeStats, type Example, type Insight } from './computeStats'
import '../analysis/analysis.css'
import './stats.css'

export default function StatsPage() {
  const games = useSavedGames()
  const stats = useMemo(() => computeStats(games), [games])
  const [batch, setBatch] = useState(false)

  const analyseAll = () => {
    setBatch(true)
    for (const id of stats.unanalysed) requestAnalysis(id)
  }

  if (stats.total.games === 0) {
    return (
      <div className="page">
        <h1>Statistiken</h1>
        <div className="card empty-card">
          <p>Noch keine eigenen Partien.</p>
          <p className="muted">
            Sobald du ein paar Partien <Link className="link" to="/play/bot">gegen den Bot</Link> oder online gespielt hast, siehst du hier,
            wo du Punkte liegen lässt und was du dagegen tun kannst.
          </p>
        </div>
      </div>
    )
  }

  const t = stats.total
  return (
    <div className="page stats-page">
      <header className="page-head">
        <div>
          <h1>Statistiken</h1>
          <p className="muted">Deine Ergebnisse, verknüpft mit der Analyse: wo du verlierst und warum.</p>
        </div>
        <div className="head-actions">
          <Link to="/analysis" className="btn btn-secondary">
            🔍 Alle Partien
          </Link>
        </div>
      </header>

      {stats.unanalysed.length > 0 && (
        <div className="info-banner stats-banner">
          {batch
            ? `Analyse läuft im Hintergrund (${stats.unanalysed.length} übrig). Die Statistik aktualisiert sich automatisch.`
            : `${stats.unanalysed.length} ${stats.unanalysed.length === 1 ? 'Partie ist' : 'Partien sind'} noch nicht analysiert. Für Fehler-Statistiken braucht es die Analyse.`}
          {!batch && (
            <Button variant="primary" onClick={analyseAll}>
              Alle analysieren
            </Button>
          )}
        </div>
      )}

      <div className="tiles">
        <Tile label="Partien" value={t.games} sub={`${t.wins} S · ${t.draws} R · ${t.losses} N`} />
        <Tile label="Punkte" value={`${t.score} %`} sub={`Weiß ${stats.byColor.w.score} % · Schwarz ${stats.byColor.b.score} %`} />
        <Tile label="Ø Genauigkeit" value={stats.accuracy !== null ? `${Math.round(stats.accuracy)} %` : '–'} sub={`${stats.analysedCount} analysiert`} />
      </div>

      <section>
        <h2>Coach-Empfehlungen</h2>
        {stats.insights.length === 0 ? (
          <p className="muted">
            {stats.analysedCount < 3 ? 'Nach ein paar analysierten Partien erkenne ich Muster in deinem Spiel.' : 'Keine auffälligen Schwächen gefunden. Weiter so!'}
          </p>
        ) : (
          <div className="insights">
            {stats.insights.map((i, k) => (
              <InsightCard key={k} insight={i} />
            ))}
          </div>
        )}
      </section>

      <div className="stats-grid">
        <section className="card stats-card">
          <h2>Eröffnungen</h2>
          {stats.openings.length === 0 ? (
            <p className="muted small">Noch keine erkannten Eröffnungen.</p>
          ) : (
            <table className="op-table">
              <thead>
                <tr>
                  <th>Eröffnung</th>
                  <th>Partien</th>
                  <th>Punkte</th>
                  <th>Genauigkeit</th>
                </tr>
              </thead>
              <tbody>
                {stats.openings.map((o) => (
                  <tr key={o.key}>
                    <td>
                      <span className={`dot dot-${o.color}`} title={o.color === 'w' ? 'Du mit Weiß' : 'Du mit Schwarz'} />
                      {o.relation === 'gegen' ? 'gegen ' : ''}
                      {o.name}
                      {o.topMotif && o.losses > 0 && <div className="muted small">{MOTIF_LESSON[o.topMotif].title}</div>}
                    </td>
                    <td>{o.games}</td>
                    <td>
                      <div className="score-bar" title={`${o.wins} Siege, ${o.draws} Remis, ${o.losses} Niederlagen`}>
                        <span className="sb-fill" style={{ width: `${o.score}%` }} />
                        <span className="sb-label">{o.score} %</span>
                      </div>
                    </td>
                    <td>{o.accuracy !== null ? `${Math.round(o.accuracy)} %` : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="card stats-card">
          <h2>Spielphasen</h2>
          {(['opening', 'middlegame', 'endgame'] as Phase[]).map((p) => (
            <div key={p} className="phase-row">
              <span>{PHASE_NAME[p]}</span>
              <div className="score-bar">
                <span className="sb-fill" style={{ width: `${stats.phase[p] ?? 0}%` }} />
                <span className="sb-label">{stats.phase[p] !== undefined ? `${stats.phase[p]} %` : '–'}</span>
              </div>
            </div>
          ))}
          <p className="muted small">Ø Genauigkeit deiner Züge je Phase.</p>

          <h2 className="mt">Fehlertypen</h2>
          {stats.motifs.length === 0 ? (
            <p className="muted small">Noch keine Fehler gefunden.</p>
          ) : (
            stats.motifs.slice(0, 6).map((m) => (
              <div key={m.motif} className="motif-row">
                <span>{MOTIF_LESSON[m.motif].title}</span>
                <span className="motif-count">{m.count}×</span>
              </div>
            ))
          )}
        </section>

        {stats.accuracyTrend.length >= 2 && (
          <section className="card stats-card wide">
            <h2>Genauigkeit der letzten Partien</h2>
            <Trend points={stats.accuracyTrend} />
            <p className="muted small legend">
              <span className="lg lg-win" /> Sieg <span className="lg lg-draw" /> Remis <span className="lg lg-loss" /> Niederlage · Punkt anklicken öffnet die Analyse
            </p>
          </section>
        )}
      </div>
    </div>
  )
}

function Tile({ label, value, sub }: { label: string; value: string | number; sub: string }) {
  return (
    <div className="card tile">
      <span className="muted small">{label}</span>
      <strong className="tile-value">{value}</strong>
      <span className="muted small">{sub}</span>
    </div>
  )
}

function ExampleLinks({ examples }: { examples: Example[] }) {
  if (examples.length === 0) return null
  return (
    <div className="examples">
      <span className="muted small">Ansehen:</span>
      {examples.map((e) => (
        <Link key={`${e.gameId}-${e.ply}`} className="chip" to={`/analysis/${e.gameId}?ply=${e.ply}`}>
          {e.label}
        </Link>
      ))}
    </div>
  )
}

function InsightCard({ insight }: { insight: Insight }) {
  const icon = insight.kind === 'problem' ? '⚠️' : insight.kind === 'strength' ? '💪' : '💡'
  return (
    <div className={`card insight insight-${insight.kind}`}>
      <div className="insight-head">
        <span>{icon}</span>
        <strong>{insight.title}</strong>
      </div>
      <p>{insight.text}</p>
      <ExampleLinks examples={insight.examples} />
      {insight.link && (
        <Link className="link" to={insight.link.to}>
          {insight.link.label} →
        </Link>
      )}
    </div>
  )
}

function Trend({ points }: { points: { gameId: string; accuracy: number; outcome: string | null }[] }) {
  const W = 1000
  const H = 140
  const x = (i: number) => 12 + (i / Math.max(points.length - 1, 1)) * (W - 24)
  const y = (v: number) => H - 10 - (v / 100) * (H - 20)
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.accuracy)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="trend" role="img" aria-label="Genauigkeit pro Partie">
      {[50, 75, 100].map((v) => (
        <g key={v}>
          <line x1={0} x2={W} y1={y(v)} y2={y(v)} stroke="#353a45" strokeDasharray="3 4" />
          <text x={W - 2} y={y(v) - 3} textAnchor="end" fontSize="10" fill="#9aa1ad">
            {v}
          </text>
        </g>
      ))}
      <path d={path} fill="none" stroke="var(--accent)" strokeWidth={2} />
      {points.map((p, i) => (
        <Link key={p.gameId} to={`/analysis/${p.gameId}`}>
          <circle cx={x(i)} cy={y(p.accuracy)} r={9} fill="transparent" />
          <circle
            cx={x(i)}
            cy={y(p.accuracy)}
            r={4.5}
            fill={p.outcome === 'win' ? '#7fb04a' : p.outcome === 'loss' ? '#e0503f' : '#9aa1ad'}
            stroke="var(--panel)"
            strokeWidth={2}
          >
            <title>{`${p.accuracy} % · ${p.outcome === 'win' ? 'Sieg' : p.outcome === 'loss' ? 'Niederlage' : 'Remis'}`}</title>
          </circle>
        </Link>
      ))}
    </svg>
  )
}
