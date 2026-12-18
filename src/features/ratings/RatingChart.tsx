import { useMemo, useState } from 'react'
import type { RatingHistoryEntry } from './types'

interface Props {
  history: RatingHistoryEntry[]
  /** Startwert, falls noch keine Partie gespielt wurde */
  start: number
}

const W = 640
const H = 220
const PAD = { top: 16, right: 16, bottom: 28, left: 44 }

const fmtDate = (ms: number) => new Date(ms).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })
const RESULT = { 1: 'Sieg', 0.5: 'Remis', 0: 'Niederlage' } as const

/** Rating-Verlauf als Linie mit Fadenkreuz und Tooltip (eine Serie, daher keine Legende). */
export function RatingChart({ history, start }: Props) {
  const [hover, setHover] = useState<number | null>(null)

  const points = useMemo(() => {
    const values = [history[0]?.before.rating ?? start, ...history.map((h) => h.after.rating)].map(Math.round)
    return values
  }, [history, start])

  if (history.length === 0) {
    return <div className="rt-chart-empty muted">Noch keine gewerteten Partien in dieser Kategorie.</div>
  }

  const min = Math.min(...points)
  const max = Math.max(...points)
  const span = Math.max(40, max - min)
  const lo = Math.floor((min - span * 0.1) / 10) * 10
  const hi = Math.ceil((max + span * 0.1) / 10) * 10
  const iw = W - PAD.left - PAD.right
  const ih = H - PAD.top - PAD.bottom
  const x = (i: number) => PAD.left + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw)
  const y = (v: number) => PAD.top + ih - ((v - lo) / (hi - lo)) * ih
  const path = points.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const area = `${path} L${x(points.length - 1)},${PAD.top + ih} L${x(0)},${PAD.top + ih} Z`
  const ticks = [0, 1, 2, 3].map((k) => Math.round(lo + ((hi - lo) * k) / 3))

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - rect.left) / rect.width) * W
    const i = Math.round(((px - PAD.left) / iw) * (points.length - 1))
    setHover(Math.min(points.length - 1, Math.max(0, i)))
  }

  // Punkt i > 0 gehört zur Partie history[i - 1]
  const entry = hover !== null && hover > 0 ? history[hover - 1] : null

  return (
    <div className="rt-chart">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Rating-Verlauf von ${points[0]} auf ${points[points.length - 1]}`}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id="rt-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--accent)" stopOpacity="0.22" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className="rt-grid" />
            <text x={PAD.left - 8} y={y(t)} className="rt-axis" textAnchor="end" dominantBaseline="middle">
              {t}
            </text>
          </g>
        ))}
        <path d={area} fill="url(#rt-fill)" />
        <path d={path} className="rt-line" />
        {history.length > 0 && (
          <>
            <text x={x(1)} y={H - 8} className="rt-axis" textAnchor="start">
              {fmtDate(history[0].playedAt)}
            </text>
            <text x={x(points.length - 1)} y={H - 8} className="rt-axis" textAnchor="end">
              {fmtDate(history[history.length - 1].playedAt)}
            </text>
          </>
        )}
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + ih} className="rt-cross" />
            <circle cx={x(hover)} cy={y(points[hover])} r={5} className="rt-dot" />
          </g>
        )}
      </svg>
      {hover !== null && (
        <div
          className="rt-tooltip"
          style={{ left: `${(x(hover) / W) * 100}%`, transform: `translateX(${hover > points.length / 2 ? '-105%' : '5%'})` }}
        >
          <strong>{points[hover]}</strong>
          {entry ? (
            <span className="muted small">
              {RESULT[entry.score]} gegen {entry.opponentName} ({entry.opponentRating}) · {fmtDate(entry.playedAt)}
            </span>
          ) : (
            <span className="muted small">Start</span>
          )}
        </div>
      )}
    </div>
  )
}
