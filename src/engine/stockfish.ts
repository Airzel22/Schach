/**
 * Dünner UCI-Wrapper um Stockfish (WASM) im Web Worker.
 * Alle Befehle laufen nacheinander über eine Warteschlange, damit sich Suchen nicht überlappen.
 */

export interface SearchOptions {
  /** Stockfish "Skill Level" 0–20 (0 = sehr schwach). */
  skill?: number
  /** Maximale Suchtiefe in Halbzügen. */
  depth?: number
  /** Maximale Denkzeit in ms. */
  movetime?: number
}

export interface AnalysisLine {
  multipv: number
  depth: number
  /** Bewertung in Centipawns aus Sicht der Seite am Zug. */
  cp?: number
  /** Matt in N Zügen (negativ = man wird mattgesetzt). */
  mate?: number
  /** Hauptvariante als UCI-Züge, z. B. ["e2e4", "e7e5"]. */
  pv: string[]
}

type Listener = (line: string) => void

export class StockfishEngine {
  private worker: Worker
  private listeners = new Set<Listener>()
  private queue: Promise<unknown>
  private currentSkill: number | null = null

  constructor(url = `${import.meta.env.BASE_URL}engine/stockfish.js`) {
    this.worker = new Worker(url)
    this.worker.onmessage = (e: MessageEvent) => {
      const line = typeof e.data === 'string' ? e.data : String(e.data ?? '')
      this.listeners.forEach((l) => l(line))
    }
    this.queue = this.waitFor('uciok', () => this.send('uci')).then(() => this.isReady())
  }

  private send(cmd: string) {
    this.worker.postMessage(cmd)
  }

  private waitFor(prefix: string, trigger: () => void, onLine?: Listener): Promise<string> {
    return new Promise((resolve) => {
      const listener: Listener = (line) => {
        onLine?.(line)
        if (line.startsWith(prefix)) {
          this.listeners.delete(listener)
          resolve(line)
        }
      }
      this.listeners.add(listener)
      trigger()
    })
  }

  private isReady() {
    return this.waitFor('readyok', () => this.send('isready'))
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const next = this.queue.then(task, task)
    this.queue = next.catch(() => undefined)
    return next
  }

  private goCommand({ depth, movetime }: SearchOptions) {
    const parts = ['go']
    if (depth) parts.push('depth', String(depth))
    if (movetime) parts.push('movetime', String(movetime))
    if (parts.length === 1) parts.push('depth', '12')
    return parts.join(' ')
  }

  private async prepare(fen: string, skill: number, multipv = 1) {
    if (skill !== this.currentSkill) {
      this.send(`setoption name Skill Level value ${skill}`)
      this.currentSkill = skill
    }
    this.send(`setoption name MultiPV value ${multipv}`)
    this.send('ucinewgame')
    await this.isReady()
    this.send(`position fen ${fen}`)
  }

  /** Liefert den besten Zug als UCI-String (z. B. "e2e4" oder "e7e8q"). */
  bestMove(fen: string, opts: SearchOptions = {}): Promise<string> {
    return this.enqueue(async () => {
      await this.prepare(fen, opts.skill ?? 20)
      const line = await this.waitFor('bestmove', () => this.send(this.goCommand(opts)))
      return line.split(' ')[1]
    })
  }

  /** Analysiert eine Stellung und gibt die besten N Varianten zurück (für Hilfsmodus und Trainer). */
  analyse(fen: string, opts: SearchOptions & { multipv?: number } = {}): Promise<AnalysisLine[]> {
    return this.enqueue(async () => {
      const multipv = opts.multipv ?? 3
      await this.prepare(fen, 20, multipv)
      const lines = new Map<number, AnalysisLine>()
      await this.waitFor(
        'bestmove',
        () => this.send(this.goCommand(opts)),
        (line) => {
          const parsed = parseInfo(line)
          if (parsed) lines.set(parsed.multipv, parsed)
        },
      )
      return [...lines.values()].sort((a, b) => a.multipv - b.multipv)
    })
  }

  stop() {
    this.send('stop')
  }

  terminate() {
    this.worker.terminate()
    this.listeners.clear()
  }
}

export function parseInfo(line: string): AnalysisLine | null {
  if (!line.startsWith('info') || !line.includes(' pv ')) return null
  const tokens = line.split(' ')
  const get = (key: string) => {
    const i = tokens.indexOf(key)
    return i >= 0 ? tokens[i + 1] : undefined
  }
  const scoreIdx = tokens.indexOf('score')
  const pvIdx = tokens.indexOf('pv')
  const result: AnalysisLine = {
    multipv: Number(get('multipv') ?? 1),
    depth: Number(get('depth') ?? 0),
    pv: tokens.slice(pvIdx + 1),
  }
  if (scoreIdx >= 0) {
    const kind = tokens[scoreIdx + 1]
    const value = Number(tokens[scoreIdx + 2])
    if (kind === 'cp') result.cp = value
    if (kind === 'mate') result.mate = value
  }
  return result
}

let shared: StockfishEngine | null = null

/** Eine gemeinsame Engine-Instanz für die ganze App (wird beim ersten Aufruf geladen). */
export function getEngine(): StockfishEngine {
  if (!shared) shared = new StockfishEngine()
  return shared
}
