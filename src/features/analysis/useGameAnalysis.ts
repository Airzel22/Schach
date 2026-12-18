import { useEffect, useState } from 'react'
import { ANALYSIS_VERSION, analyseGame, type AnalyseProgress } from './analyzeGame'
import { getGame, saveAnalysis } from './storage'
import type { GameAnalysis, PositionEval, SavedGame } from './types'

/**
 * Laufende Analysen leben auf Modulebene weiter: Verlässt man die Seite und kommt zurück,
 * wird nicht neu gestartet. Es läuft immer nur eine Partie gleichzeitig durch die Engine.
 */
interface Job {
  progress: AnalyseProgress
  listeners: Set<() => void>
  promise: Promise<GameAnalysis | null>
}
const jobs = new Map<string, Job>()
let chain: Promise<unknown> = Promise.resolve()

export function isAnalysed(g: SavedGame): boolean {
  return !!g.analysis && g.analysis.version === ANALYSIS_VERSION
}

/** Startet (oder liefert) die Analyse einer gespeicherten Partie. */
export function requestAnalysis(id: string): Job | null {
  const existing = jobs.get(id)
  if (existing) return existing
  const game = getGame(id)
  if (!game || isAnalysed(game)) return null
  const job: Job = {
    progress: { done: 0, total: game.moves.length + 1, evals: [] },
    listeners: new Set(),
    promise: Promise.resolve(null),
  }
  job.promise = chain.then(() =>
    analyseGame(game, (p) => {
      job.progress = p
      job.listeners.forEach((l) => l())
    }),
  )
  chain = job.promise.catch(() => null)
  job.promise
    .then((a) => {
      if (a) saveAnalysis(id, a)
    })
    .finally(() => {
      jobs.delete(id)
      job.listeners.forEach((l) => l())
    })
  jobs.set(id, job)
  return job
}

export function pendingAnalyses(): number {
  return jobs.size
}

export interface AnalysisState {
  analysis: GameAnalysis | null
  /** Zwischenstand (Bewertungen, die schon fertig sind) während die Analyse läuft. */
  partialEvals: (PositionEval | undefined)[]
  progress: number
  running: boolean
}

export function useGameAnalysis(game: SavedGame | undefined): AnalysisState {
  const [, force] = useState(0)
  const id = game?.id
  const done = game ? isAnalysed(game) : false

  useEffect(() => {
    if (!id || done) return
    const job = requestAnalysis(id)
    if (!job) return
    const l = () => force((n) => n + 1)
    job.listeners.add(l)
    return () => {
      job.listeners.delete(l)
    }
  }, [id, done])

  if (!game) return { analysis: null, partialEvals: [], progress: 0, running: false }
  if (done) return { analysis: game.analysis!, partialEvals: game.analysis!.evals, progress: 1, running: false }
  const job = jobs.get(game.id)
  return {
    analysis: null,
    partialEvals: job?.progress.evals ?? [],
    progress: job ? job.progress.done / job.progress.total : 0,
    running: !!job,
  }
}
