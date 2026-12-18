// Baut die Puzzle-Auswahl für die Website aus der freien Lichess-Puzzle-Datenbank (CC0).
//
//   1. https://database.lichess.org/lichess_db_puzzle.csv.zst herunterladen
//   2. entpacken:  zstd -d lichess_db_puzzle.csv.zst   (oder: pip install zstandard)
//   3. node scripts/build-puzzles.mjs lichess_db_puzzle.csv
//
// Ergebnis: public/puzzles/band-XXXX.json (je 200 Ratingpunkte), daily.json (Tagespuzzles) und mates.json (Matt in 1/2/3).
// Ausgewählt werden nur beliebte, oft gespielte Puzzles mit stabiler Wertung, gleichmäßig
// verteilt über Themen und Schwierigkeit. Unterverwandlungen fehlen (das Brett wandelt noch automatisch in eine Dame um).
import { createReadStream, mkdirSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

const input = process.argv[2]
if (!input) {
  console.error('Aufruf: node scripts/build-puzzles.mjs <lichess_db_puzzle.csv>')
  process.exit(1)
}

/** Muss zu THEMES in src/features/puzzles/themes.ts passen. */
const THEMES = [
  'mateIn1', 'mateIn2', 'mateIn3', 'mateIn4', 'backRankMate', 'smotheredMate', 'anastasiaMate', 'arabianMate',
  'bodenMate', 'hookMate', 'doubleBishopMate', 'dovetailMate', 'epauletteMate', 'operaMate', 'pillsburysMate',
  'fork', 'pin', 'skewer', 'discoveredAttack', 'discoveredCheck', 'doubleCheck', 'hangingPiece', 'trappedPiece',
  'sacrifice', 'deflection', 'attraction', 'clearance', 'interference', 'intermezzo', 'xRayAttack',
  'capturingDefender', 'zugzwang', 'quietMove', 'defensiveMove', 'exposedKing', 'kingsideAttack',
  'queensideAttack', 'attackingF2F7', 'advancedPawn', 'promotion', 'enPassant', 'castling',
  'opening', 'middlegame', 'endgame', 'rookEndgame', 'pawnEndgame', 'bishopEndgame', 'knightEndgame',
  'queenEndgame', 'queenRookEndgame', 'oneMove', 'short', 'long', 'veryLong', 'mate', 'crushing', 'advantage',
]
const KNOWN = new Set(THEMES)
const BAND = 200
const MIN_RATING = 400
const MAX_RATING = 3200
/** Puzzles pro Thema und Ratingband */
const PER_THEME_BAND = 20
/** Zusätzliche gemischte Puzzles pro Ratingband (für den bewerteten Modus) */
const PER_BAND_MIX = 200
/** Matt-in-N extra (Mattübungen) */
const PER_MATE_BAND = 40
const DAILY_COUNT = 400

const bandOf = (r) => Math.max(MIN_RATING, Math.min(MAX_RATING - BAND, Math.floor(r / BAND) * BAND))

// Beste Kandidaten je Topf in begrenzten, sortierten Listen halten
class Top {
  constructor(n) { this.n = n; this.items = [] }
  add(score, p) {
    if (this.items.length >= this.n && score <= this.items[this.items.length - 1][0]) return
    this.items.push([score, p])
    this.items.sort((a, b) => b[0] - a[0])
    if (this.items.length > this.n) this.items.pop()
  }
}
const pots = new Map()
const pot = (key, n) => {
  let p = pots.get(key)
  if (!p) pots.set(key, (p = new Top(n)))
  return p
}
const daily = []

const rl = createInterface({ input: createReadStream(input), crlfDelay: Infinity })
let header = null
let total = 0
for await (const line of rl) {
  if (!header) { header = line.split(','); continue }
  total++
  const [id, fen, moves, rating, rd, popularity, plays, themes, , , dailyDate] = line.split(',')
  const r = Number(rating)
  const tags = themes.split(' ')
  const p = { i: id, f: fen, m: moves, r, t: tags.filter((t) => KNOWN.has(t)).join(' ') }
  if (moves.split(' ').some((m) => m.length === 5 && m[4] !== 'q')) continue // Unterverwandlung
  if (dailyDate) daily.push({ ...p, d: dailyDate })
  if (Number(popularity) < 85 || Number(plays) < 800 || Number(rd) > 85) continue
  if (r < MIN_RATING || r >= MAX_RATING) continue
  // Beliebtheit zählt am meisten, viele Spiele stabilisieren
  const score = Number(popularity) + Math.log10(Number(plays))
  const band = bandOf(r)
  pot(`mix:${band}`, PER_BAND_MIX).add(score, p)
  for (const t of tags) {
    if (!KNOWN.has(t)) continue
    pot(`${t}:${band}`, t.startsWith('mateIn') ? PER_MATE_BAND : PER_THEME_BAND).add(score, p)
  }
}

const bands = new Map()
for (const [key, top] of pots) {
  const band = Number(key.split(':')[1])
  if (!bands.has(band)) bands.set(band, new Map())
  for (const [, p] of top.items) bands.get(band).set(p.i, p)
}

const outDir = fileURLToPath(new URL('../public/puzzles/', import.meta.url))
mkdirSync(outDir, { recursive: true })
const index = []
let count = 0
for (const band of [...bands.keys()].sort((a, b) => a - b)) {
  const list = [...bands.get(band).values()].sort((a, b) => a.r - b.r)
  const name = `band-${String(band).padStart(4, '0')}.json`
  writeFileSync(outDir + name, JSON.stringify(list))
  index.push({ band, file: name, count: list.length })
  count += list.length
}
// Mattübungen: Matt in 1/2/3, von leicht nach schwer
const MATES_PER_BAND = 10
const mates = {}
for (const n of [1, 2, 3]) {
  const list = []
  for (const [key, top] of pots) {
    if (key.startsWith(`mateIn${n}:`)) list.push(...top.items.slice(0, MATES_PER_BAND).map(([, p]) => p))
  }
  mates[`mateIn${n}`] = list.sort((a, b) => a.r - b.r)
}
writeFileSync(outDir + 'mates.json', JSON.stringify(mates))

daily.sort((a, b) => a.d.localeCompare(b.d))
writeFileSync(outDir + 'daily.json', JSON.stringify(daily.slice(-DAILY_COUNT)))
writeFileSync(outDir + 'index.json', JSON.stringify({ bandSize: BAND, bands: index, source: 'Lichess puzzle database (CC0)', built: new Date().toISOString().slice(0, 10) }))
console.log(`${total} Puzzles gelesen, ${count} ausgewählt in ${index.length} Bändern, ${Object.values(mates).map((l) => l.length).join('/')} Mattaufgaben, ${Math.min(daily.length, DAILY_COUNT)} Tagespuzzles`)
