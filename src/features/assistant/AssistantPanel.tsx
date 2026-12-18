import type { AssistantHint } from './useAssistant'

export function AssistantPanel({ hints }: { hints: AssistantHint[] }) {
  if (hints.length === 0) return null
  return (
    <div className="assistant-panel">
      {hints.map((h, i) => (
        <div key={i} className={`hint hint-${h.kind}`}>
          {h.text}
        </div>
      ))}
    </div>
  )
}
