import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getOpening } from './data'
import PracticeMode from './PracticeMode'
import { useOpeningProgress, type DueItem } from './progress'
import { lineById } from './tree'

interface QueueItem {
  openingId: string
  lineId: string
  /** Wurde in dieser Sitzung schon einmal mit Fehlern gespielt */
  retry?: boolean
}

/**
 * Wiederholungs-Sitzung: alle fälligen Varianten nacheinander üben.
 * Wird eine Variante mit Fehlern gespielt, kommt sie am Ende der Sitzung noch einmal dran.
 */
export default function ReviewSession() {
  const { due } = useOpeningProgress()
  // Die Warteschlange wird beim Start einmal festgelegt
  const [queue, setQueue] = useState<QueueItem[]>(() => due().map((d: DueItem) => ({ openingId: d.openingId, lineId: d.lineId })))
  const [index, setIndex] = useState(0)
  const [stats, setStats] = useState({ clean: 0, mistakes: 0 })

  const total = queue.length
  const item = queue[index]

  if (total === 0 || !item) {
    return (
      <div className="page">
        <div className="card coming-soon">
          <div className="cs-icon">{total === 0 ? '🌿' : '🏆'}</div>
          <h1>{total === 0 ? 'Nichts fällig' : 'Wiederholung geschafft!'}</h1>
          <p className="muted">
            {total === 0
              ? 'Gerade ist keine Variante zur Wiederholung fällig. Lerne neue Varianten oder schau später wieder vorbei.'
              : `${stats.clean} Durchgänge fehlerfrei, ${stats.mistakes} mit Fehlern. Die Varianten kommen wieder dran, kurz bevor du sie vergisst.`}
          </p>
          <Link to=".." relative="path" className="btn btn-primary">Zu den Eröffnungen</Link>
        </div>
      </div>
    )
  }

  const opening = getOpening(item.openingId)!
  const line = lineById(opening, item.lineId)!

  const next = (clean: boolean) => {
    setStats((s) => (clean ? { ...s, clean: s.clean + 1 } : { ...s, mistakes: s.mistakes + 1 }))
    // Mit Fehlern → am Ende noch einmal (aber nur einmal pro Sitzung)
    if (!clean && !item.retry) setQueue((q) => [...q, { ...item, retry: true }])
    setIndex((i) => i + 1)
  }

  return (
    <div className="op-detail">
      <div className="op-topbar">
        <Link to=".." relative="path" className="btn btn-ghost">← Beenden</Link>
        <div className="op-title">
          <h1>⏰ Wiederholung</h1>
          <span className="muted small">
            {opening.name} · {line.name} · Du spielst {opening.side === 'w' ? 'Weiß' : 'Schwarz'}
            {item.retry && ' · zweiter Versuch'}
          </span>
        </div>
        <div className="review-count">
          <strong>{index + 1}</strong>
          <span className="muted"> / {queue.length}</span>
        </div>
      </div>
      <div className="review-progress">
        <div className="progress">
          <div className="progress-fill" style={{ width: `${(index / queue.length) * 100}%` }} />
        </div>
      </div>
      <PracticeMode
        key={`${index}-${item.openingId}-${item.lineId}`}
        opening={opening}
        lineId={item.lineId}
        review={{ onNext: next, nextLabel: 'Weiter ▶' }}
      />
    </div>
  )
}
