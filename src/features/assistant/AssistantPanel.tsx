import type { AssistantEvaluation, AssistantHint } from './useAssistant'
import './assistant.css'

interface Props {
  hints: AssistantHint[]
  evaluation?: AssistantEvaluation
  analysing?: boolean
}

function formatEval(e: AssistantEvaluation): string {
  if (e.mate !== undefined) return e.mate > 0 ? `Du setzt in ${e.mate} matt` : `Matt in ${-e.mate} gegen dich`
  const v = e.pawns
  const s = `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1).replace('.', ',')}`
  if (Math.abs(v) < 0.5) return `Ausgeglichen (${s})`
  return v > 0 ? `Du stehst besser (${s})` : `Der Bot steht besser (${s})`
}

export function AssistantPanel({ hints, evaluation, analysing }: Props) {
  if (hints.length === 0 && !evaluation && !analysing) return null
  // Balken: ±5 Bauern füllen ihn fast komplett
  const share = evaluation ? 50 + 50 * Math.tanh(evaluation.pawns / 4) : 50
  return (
    <div className="assistant-panel">
      <div className="as-eval" title="Stockfish-Bewertung aus deiner Sicht">
        <div className="as-eval-bar">
          <div className="as-eval-fill" style={{ width: `${share}%` }} />
        </div>
        <span className="as-eval-text">{evaluation ? formatEval(evaluation) : 'Analysiere …'}</span>
      </div>
      {hints.map((h, i) => (
        <div key={`${h.kind}-${i}-${h.text}`} className={`hint hint-${h.kind}`}>
          {h.title && <div className="hint-title">{h.title}</div>}
          <div>{h.text}</div>
          {h.line && <div className="hint-line">{h.line}</div>}
          {h.actions && (
            <div className="hint-actions">
              {h.actions.map((a) => (
                <button key={a.label} className={`btn ${a.primary ? 'btn-primary' : 'btn-secondary'}`} onClick={a.onClick}>
                  {a.label}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
