import { useEffect, useRef, useState } from 'react'
import { CHAT_MAX, QUICK_MESSAGES, isChatMuted, sendChat, setChatMuted, watchChat, type ChatMessage } from './chat'

interface Props {
  gameId: string
  me: { uid: string; name: string }
}

/** Chat mit dem Gegner. Stummschalten blendet die Nachrichten des Gegners aus (wird gespeichert). */
export function ChatPanel({ gameId, me }: Props) {
  const [msgs, setMsgs] = useState<ChatMessage[]>([])
  const [text, setText] = useState('')
  const [muted, setMuted] = useState(isChatMuted)
  const [open, setOpen] = useState(true)
  const [seen, setSeen] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    return watchChat(gameId, setMsgs, (e) => setError(e.message))
  }, [gameId])

  const visible = muted ? msgs.filter((m) => m.uid === me.uid) : msgs
  const unread = open ? 0 : Math.max(0, visible.filter((m) => m.uid !== me.uid).length - seen)

  useEffect(() => {
    if (open) setSeen(visible.filter((m) => m.uid !== me.uid).length)
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [open, visible.length, me.uid]) // eslint-disable-line react-hooks/exhaustive-deps

  const send = (t: string) => {
    if (!t.trim()) return
    setText('')
    sendChat(gameId, me, t).catch((e) => setError(e instanceof Error ? e.message : String(e)))
  }

  return (
    <section className={`chat ${open ? 'open' : ''}`}>
      <header className="chat-header">
        <button className="chat-title" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          💬 Chat {unread > 0 && <span className="chat-unread">{unread}</span>}
          <span className="chat-caret">{open ? '▾' : '▸'}</span>
        </button>
        <button
          className="chat-mute"
          title={muted ? 'Gegner-Nachrichten wieder anzeigen' : 'Gegner stummschalten'}
          onClick={() => {
            setChatMuted(!muted)
            setMuted(!muted)
          }}
        >
          {muted ? '🔇' : '🔈'}
        </button>
      </header>

      {open && (
        <>
          <div className="chat-list" ref={listRef}>
            {visible.length === 0 && (
              <p className="muted small chat-empty">{muted ? 'Gegner ist stummgeschaltet.' : 'Noch keine Nachrichten. Sag Hallo!'}</p>
            )}
            {visible.map((m) => (
              <div key={m.id} className={`chat-msg ${m.uid === me.uid ? 'mine' : ''}`}>
                {m.uid !== me.uid && <span className="chat-name">{m.name}</span>}
                <span className="chat-text">{m.text}</span>
              </div>
            ))}
          </div>
          <div className="chat-quick">
            {QUICK_MESSAGES.map((q) => (
              <button key={q} onClick={() => send(q)}>
                {q}
              </button>
            ))}
          </div>
          <form
            className="chat-form"
            onSubmit={(e) => {
              e.preventDefault()
              send(text)
            }}
          >
            <input
              className="input"
              placeholder="Nachricht…"
              value={text}
              maxLength={CHAT_MAX}
              onChange={(e) => setText(e.target.value)}
              // Pfeiltasten im Eingabefeld nicht als Zugnavigation werten
              onKeyDown={(e) => e.stopPropagation()}
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={!text.trim()}>
              Senden
            </button>
          </form>
          {error && <p className="form-error">{error}</p>}
        </>
      )}
    </section>
  )
}
