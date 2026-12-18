// Ausführen mit: npm run test:bot  (node --test, ohne zusätzliche Pakete)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { expectedScore, liveBotElo, nextRating, START_RATING } from './adaptive.ts'
import { strengthForElo } from '../../engine/strength.ts'

const fresh = { rating: START_RATING, games: 0, history: [] }

test('Sieg gegen gleich starken Bot hebt die Wertung, Niederlage senkt sie', () => {
  assert.ok(nextRating(fresh, START_RATING, 1) > START_RATING)
  assert.ok(nextRating(fresh, START_RATING, 0) < START_RATING)
  assert.equal(nextRating(fresh, START_RATING, 0.5), START_RATING)
})

test('Einpendeln: anfangs große, später kleine Schritte', () => {
  const early = nextRating(fresh, 800, 1) - 800
  const late = nextRating({ ...fresh, games: 60 }, 800, 1) - 800
  assert.ok(early > 2 * late, `${early} vs ${late}`)
})

test('Wertung bleibt im Bereich der Bot-Stärken', () => {
  assert.ok(nextRating({ ...fresh, rating: 410 }, 400, 0) >= 400)
  assert.ok(nextRating({ ...fresh, rating: 2790 }, 2800, 1) <= 2800)
})

test('Erwartungswert ist symmetrisch', () => {
  assert.equal(expectedScore(1000, 1000), 0.5)
  assert.ok(Math.abs(expectedScore(1200, 1000) + expectedScore(1000, 1200) - 1) < 1e-9)
})

test('Im Spiel: Rückstand macht den Bot etwas schwächer, Vorsprung stärker (max. ±120)', () => {
  assert.equal(liveBotElo(1000, 0), 1000)
  assert.ok(liveBotElo(1000, -5) < 1000)
  assert.ok(liveBotElo(1000, 5) > 1000)
  assert.equal(liveBotElo(1000, -30), 880)
})

test('Elo → Engine: monoton und an den festen Stufen identisch', () => {
  assert.deepEqual(
    { ...strengthForElo(1300), slipChance: 0 },
    { skill: 8, depth: 6, movetime: 250, slipChance: 0 },
  )
  let prev = strengthForElo(400)
  assert.ok(prev.slipChance > 0)
  for (let e = 450; e <= 2800; e += 50) {
    const s = strengthForElo(e)
    assert.ok(s.skill >= prev.skill && s.depth >= prev.depth && s.movetime >= prev.movetime, `bei ${e}`)
    prev = s
  }
  assert.equal(strengthForElo(1000).slipChance, 0)
})
