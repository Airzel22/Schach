import type { MoveReview, PositionEval } from './types'
import { CLASS_INFO, winChance } from './winChance'

const W = 600
const H = 90

interface Props {
  evals: (PositionEval | undefined)[]
  reviews?: MoveReview[]
  /** Anzahl Stellungen (Züge + 1), auch wenn noch nicht alle bewertet sind. */
  total: number
  cursor: number
  onSelect: (ply: number) => void
}

/** Verlaufskurve der Gewinnchance (Weiß unten hell). Klick springt zur Stellung. */
export function EvalGraph({ evals, reviews, total, cursor, onSelect }: Props) {
  const n = Math.max(total, 2)
  const x = (i: number) => (i / (n - 1)) * W
  const y = (e: PositionEval | undefined) => (1 - (e ? winChance(e.cp, 'w') : 50) / 100) * H
  const known = evals.map((e, i) => ({ e, i })).filter((p) => p.e)
  const line = known.map((p) => `${x(p.i).toFixed(1)},${y(p.e).toFixed(1)}`).join(' L')
  const area = known.length ? `M${x(known[0].i)},${H} L${line} L${x(known[known.length - 1].i)},${H} Z` : ''

  const onClick = (ev: React.MouseEvent<SVGSVGElement>) => {
    const rect = ev.currentTarget.getBoundingClientRect()
    const ratio = (ev.clientX - rect.left) / rect.width
    onSelect(Math.round(ratio * (n - 1)))
  }

  return (
    <svg className="eval-graph" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" onClick={onClick} role="img" aria-label="Bewertungsverlauf">
      <rect x={0} y={0} width={W} height={H} fill="#2a2d34" />
      {area && <path d={area} fill="#e9e6dc" opacity={0.92} />}
      <line x1={0} x2={W} y1={H / 2} y2={H / 2} stroke="#888" strokeOpacity={0.35} strokeDasharray="4 4" />
      {reviews
        ?.filter((r) => r.classification === 'mistake' || r.classification === 'blunder')
        .map((r) => (
          <circle key={r.ply} cx={x(r.ply + 1)} cy={y(evals[r.ply + 1])} r={4.5} fill={CLASS_INFO[r.classification].color} stroke="#16181d" strokeWidth={1.5} />
        ))}
      <line x1={x(cursor)} x2={x(cursor)} y1={0} y2={H} stroke="var(--accent)" strokeWidth={2} />
    </svg>
  )
}
