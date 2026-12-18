import { Chess, type Move } from 'chess.js'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import type { Arrow } from 'react-chessboard'
import { GameBoard } from '../../components/board/GameBoard'
import { Button } from '../../components/ui/Button'
import type { MoveInput } from '../../game/useChessGame'
import { NotationBoard } from './NotationBoard'
import { FILES, RANKS, describeMove, makeMoveQuestion, pickSquare, toGerman, type MoveQuestion } from './notation'
import { DRILLS } from './drills'
import { useNotationProgress, type DrillMode } from './progress'


type Side = 'white' | 'black' | 'random'
interface Settings {
  timed: boolean
  side: Side
  coords: boolean
}

const TIME = 60
const PRACTICE_COUNT = 20
const GOOD = 'rgba(74, 222, 128, 0.75)'
const BAD = 'rgba(239, 68, 68, 0.75)'
const TARGET = 'rgba(232, 163, 61, 0.85)'

interface Feedback {
  ok: boolean
  text?: string
  styles?: Record<string, CSSProperties>
  arrows?: Arrow[]
  fenAfter?: string
}

interface Question {
  square: string
  orientation: 'white' | 'black'
  mq?: MoveQuestion
}

function orient(side: Side): 'white' | 'black' {
  return side === 'random' ? (Math.random() < 0.5 ? 'white' : 'black') : side
}

