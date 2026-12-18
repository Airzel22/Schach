import type { Puzzle } from './logic'

/**
 * Lädt die Puzzle-Dateien aus public/puzzles (erzeugt von scripts/build-puzzles.mjs).
 * Die Puzzles liegen in Ratingbändern zu je 200 Punkten, damit nur die passenden geladen werden.
 */
interface Index {
  bandSize: number
  bands: { band: number; file: string; count: number }[]
}

const base = `${import.meta.env.BASE_URL}puzzles/`
const cache = new Map<string, Promise<unknown>>()

function load<T>(file: string): Promise<T> {
  let p = cache.get(file)
  if (!p) {
    p = fetch(base + file).then((r) => {
      if (!r.ok) throw new Error(`Puzzles konnten nicht geladen werden (${r.status})`)
      return r.json()
    })
    p.catch(() => cache.delete(file))
    cache.set(file, p)
  }
  return p as Promise<T>
}

export const loadIndex = () => load<Index>('index.json')
export const loadDaily = () => load<Puzzle[]>('daily.json')
export const loadMates = () => load<Record<'mateIn1' | 'mateIn2' | 'mateIn3', Puzzle[]>>('mates.json')

/** Alle Puzzles in den Bändern um `rating` (± `spread` Bänder). */
export async function loadAround(rating: number, spread = 1): Promise<Puzzle[]> {
  const index = await loadIndex()
  const center = Math.floor(rating / index.bandSize) * index.bandSize
  const wanted = index.bands.filter((b) => Math.abs(b.band - center) <= spread * index.bandSize)
  // Ganz oben/unten gibt es wenige Puzzles: dann das nächstgelegene Band nehmen
  const files = wanted.length
    ? wanted
    : [...index.bands].sort((a, b) => Math.abs(a.band - center) - Math.abs(b.band - center)).slice(0, 2)
  const lists = await Promise.all(files.map((b) => load<Puzzle[]>(b.file)))
  return lists.flat()
}

/** Ein einzelnes Puzzle per ID suchen (z. B. für Links). Durchsucht alle Dateien. */
export async function findPuzzle(id: string): Promise<Puzzle | undefined> {
  const [daily, mates] = await Promise.all([loadDaily(), loadMates()])
  const quick = [...daily, ...Object.values(mates).flat()].find((p) => p.i === id)
  if (quick) return quick
  const index = await loadIndex()
  for (const b of index.bands) {
    const hit = (await load<Puzzle[]>(b.file)).find((p) => p.i === id)
    if (hit) return hit
  }
  return undefined
}
