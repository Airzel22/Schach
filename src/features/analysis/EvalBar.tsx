import type { PositionEval } from './types'
import { formatEval, winChance } from './winChance'

/** Senkrechter Bewertungsbalken neben dem Brett (Weiß-Anteil unten bzw. oben bei gedrehtem Brett). */
export function EvalBar({ evaluation, orientation }: { evaluation?: PositionEval; orientation: 'white' | 'black' }) {
  const white = evaluation ? winChance(evaluation.cp, 'w') : 50
  const label = formatEval(evaluation)
  const whiteAhead = (evaluation?.cp ?? 0) >= 0
  return (
    <div className={`eval-bar ${orientation === 'black' ? 'flipped' : ''}`} title={`Bewertung ${label}`}>
      <div className="eval-fill" style={{ height: `${white}%` }} />
      <span className={`eval-label ${whiteAhead ? 'on-white' : 'on-black'}`}>{label.replace('+', '')}</span>
    </div>
  )
}
