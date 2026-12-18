/**
 * Statistiken über die gespeicherten Partien, verknüpft mit der Analyse:
 * nicht nur „wie oft gewonnen“, sondern „warum verloren“ – mit Beispielstellungen und Trainingsempfehlung.
 * Reine Funktion ohne React (Eingabe: SavedGame[] aus features/analysis/storage).
 */
import { MOTIF_LESSON } from '../analysis/analyzeGame'
import { PHASE_NAME, toGermanSan } from '../analysis/coach'
import { openingFamily } from '../analysis/openingNames'
import type { Motif, MoveReview, Phase, SavedGame, Side } from '../analysis/types'

export type Outcome = 'win' | 'loss' | 'draw'

export function outcomeOf(g: SavedGame): Outcome | null {
  if (!g.playerColor || g.result === '*') return null
  if (g.result === '1/2-1/2') return 'draw'
  return (g.result === '1-0') === (g.playerColor === 'w') ? 'win' : 'loss'
}

export interface Example {
  gameId: string
  ply: number
  label: string
}

export interface Record3 {
  games: number
  wins: number
  draws: number
  losses: number
  /** Punkte in Prozent (Sieg 1, Remis ½). */
  score: number
}

export interface OpeningStat extends Record3 {
  key: string
  name: string
  color: Side
  /** „mit“ = eigene Eröffnung, „gegen“ = Eröffnung des Gegners */
  relation: 'mit' | 'gegen'
  trainerId?: string
  accuracy: number | null
  /** Ø Zugnummer des ersten eigenen Fehlers (Fehler/Patzer) */
  firstMistakeMove: number | null
  topMotif: Motif | null
  examples: Example[]
}

export interface Insight {
  kind: 'problem' | 'strength' | 'info'
  title: string
  text: string
  link?: { to: string; label: string }
  examples: Example[]
}

export interface Stats {
  total: Record3
  byColor: Record<Side, Record3>
  analysedCount: number
  unanalysed: string[]
  accuracy: number | null
  accuracyTrend: { gameId: string; accuracy: number; outcome: Outcome | null }[]
  phase: Partial<Record<Phase, number>>
  motifs: { motif: Motif; count: number; games: number; examples: Example[] }[]
  openings: OpeningStat[]
  insights: Insight[]
}

/** Eröffnungen, die typischerweise Schwarz wählt (für „mit“/„gegen“). */
const BLACK_OPENINGS = new Set([
  'Sizilianisch', 'Französisch', 'Caro-Kann', 'Skandinavisch', 'Pirc-Verteidigung', 'Moderne Verteidigung',
  'Aljechin-Verteidigung', 'Nimzowitsch-Verteidigung', 'Holländisch', 'Königsindisch', 'Grünfeld-Indisch',
  'Nimzo-Indisch', 'Damenindisch', 'Benoni', 'Slawisch', 'Albins Gegengambit', 'Englund-Gambit', 'Russisch (Petroff)',
  'Philidor-Verteidigung', 'Indische Verteidigung', 'Abgelehntes Damengambit', 'Angenommenes Damengambit',
])