export default function Drill({ mode }: { mode: DrillMode }) {
  const info = DRILLS[mode]
  const { progress, recordSquare, recordAnswer, recordScore } = useNotationProgress()
  const [settings, setSettings] = useState<Settings>({ timed: true, side: 'white', coords: mode !== 'find' && mode !== 'name' })
  const [phase, setPhase] = useState<'setup' | 'running' | 'done'>('setup')
  const [q, setQ] = useState<Question | null>(null)
  const [score, setScore] = useState(0)
  const [asked, setAsked] = useState(0)
  const [streak, setStreak] = useState(0)
  const [bestStreak, setBestStreak] = useState(0)
  const [mistakes, setMistakes] = useState<string[]>([])
  const [timeLeft, setTimeLeft] = useState(TIME)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [typed, setTyped] = useState('')
  const [newRecord, setNewRecord] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  const newQuestion = useCallback(
    (prev?: Question | null) => {
      const isMove = mode === 'read' || mode === 'play'
      const mq = isMove ? makeMoveQuestion() : undefined
      setQ({
        square: isMove ? '' : pickSquare(progress.squareErrors, prev?.square),
        // Bei Zug-Aufgaben steht das Brett aus Sicht der Seite am Zug
        orientation: mq && settings.side === 'random' ? (mq.move.color === 'w' ? 'white' : 'black') : orient(settings.side),
        mq,
      })
      setTyped('')
      setFeedback(null)
    },
    [mode, progress.squareErrors, settings.side],
  )

  const start = () => {
    setScore(0)
    setAsked(0)
    setStreak(0)
    setBestStreak(0)
    setMistakes([])
    setTimeLeft(TIME)
    setNewRecord(false)
    setPhase('running')
    newQuestion(null)
    // Auf dem Handy liegt der Start-Knopf unter dem Brett: zurück nach oben, damit die Aufgabe sichtbar ist
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const finish = useCallback(() => {
    window.clearTimeout(timer.current)
    setPhase('done')
    setFeedback(null)
  }, [])

  // Ergebnis speichern, sobald die Runde vorbei ist
  useEffect(() => {
    if (phase === 'done' && settings.timed) setNewRecord(recordScore(mode, score))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  // Countdown im Zeitrennen
  useEffect(() => {
    if (phase !== 'running' || !settings.timed) return
    const id = window.setInterval(() => setTimeLeft((t) => Math.max(0, t - 1)), 1000)
    return () => {
      window.clearInterval(id)
    }
  }, [phase, settings.timed])
  useEffect(() => {
    if (phase === 'running' && settings.timed && timeLeft <= 0) finish()
  }, [timeLeft, phase, settings.timed, finish])

  useEffect(() => {
    return () => {
      window.clearTimeout(timer.current)
    }
  }, [])

  /** Antwort auswerten, Feedback zeigen und danach die nächste Aufgabe stellen. */
  const answer = (ok: boolean, fb: Feedback, mistake?: string) => {
    if (!q || feedback) return
    setFeedback(fb)
    setAsked((a) => a + 1)
    if (ok) {
      setScore((s) => s + 1)
      setStreak((s) => {
        setBestStreak((b) => Math.max(b, s + 1))
        return s + 1
      })
    } else {
      setStreak(0)
      if (mistake) setMistakes((m) => [...m, mistake])
      if (settings.timed) setTimeLeft((t) => Math.max(0, t - 3))
    }
    const delay = ok ? (mode === 'find' || mode === 'name' ? 350 : 700) : 1900
    const done = !settings.timed && asked + 1 >= PRACTICE_COUNT
    timer.current = window.setTimeout(() => (done ? finish() : newQuestion(q)), delay)
  }

  // ---------- Feld finden ----------
  const onFindClick = (square: string) => {
    if (phase !== 'running' || !q || mode !== 'find') return
    const ok = square === q.square
    recordSquare(q.square, ok, ok ? undefined : square)
    answer(
      ok,
      {
        ok,
        text: ok ? undefined : `Das war ${square}. ${q.square} ist hier.`,
        styles: ok ? { [square]: { background: GOOD } } : { [square]: { background: BAD }, [q.square]: { background: GOOD } },
      },
      ok ? undefined : `${q.square} gesucht, ${square} geklickt`,
    )
  }

  // ---------- Feld benennen ----------
  const submitName = (name: string) => {
    if (!q || mode !== 'name') return
    const ok = name === q.square
    recordSquare(q.square, ok, ok ? undefined : name)
    answer(
      ok,
      {
        ok,
        text: ok ? undefined : `Du hast ${name} getippt – richtig ist ${q.square}.`,
        styles: { [q.square]: { background: ok ? GOOD : BAD } },
      },
      ok ? undefined : `${q.square} als ${name} benannt`,
    )
  }
  const typeChar = (c: string) => {
    if (feedback || phase !== 'running') return
    if (FILES.includes(c as never)) setTyped(c)
    else if (RANKS.includes(c as never) && typed.length === 1) {
      setTyped(typed + c)
      submitName(typed + c)
    }
  }

  // ---------- Zug lesen ----------
  const chooseOption = (opt: string) => {
    if (!q?.mq || mode !== 'read') return
    const ok = opt === q.mq.answer
    recordAnswer(ok)
    answer(
      ok,
      { ok, text: ok ? describeMove(q.mq.move) : `Richtig ist ${q.mq.answer}: ${describeMove(q.mq.move)}` },
      ok ? undefined : `${q.mq.answer} statt ${opt}`,
    )
  }

  // ---------- Zug ausführen ----------
  const game = useMemo(() => new Chess(feedback?.fenAfter ?? q?.mq?.fen), [q, feedback?.fenAfter])
  const onPlayMove = (m: MoveInput): boolean => {
    if (!q?.mq || mode !== 'play' || feedback) return false
    let played: Move | null = null
    try {
      played = new Chess(q.mq.fen).move(m)
    } catch {
      return false // illegaler Zug: einfach nichts tun
    }
    const ok = played.san === q.mq.move.san
    recordAnswer(ok)
    answer(
      ok,
      {
        ok,
        text: ok ? describeMove(q.mq.move) : `Du hast ${toGerman(played.san)} gespielt. Gesucht war ${q.mq.answer}: ${describeMove(q.mq.move)}`,
        fenAfter: ok ? played.after : undefined,
        arrows: ok ? undefined : [{ startSquare: q.mq.move.from, endSquare: q.mq.move.to, color: 'rgba(74, 222, 128, 0.9)' }],
      },
      ok ? undefined : `${q.mq.answer} gesucht, ${toGerman(played.san)} gespielt`,
    )
    return ok
  }

  // Tastatur: Feldnamen tippen bzw. 1–4 für Antworten
  useEffect(() => {
    if (phase !== 'running') return
    const onKey = (e: KeyboardEvent) => {
      if (mode === 'name') {
        if (e.key === 'Backspace') setTyped('')
        else typeChar(e.key.toLowerCase())
      }
      if (mode === 'read' && q?.mq) {
        const i = Number(e.key) - 1
        if (i >= 0 && i < q.mq.options.length) chooseOption(q.mq.options[i])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
    }
  })

  // ---------- Brett-Darstellung ----------
  const boardStyles = useMemo(() => {
    const s: Record<string, CSSProperties> = {}
    if (phase === 'running' && q) {
      if (mode === 'name') s[q.square] = { background: TARGET, boxShadow: 'inset 0 0 0 4px #fff7' }
      if (mode === 'read' && q.mq) {
        s[q.mq.move.from] = { background: 'rgba(245, 197, 66, 0.45)' }
        s[q.mq.move.to] = { background: 'rgba(245, 197, 66, 0.6)' }
      }
    }
    return { ...s, ...feedback?.styles }
  }, [phase, q, mode, feedback])

  const readArrows: Arrow[] =
    mode === 'read' && q?.mq ? [{ startSquare: q.mq.move.from, endSquare: q.mq.move.to, color: 'rgba(232, 163, 61, 0.9)' }] : []

  const orientation = q?.orientation ?? (settings.side === 'black' ? 'black' : 'white')
  const best = progress.best[mode]

  const prompt = (() => {
    if (!q) return null
    if (mode === 'find') return <>Finde <b className="nt-big">{q.square}</b></>
    if (mode === 'name') return <>Wie heißt das Feld? <b className="nt-big">{typed || '_ _'}</b></>
    if (mode === 'read') return <>Welche Notation passt zum Pfeil?</>
    return (
      <>
        {q.mq!.move.color === 'w' ? 'Weiß' : 'Schwarz'} spielt <b className="nt-big">{q.mq!.answer}</b>
      </>
    )
  })()

  return (
    <div className="play-layout nt-drill">
      <div className="board-column">
        {phase === 'running' && (
          <div className={`nt-prompt ${feedback ? (feedback.ok ? 'ok' : 'bad') : ''}`}>
            <span>{prompt}</span>
            {feedback && <span className="nt-verdict">{feedback.ok ? '✓' : '✗'}</span>}
          </div>
        )}
        {mode === 'play' && phase === 'running' ? (
          <GameBoard
            game={game}
            orientation={orientation}
            playerColor={feedback ? null : (q?.mq?.move.color ?? null)}
            onMove={onPlayMove}
            arrows={feedback?.arrows}
          />
        ) : (
          <NotationBoard
            fen={mode === 'read' || mode === 'play' ? q?.mq?.fen ?? 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' : undefined}
            orientation={orientation}
            showCoords={settings.coords || phase !== 'running'}
            squareStyles={boardStyles}
            arrows={phase === 'running' ? readArrows : []}
            onSquareClick={mode === 'find' ? onFindClick : undefined}
          />
        )}
      </div>

      <aside className="side-panel card">
        <div className="panel-header">
          <h2>
            {info.icon} {info.title}
          </h2>
          <Link to="/learn/notation" className="btn btn-ghost">
            ← Übersicht
          </Link>
        </div>

        {phase === 'setup' && (
          <>
            <p className="muted">{info.short}</p>
            <div className="nt-setting">
              <span className="op-label small muted">Modus</span>
              <div className="segmented">
                <button className={settings.timed ? 'active' : ''} onClick={() => setSettings({ ...settings, timed: true })}>
                  ⏱ Zeitrennen
                </button>
                <button className={!settings.timed ? 'active' : ''} onClick={() => setSettings({ ...settings, timed: false })}>
                  🧘 Üben
                </button>
              </div>
              <span className="small muted">
                {settings.timed ? `${TIME} Sekunden, so viele wie möglich. Fehler kosten 3 Sekunden.` : `${PRACTICE_COUNT} Aufgaben ohne Zeitdruck.`}
              </span>
            </div>
            <div className="nt-setting">
              <span className="small muted">Brett aus Sicht von</span>
              <div className="segmented">
                {(['white', 'black', 'random'] as Side[]).map((s) => (
                  <button key={s} className={settings.side === s ? 'active' : ''} onClick={() => setSettings({ ...settings, side: s })}>
                    {s === 'white' ? 'Weiß' : s === 'black' ? 'Schwarz' : 'Zufall'}
                  </button>
                ))}
              </div>
            </div>
            <label className="nt-toggle">
              <input type="checkbox" checked={settings.coords} onChange={(e) => setSettings({ ...settings, coords: e.target.checked })} />
              Koordinaten am Brettrand zeigen {mode === 'find' || mode === 'name' ? '(leichter)' : ''}
            </label>
            {best !== undefined && <p className="small muted">Dein Rekord im Zeitrennen: <b className="accent">{best}</b></p>}
            <Button variant="primary" className="btn-lg" onClick={start}>
              Los geht's
            </Button>
          </>
        )}

        {phase === 'running' && (
          <>
            <div className="nt-stats">
              <div>
                <span className="small muted">Punkte</span>
                <b>{score}</b>
              </div>
              <div>
                <span className="small muted">Serie</span>
                <b>{streak >= 3 ? `🔥 ${streak}` : streak}</b>
              </div>
              <div>
                <span className="small muted">{settings.timed ? 'Zeit' : 'Aufgabe'}</span>
                <b className={settings.timed && timeLeft <= 10 ? 'nt-hurry' : ''}>
                  {settings.timed ? `${timeLeft}s` : `${Math.min(asked + 1, PRACTICE_COUNT)}/${PRACTICE_COUNT}`}
                </b>
              </div>
            </div>
            {settings.timed && (
              <div className="progress">
                <div className="progress-fill" style={{ width: `${(timeLeft / TIME) * 100}%` }} />
              </div>
            )}
            <p className="small muted">{info.how}</p>

            {mode === 'name' && (
              <div className="nt-pad">
                <div className="nt-pad-row">
                  {FILES.map((f) => (
                    <button key={f} className={`nt-key ${typed === f ? 'active' : ''}`} onClick={() => typeChar(f)}>
                      {f}
                    </button>
                  ))}
                </div>
                <div className="nt-pad-row">
                  {RANKS.map((r) => (
                    <button key={r} className="nt-key" disabled={typed.length !== 1} onClick={() => typeChar(r)}>
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mode === 'read' && q?.mq && (
              <div className="nt-options">
                {q.mq.options.map((o, i) => {
                  const state = feedback ? (o === q.mq!.answer ? 'ok' : '') : ''
                  return (
                    <button key={o} className={`nt-option ${state}`} onClick={() => chooseOption(o)} disabled={!!feedback}>
                      <span className="nt-option-key">{i + 1}</span>
                      {o}
                    </button>
                  )
                })}
              </div>
            )}

            {feedback?.text && <div className={`explain nt-feedback ${feedback.ok ? 'ok' : 'bad'}`}>{feedback.text}</div>}

            <Button variant="ghost" onClick={finish}>
              Runde beenden
            </Button>
          </>
        )}

        {phase === 'done' && (
          <>
            <div className="nt-result">
              <span className="nt-result-score">{score}</span>
              <span className="muted">
                {settings.timed ? 'Punkte in 60 Sekunden' : `von ${asked} richtig`}
                {asked > 0 && ` · ${Math.round((score / asked) * 100)} % Treffer`}
              </span>
              {newRecord && <span className="badge">🏆 Neuer Rekord!</span>}
              {bestStreak >= 3 && <span className="small muted">Längste Serie: {bestStreak}</span>}
            </div>
            {mistakes.length > 0 && (
              <div>
                <h3>Deine Fehler</h3>
                <ul className="nt-mistakes">
                  {mistakes.slice(-8).map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
                {(mode === 'find' || mode === 'name') && (
                  <p className="small muted">Diese Felder kommen in den nächsten Runden öfter dran.</p>
                )}
              </div>
            )}
            <Button variant="primary" className="btn-lg" onClick={start}>
              Nochmal
            </Button>
            <Button variant="secondary" onClick={() => setPhase('setup')}>
              Einstellungen
            </Button>
          </>
        )}
      </aside>
    </div>
  )
}
