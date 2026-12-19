import { formatLine, toGermanSan } from './coach'
import { estimateGameRatings, type SideRating } from './gameRating'
import type { GameAnalysis, MoveReview, PositionEval, SavedGame, Side } from './types'
import { CLASS_INFO, formatEval } from './winChance'

interface Props {
  review?: MoveReview
  /** FEN vor dem besprochenen Zug (für Zugnummern der Varianten). */
  fenBefore?: string
  analysis: GameAnalysis | null
  evaluation?: PositionEval
  cursor: number
  onShowLine: (line: 'best' | 'refutation' | null) => void
  shownLine: 'best' | 'refutation' | null
}

/** Coach-Karte: erklärt den Zug, der zur aktuellen Stellung geführt hat. In der Grundstellung: Fazit der Partie. */
export function CoachCard({ review, fenBefore, analysis, evaluation, cursor, onShowLine, shownLine }: Props) {
  if (cursor === 0 || !review) {
    return (
      <div className="coach-card">
        <div className="coach-head">
          <span className="coach-avatar">🎓</span>
          <strong>Coach</strong>
        </div>
        {analysis ? (
          analysis.coachSummary.map((s, i) => <p key={i}>{s}</p>)
        ) : (
          <p className="muted">Ich schaue mir die Partie gerade an. Du kannst schon durch die Züge klicken.</p>
        )}
      </div>
    )
  }
  const info = CLASS_INFO[review.classification]
  const no = Math.floor(review.ply / 2) + 1
  const bad = review.classification === 'inaccuracy' || review.classification === 'mistake' || review.classification === 'blunder'
  return (
    <div className="coach-card" style={{ borderColor: info.color }}>
      <div className="coach-head">
        <span className="rv-icon big" style={{ background: info.color }}>
          {info.icon}
        </span>
        <strong>
          {no}
          {review.color === 'w' ? '.' : '…'} {toGermanSan(review.san)} · {info.label}
        </strong>
        <span className="coach-eval">{formatEval(evaluation)}</span>
      </div>
      <p className="coach-headline">{review.headline}</p>
      {review.explanation && <p className="coach-text">{review.explanation}</p>}
      {fenBefore && (bad || review.bestSan) && (
        <div className="coach-actions">
          {review.bestSan && (
            <button className={`chip ${shownLine === 'best' ? 'on' : ''}`} onClick={() => onShowLine(shownLine === 'best' ? null : 'best')}>
              Besser: {toGermanSan(review.bestSan)}
            </button>
          )}
          {bad && review.refutation.length > 0 && (
            <button
              className={`chip ${shownLine === 'refutation' ? 'on' : ''}`}
              onClick={() => onShowLine(shownLine === 'refutation' ? null : 'refutation')}
            >
              Warum? Antwort: {toGermanSan(review.refutation[0])}
            </button>
          )}
        </div>
      )}
      {fenBefore && shownLine === 'best' && review.bestLine.length > 0 && (
        <p className="coach-line">{formatLine(fenBefore, review.bestLine)}</p>
      )}
    </div>
  )
}

const RATING_HINT =
  'Geschätzt aus dem durchschnittlichen Centipawn-Verlust beider Seiten in dieser Partie (kalibriert an echten Lichess-Partien). ' +
  'Eine einzelne Partie streut stark, rechne mit etwa ±300.'

function RatingCell({ rating, real }: { rating: SideRating; real?: number }) {
  return (
    <span className="st-elo" title={`Ø Verlust ${rating.acpl} Centipawns in ${rating.moves} Zügen${rating.reliable ? '' : ' – zu wenige Züge für eine sichere Schätzung'}`}>
      <span className={rating.reliable ? '' : 'muted'}>
        {rating.reliable ? '' : '~'}
        {rating.elo}
      </span>
      {real !== undefined && <span className="st-real">echt {real}</span>}
    </span>
  )
}

export function SummaryTable({ analysis, game }: { analysis: GameAnalysis; game: Pick<SavedGame, 'names' | 'result' | 'elos' | 'playerColor'> }) {
  const rows = ['great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'blunder'] as const
  const { names } = game
  const ratings = estimateGameRatings(analysis, game.result)
  const me: Side | null = game.playerColor
  return (
    <div className="summary-table">
      {me && (
        <div className="st-verdict" title={RATING_HINT}>
          <span className="st-verdict-elo">{ratings[me].elo}</span>
          <span>
            So stark hast du in dieser Partie gespielt
            <span className="muted small"> (Elo-Schätzung{ratings[me].reliable ? '' : ', unsicher: sehr kurze Partie'})</span>
          </span>
        </div>
      )}
      <div className="st-row st-head">
        <span />
        <span>{names.w}</span>
        <span>{names.b}</span>
      </div>
      <div className="st-row st-acc">
        <span>Genauigkeit</span>
        <span>{Math.round(analysis.sides.w.accuracy)}</span>
        <span>{Math.round(analysis.sides.b.accuracy)}</span>
      </div>
      <div className="st-row st-rating" title={RATING_HINT}>
        <span>Elo-Schätzung ⓘ</span>
        <RatingCell rating={ratings.w} real={game.elos?.w} />
        <RatingCell rating={ratings.b} real={game.elos?.b} />
      </div>
      {rows.map((c) => (
        <div className="st-row" key={c}>
          <span>
            <span className="rv-icon" style={{ background: CLASS_INFO[c].color }}>
              {CLASS_INFO[c].icon}
            </span>{' '}
            {CLASS_INFO[c].label}
          </span>
          <span>{analysis.sides.w.counts[c]}</span>
          <span>{analysis.sides.b.counts[c]}</span>
        </div>
      ))}
    </div>
  )
}