const empty = (): Record3 => ({ games: 0, wins: 0, draws: 0, losses: 0, score: 0 })
function add(r: Record3, o: Outcome) {
  r.games++
  if (o === 'win') r.wins++
  else if (o === 'loss') r.losses++
  else r.draws++
  r.score = Math.round(((r.wins + r.draws / 2) / r.games) * 100)
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
const isError = (r: MoveReview) => r.classification === 'mistake' || r.classification === 'blunder'
const moveLabel = (r: MoveReview) => `${Math.floor(r.ply / 2) + 1}${r.color === 'w' ? '.' : '…'} ${toGermanSan(r.san)}`

function topMotifOf(reviews: MoveReview[]): Motif | null {
  const counts = new Map<Motif, number>()
  for (const r of reviews) for (const m of r.motifs) counts.set(m, (counts.get(m) ?? 0) + (m === 'positional' ? 0.5 : 1))
  const top = [...counts].sort((a, b) => b[1] - a[1])[0]
  return top ? top[0] : null
}

export function computeStats(all: SavedGame[]): Stats {
  const games = all.filter((g) => outcomeOf(g) !== null)
  const total = empty()
  const byColor = { w: empty(), b: empty() }
  const analysed = games.filter((g) => g.analysis)
  const motifMap = new Map<Motif, { count: number; games: Set<string>; examples: Example[] }>()
  const phaseVals: Record<Phase, number[]> = { opening: [], middlegame: [], endgame: [] }
  const openingMap = new Map<string, { stat: OpeningStat; acc: number[]; firstMistake: number[]; errors: MoveReview[]; worst: { r: MoveReview; gameId: string; drop: number }[] }>()

  for (const g of games) {
    const o = outcomeOf(g)!
    const me = g.playerColor!
    add(total, o)
    add(byColor[me], o)
    const mine = g.analysis?.moves.filter((r) => r.color === me) ?? []

    if (g.analysis) {
      for (const [p, v] of Object.entries(g.analysis.sides[me].phaseAccuracy)) phaseVals[p as Phase].push(v)
      for (const r of mine.filter(isError)) {
        for (const m of r.motifs) {
          const e = motifMap.get(m) ?? { count: 0, games: new Set(), examples: [] }
          e.count++
          e.games.add(g.id)
          if (e.examples.length < 4) e.examples.push({ gameId: g.id, ply: r.ply + 1, label: moveLabel(r) })
          motifMap.set(m, e)
        }
      }
    }

    if (g.opening) {
      const family = openingFamily(g.opening.name)
      const key = `${family}|${me}`
      let entry = openingMap.get(key)
      if (!entry) {
        const blackOpening = BLACK_OPENINGS.has(family) || BLACK_OPENINGS.has(g.opening.name)
        const relation = (blackOpening ? me === 'b' : me === 'w') ? 'mit' : 'gegen'
        entry = {
          stat: { key, name: family, color: me, relation, trainerId: g.opening.trainerId, accuracy: null, firstMistakeMove: null, topMotif: null, examples: [], ...empty() },
          acc: [],
          firstMistake: [],
          errors: [],
          worst: [],
        }
        openingMap.set(key, entry)
      }
      add(entry.stat, o)
      if (g.analysis) {
        entry.acc.push(g.analysis.sides[me].accuracy)
        const first = mine.find(isError)
        if (first) entry.firstMistake.push(Math.floor(first.ply / 2) + 1)
        const early = mine.filter((r) => isError(r) && r.ply < 40)
        entry.errors.push(...early)
        for (const r of early) entry.worst.push({ r, gameId: g.id, drop: r.winBefore - r.winAfter })
      }
    }
  }

  const openings = [...openingMap.values()]
    .map(({ stat, acc, firstMistake, errors, worst }) => ({
      ...stat,
      accuracy: avg(acc),
      firstMistakeMove: firstMistake.length ? Math.round(avg(firstMistake)!) : null,
      topMotif: topMotifOf(errors),
      examples: worst
        .sort((a, b) => b.drop - a.drop)
        .slice(0, 3)
        .map((w) => ({ gameId: w.gameId, ply: w.r.ply + 1, label: moveLabel(w.r) })),
    }))
    .sort((a, b) => b.games - a.games)

  const motifs = [...motifMap]
    .map(([motif, e]) => ({ motif, count: e.count, games: e.games.size, examples: e.examples }))
    .sort((a, b) => b.count - a.count)

  const phase: Partial<Record<Phase, number>> = {}
  for (const p of Object.keys(phaseVals) as Phase[]) {
    const a = avg(phaseVals[p])
    if (a !== null && phaseVals[p].length >= 2) phase[p] = Math.round(a)
  }

  const accuracyTrend = analysed
    .slice(0, 20)
    .reverse()
    .map((g) => ({ gameId: g.id, accuracy: Math.round(g.analysis!.sides[g.playerColor!].accuracy), outcome: outcomeOf(g) }))

  const stats: Stats = {
    total,
    byColor,
    analysedCount: analysed.length,
    unanalysed: games.filter((g) => !g.analysis).map((g) => g.id),
    accuracy: avg(analysed.map((g) => g.analysis!.sides[g.playerColor!].accuracy)),
    accuracyTrend,
    phase,
    motifs,
    openings,
    insights: [],
  }
  stats.insights = buildInsights(stats)
  return stats
}

const COLOR_NAME: Record<Side, string> = { w: 'Weiß', b: 'Schwarz' }
const PHASE_TIP: Record<Phase, string> = {
  opening: 'Lerne die ersten Züge deiner Eröffnungen im Eröffnungstrainer und halte dich an die Grundregeln: Zentrum, Entwicklung, Rochade.',
  middlegame: 'Mach vor jedem Zug einen Blunder-Check: Was droht der Gegner? Welche Figuren sind ungedeckt?',
  endgame: 'Im Endspiel zählt Technik: König aktivieren, Freibauern schieben, Grundendspiele üben.',
}
const inPhase = (p: Phase) => (p === 'opening' ? 'in der Eröffnung' : `im ${PHASE_NAME[p]}`)

function buildInsights(s: Stats): Insight[] {
  const out: Insight[] = []

  // 1) Problem-Eröffnungen
  for (const o of s.openings) {
    if (o.games < 2 || o.score >= 45) continue
    const parts: string[] = [`Mit ${COLOR_NAME[o.color]} holst du ${o.relation} ${o.name} nur ${o.score} % der Punkte (${o.wins} S, ${o.draws} R, ${o.losses} N).`]
    if (o.firstMistakeMove) parts.push(`Der erste größere Fehler passiert im Schnitt um Zug ${o.firstMistakeMove}.`)
    if (o.topMotif) parts.push(`Typisches Muster: ${MOTIF_LESSON[o.topMotif].title}. ${MOTIF_LESSON[o.topMotif].tip}`)
    out.push({
      kind: 'problem',
      title: `${o.relation === 'gegen' ? 'Gegen' : 'Mit'} ${o.name} läuft es nicht`,
      text: parts.join(' '),
      link: o.trainerId ? { to: `/learn/openings/${o.trainerId}`, label: `${o.name} im Eröffnungstrainer üben` } : undefined,
      examples: o.examples,
    })
  }

  // 2) Häufigster Fehlertyp
  const top = s.motifs.filter((m) => m.motif !== 'positional')[0]
  if (top && top.count >= 2) {
    out.push({
      kind: 'problem',
      title: `Häufigster Fehler: ${MOTIF_LESSON[top.motif].title}`,
      text: `${top.count}× in ${top.games} ${top.games === 1 ? 'Partie' : 'Partien'}. ${MOTIF_LESSON[top.motif].tip}`,
      examples: top.examples,
    })
  }

  // 3) Verpasste Chancen
  const missed = s.motifs.filter((m) => m.motif === 'missed-win' || m.motif === 'missed-capture' || m.motif === 'missed-mate')
  const missedCount = missed.reduce((a, m) => a + m.count, 0)
  if (missedCount >= 2 && top && !['missed-win', 'missed-capture', 'missed-mate'].includes(top.motif)) {
    out.push({
      kind: 'problem',
      title: 'Chancen liegen gelassen',
      text: `${missedCount}× hattest du Material oder sogar Matt auf dem Brett und hast es nicht gesehen. Taktik-Training hilft hier am meisten.`,
      examples: missed.flatMap((m) => m.examples).slice(0, 3),
    })
  }

  // 4) Schwächste Spielphase
  const phases = Object.entries(s.phase) as [Phase, number][]
  if (phases.length >= 2) {
    const worst = phases.reduce((a, b) => (b[1] < a[1] ? b : a))
    const best = phases.reduce((a, b) => (b[1] > a[1] ? b : a))
    if (best[1] - worst[1] >= 6) {
      out.push({
        kind: 'problem',
        title: `Schwächste Phase: ${PHASE_NAME[worst[0]]}`,
        text: `${inPhase(worst[0])[0].toUpperCase()}${inPhase(worst[0]).slice(1)} spielst du mit ${worst[1]} % Genauigkeit, ${inPhase(best[0])} mit ${best[1]} %. ${PHASE_TIP[worst[0]]}`,
        link: worst[0] === 'opening' ? { to: '/learn/openings', label: 'Zum Eröffnungstrainer' } : undefined,
        examples: [],
      })
    }
  }

  // 5) Stärken
  const strong = s.openings.filter((o) => o.games >= 2 && o.score >= 65).sort((a, b) => b.score - a.score)[0]
  if (strong) {
    out.push({
      kind: 'strength',
      title: `${strong.relation === 'gegen' ? 'Gegen' : 'Mit'} ${strong.name} läuft es`,
      text: `${strong.score} % der Punkte aus ${strong.games} Partien mit ${COLOR_NAME[strong.color]}. Bleib dabei!`,
      examples: [],
    })
  }

  // 6) Trend
  const t = s.accuracyTrend
  if (t.length >= 6) {
    const recent = avg(t.slice(-3).map((x) => x.accuracy))!
    const before = avg(t.slice(0, -3).map((x) => x.accuracy))!
    const diff = Math.round(recent - before)
    if (Math.abs(diff) >= 3) {
      out.push({
        kind: diff > 0 ? 'strength' : 'info',
        title: diff > 0 ? 'Du wirst genauer' : 'Zuletzt etwas ungenauer',
        text: `Deine letzten 3 Partien: Ø ${Math.round(recent)} % Genauigkeit, davor Ø ${Math.round(before)} %.`,
        examples: [],
      })
    }
  }
  return out
}
