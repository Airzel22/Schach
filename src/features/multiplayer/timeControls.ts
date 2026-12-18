import type { TimeControl } from './types'

export interface TimeControlPreset extends TimeControl {
  key: string
  label: string
  category: 'Bullet' | 'Blitz' | 'Schnell' | 'Klassisch' | 'Ohne Uhr'
}

export const TIME_CONTROLS: TimeControlPreset[] = [
  { key: '1+0', label: '1 min', initial: 60, increment: 0, category: 'Bullet' },
  { key: '2+1', label: '2 | 1', initial: 120, increment: 1, category: 'Bullet' },
  { key: '3+0', label: '3 min', initial: 180, increment: 0, category: 'Blitz' },
  { key: '3+2', label: '3 | 2', initial: 180, increment: 2, category: 'Blitz' },
  { key: '5+0', label: '5 min', initial: 300, increment: 0, category: 'Blitz' },
  { key: '10+0', label: '10 min', initial: 600, increment: 0, category: 'Schnell' },
  { key: '15+10', label: '15 | 10', initial: 900, increment: 10, category: 'Schnell' },
  { key: '30+0', label: '30 min', initial: 1800, increment: 0, category: 'Klassisch' },
]

export const UNLIMITED: TimeControlPreset = { key: '0+0', label: 'Ohne Uhr', initial: 0, increment: 0, category: 'Ohne Uhr' }

export const tcKey = (tc: TimeControl) => `${tc.initial / 60}+${tc.increment}`

export function tcLabel(tc: TimeControl): string {
  if (tc.initial === 0) return 'Ohne Uhr'
  const preset = TIME_CONTROLS.find((p) => p.initial === tc.initial && p.increment === tc.increment)
  return preset ? `${preset.label} · ${preset.category}` : `${tc.initial / 60} | ${tc.increment}`
}

/** Kategorie für Ratings (Bullet/Blitz/Schnell/Klassisch), nach chess.com-Grenzen. */
export function tcCategory(tc: TimeControl): TimeControlPreset['category'] {
  if (tc.initial === 0) return 'Ohne Uhr'
  const est = tc.initial + 40 * tc.increment
  if (est < 180) return 'Bullet'
  if (est < 600) return 'Blitz'
  if (est < 1800) return 'Schnell'
  return 'Klassisch'
}

export function formatClock(ms: number): string {
  const clamped = Math.max(0, ms)
  const totalSec = Math.floor(clamped / 1000)
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  if (clamped < 10_000) return `${m}:${String(s).padStart(2, '0')}.${Math.floor((clamped % 1000) / 100)}`
  return `${m}:${String(s).padStart(2, '0')}`
}
