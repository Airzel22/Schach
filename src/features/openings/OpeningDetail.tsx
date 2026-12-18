import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getOpening } from './data'
import LearnMode from './LearnMode'
import PracticeMode from './PracticeMode'
import { useOpeningProgress } from './progress'

type Mode = 'learn' | 'practice'

export default function OpeningDetail() {
  const { id } = useParams()
  const opening = getOpening(id)
  const [mode, setMode] = useState<Mode>('learn')
  const [lineId, setLineId] = useState<string | 'all'>(opening?.lines[0].id ?? 'all')
  const { mastered, due } = useOpeningProgress()

  if (!opening) {
    return (
      <div className="page">
        <div className="card coming-soon">
          <h1>Eröffnung nicht gefunden</h1>
          <Link to=".." className="btn btn-primary">Zur Übersicht</Link>
        </div>
      </div>
    )
  }

  const done = mastered(opening.id)
  const dueIds = new Set(due(opening.id).map((d) => d.lineId))

  return (
    <div className="op-detail">
      <div className="op-topbar">
        <Link to=".." relative="path" className="btn btn-ghost">← Alle Eröffnungen</Link>
        <div className="op-title">
          <h1>{opening.name}</h1>
          <span className="muted small">
            {opening.eco} · Du spielst {opening.side === 'w' ? 'Weiß' : 'Schwarz'} · {done.size}/{opening.lines.length} gemeistert{dueIds.size > 0 && ` · ${dueIds.size} fällig`}
          </span>
        </div>
        <div className="segmented">
          <button className={mode === 'learn' ? 'active' : ''} onClick={() => setMode('learn')}>📖 Lernen</button>
          <button className={mode === 'practice' ? 'active' : ''} onClick={() => setMode('practice')}>🎯 Üben</button>
        </div>
      </div>

      {mode === 'learn' ? (
        <LearnMode
          key={opening.id}
          opening={opening}
          lineId={lineId === 'all' ? opening.lines[0].id : lineId}
          onLineChange={setLineId}
          mastered={done}
          due={dueIds}
          onPractice={(l) => {
            setLineId(l)
            setMode('practice')
          }}
        />
      ) : (
        <PracticeMode key={`${opening.id}-${lineId}`} opening={opening} lineId={lineId} onLineChange={setLineId} />
      )}
    </div>
  )
}
