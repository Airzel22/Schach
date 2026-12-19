import { test } from 'node:test'
import assert from 'node:assert/strict'
import { acplBySide, eloFromAcpl, estimateGameRatings } from './gameRating.ts'
import type { Side } from './types.ts'

const colors = (n: number, first: Side = 'w'): Side[] =>
  Array.from({ length: n }, (_, i) => ((i % 2 === 0) === (first === 'w') ? 'w' : 'b'))
const fake = (cps: number[], first: Side = 'w') => ({
  evals: cps.map((cp) => ({ cp, pv: [], depth: 12 })),
  moves: colors(cps.length - 1, first).map((color) => ({ color }) as never),
})

test('ACPL zählt Verluste je Seite in klassischen Centipawns', () => {
  // Weiß verliert 230 roh (= 1 Bauer), Schwarz spielt perfekt
  const r = acplBySide([{ cp: 0 }, { cp: -230 }, { cp: -230 }], ['w', 'b'])
  assert.equal(Math.round(r.w.acpl), 100)
  assert.equal(r.b.acpl, 0)
  assert.equal(r.w.moves, 1)
})

test('Partie mit Schwarz am Zug zuerst ordnet Züge richtig zu', () => {
  const r = acplBySide([{ cp: 0 }, { cp: 460 }, { cp: 460 }], ['b', 'w'])
  assert.equal(Math.round(r.b.acpl), 200) // 460 roh = 2 Bauern
  assert.equal(r.w.acpl, 0)
})

test('entschiedene Stellungen und Matt-Werte sprengen den Schnitt nicht', () => {
  const r = acplBySide([{ cp: 0 }, { cp: -9990 }, { cp: -9990 }, { cp: -9990 }], ['w', 'b', 'w'])
  assert.equal(r.w.moves, 1) // zweiter Weißzug in verlorener Stellung zählt nicht
  assert.equal(Math.round(r.w.acpl), 300) // Verlust je Zug gedeckelt
})

test('Elo fällt mit steigendem ACPL und bleibt im Rahmen', () => {
  const values = [5, 15, 30, 60, 90].map((a) => eloFromAcpl(a, a, 0.5))
  for (let i = 1; i < values.length; i++) assert.ok(values[i] < values[i - 1], `${values}`)
  assert.ok(values[0] <= 3000 && values.at(-1)! >= 100)
  assert.equal(eloFromAcpl(400, 400, 0.5), 100)
  assert.ok(eloFromAcpl(30, 30, 0.5) > 1300 && eloFromAcpl(30, 30, 0.5) < 1700)
  assert.equal(eloFromAcpl(20, 20, 0.5) % 50, 0)
})

test('genauere Seite bekommt die höhere Schätzung, kurze Partien gelten als unsicher', () => {
  const cps = [0]
  for (let i = 0; i < 40; i++) cps.push(i % 2 === 0 ? cps.at(-1)! - 10 : cps.at(-1)! + 60) // Schwarz verliert mehr pro Zug
  const r = estimateGameRatings(fake(cps), '1-0')
  assert.ok(r.w.elo > r.b.elo)
  assert.equal(r.w.reliable, true)
  const short = estimateGameRatings(fake([0, 0, 0, 0, 0]), '*')
  assert.equal(short.w.reliable, false)
})
