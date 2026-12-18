import type { Chess, Move } from 'chess.js'
import { getSettings } from './store'

/**
 * Soundeffekte, komplett per Web Audio synthetisiert: keine Audiodateien, also auch keine Lizenzfragen.
 * Andere Features können `playSound('end')` usw. direkt aufrufen (z. B. bei Aufgabe oder Zeitablauf).
 */
export type SoundKind = 'move' | 'capture' | 'check' | 'castle' | 'promote' | 'end' | 'start' | 'illegal' | 'notify'
export type SoundSetId = 'holz' | 'klar' | 'aus'

export const SOUND_SETS: { id: SoundSetId; name: string; hint: string }[] = [
  { id: 'holz', name: 'Holz', hint: 'Figuren klacken auf ein Holzbrett' },
  { id: 'klar', name: 'Digital', hint: 'Weiche, klare Töne' },
  { id: 'aus', name: 'Aus', hint: 'Keine Sounds' },
]

let ctx: AudioContext | null = null
let noise: AudioBuffer | null = null

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null
  if (!ctx) {
    ctx = new AudioContext()
    // Browser starten Audio erst nach einer Nutzeraktion
    const unlock = () => {
      void ctx?.resume()
    }
    window.addEventListener('pointerdown', unlock, { once: true })
    window.addEventListener('keydown', unlock, { once: true })
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function noiseBuffer(ac: AudioContext) {
  if (!noise) {
    noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.25), ac.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  return noise
}

/** Ein Holz-Klack: gefiltertes Rauschen (Anschlag) plus kurzer, fallender Ton (Resonanz). */
function knock(ac: AudioContext, out: AudioNode, t: number, { pitch = 1, strength = 1 } = {}) {
  const src = ac.createBufferSource()
  src.buffer = noiseBuffer(ac)
  const bp = ac.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.value = 1700 * pitch
  bp.Q.value = 1.2
  const ng = ac.createGain()
  ng.gain.setValueAtTime(0.0001, t)
  ng.gain.exponentialRampToValueAtTime(0.9 * strength, t + 0.003)
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.06)
  src.connect(bp).connect(ng).connect(out)
  src.start(t)
  src.stop(t + 0.08)

  const osc = ac.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(260 * pitch, t)
  osc.frequency.exponentialRampToValueAtTime(110 * pitch, t + 0.09)
  const og = ac.createGain()
  og.gain.setValueAtTime(0.0001, t)
  og.gain.exponentialRampToValueAtTime(0.8 * strength, t + 0.004)
  og.gain.exponentialRampToValueAtTime(0.0001, t + 0.12)
  osc.connect(og).connect(out)
  osc.start(t)
  osc.stop(t + 0.14)
}

/** Ein weicher Ton mit kurzem Anschlag. */
function tone(
  ac: AudioContext,
  out: AudioNode,
  t: number,
  freq: number,
  { dur = 0.18, type = 'sine' as OscillatorType, gain = 0.5 } = {},
) {
  const osc = ac.createOscillator()
  osc.type = type
  osc.frequency.value = freq
  const g = ac.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(g).connect(out)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

function playHolz(ac: AudioContext, out: AudioNode, kind: SoundKind, t: number) {
  switch (kind) {
    case 'move':
      return knock(ac, out, t)
    case 'capture':
      knock(ac, out, t, { pitch: 1.25, strength: 0.7 })
      return knock(ac, out, t + 0.05, { pitch: 0.85, strength: 1.2 })
    case 'castle':
      knock(ac, out, t)
      return knock(ac, out, t + 0.11, { pitch: 1.1 })
    case 'promote':
      knock(ac, out, t)
      tone(ac, out, t + 0.06, 784, { gain: 0.25 })
      return tone(ac, out, t + 0.14, 1175, { gain: 0.25, dur: 0.3 })
    case 'check':
      knock(ac, out, t, { strength: 1.1 })
      tone(ac, out, t + 0.02, 1318, { type: 'triangle', gain: 0.22, dur: 0.35 })
      return tone(ac, out, t + 0.02, 1976, { type: 'sine', gain: 0.08, dur: 0.3 })
    case 'end':
      return [523, 659, 784, 1047].forEach((f, i) => tone(ac, out, t + i * 0.09, f, { type: 'triangle', gain: 0.25, dur: 0.6 }))
    case 'start':
      tone(ac, out, t, 659, { type: 'triangle', gain: 0.2, dur: 0.25 })
      return tone(ac, out, t + 0.1, 988, { type: 'triangle', gain: 0.2, dur: 0.35 })
    case 'illegal':
      return tone(ac, out, t, 180, { type: 'square', gain: 0.06, dur: 0.12 })
    case 'notify':
      return tone(ac, out, t, 880, { type: 'sine', gain: 0.2, dur: 0.25 })
  }
}

function playKlar(ac: AudioContext, out: AudioNode, kind: SoundKind, t: number) {
  switch (kind) {
    case 'move':
      return tone(ac, out, t, 660, { dur: 0.09, gain: 0.35 })
    case 'capture':
      tone(ac, out, t, 520, { dur: 0.08, gain: 0.35 })
      return tone(ac, out, t + 0.06, 390, { dur: 0.12, gain: 0.4 })
    case 'castle':
      tone(ac, out, t, 660, { dur: 0.08, gain: 0.3 })
      return tone(ac, out, t + 0.09, 880, { dur: 0.1, gain: 0.3 })
    case 'promote':
      return [660, 880, 1320].forEach((f, i) => tone(ac, out, t + i * 0.06, f, { dur: 0.15, gain: 0.25 }))
    case 'check':
      tone(ac, out, t, 988, { dur: 0.1, gain: 0.3, type: 'triangle' })
      return tone(ac, out, t + 0.1, 988, { dur: 0.16, gain: 0.3, type: 'triangle' })
    case 'end':
      return [392, 523, 659, 784].forEach((f, i) => tone(ac, out, t + i * 0.1, f, { gain: 0.3, dur: 0.55 }))
    case 'start':
      return tone(ac, out, t, 784, { gain: 0.25, dur: 0.3 })
    case 'illegal':
      return tone(ac, out, t, 220, { type: 'triangle', gain: 0.15, dur: 0.12 })
    case 'notify':
      return tone(ac, out, t, 1046, { gain: 0.2, dur: 0.25 })
  }
}

/** Spielt einen Sound mit den aktuellen Einstellungen (oder gezielt mit einem Set, z. B. zum Vorhören). */
export function playSound(kind: SoundKind, set: SoundSetId = getSettings().soundSet) {
  const volume = getSettings().volume
  if (set === 'aus' || volume <= 0) return
  const ac = audio()
  if (!ac) return
  const master = ac.createGain()
  master.gain.value = volume
  master.connect(ac.destination)
  const t = ac.currentTime + 0.005
  if (set === 'holz') playHolz(ac, master, kind, t)
  else playKlar(ac, master, kind, t)
}

/** Welcher Sound passt zu diesem Zug? `after` ist die Stellung nach dem Zug. */
export function soundForMove(move: Move, after: Chess): SoundKind {
  if (after.isGameOver()) return 'end'
  if (after.inCheck()) return 'check'
  if (move.promotion) return 'promote'
  if (move.flags.includes('k') || move.flags.includes('q')) return 'castle'
  if (move.captured) return 'capture'
  return 'move'
}
