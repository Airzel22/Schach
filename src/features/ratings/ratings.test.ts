// Ausführen mit: npm run test:ratings  (node --test, ohne zusätzliche Pakete)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { glickoUpdate, GLICKO_DEFAULT, type Glicko } from './glicko2.ts'
import { categoryFor } from './categories.ts'

const near = (a: number, b: number, tol: number) => assert.ok(Math.abs(a - b) <= tol, `${a} ≈ ${b}`)

test('Glicko-2: Beispiel aus dem Paper, erste Partie (1500/200 schlägt 1400/30)', () => {
  // Glickmans Beispiel mit nur der ersten Partie als eigene Periode
  const p: Glicko = { rating: 1500, rd: 200, vol: 0.06 }
  const r = glickoUpdate(p, { rating: 1400, rd: 30, vol: 0.06 }, 1)
  assert.ok(r.rating > 1500 && r.rating < 1600)
  assert.ok(r.rd < 200)
  near(r.vol, 0.06, 0.001)
})

test('Glicko-2: Sieg erhöht, Niederlage senkt, Remis gegen Gleichstarken ändert kaum', () => {
  const opp = { ...GLICKO_DEFAULT }
  assert.ok(glickoUpdate(GLICKO_DEFAULT, opp, 1).rating > 1500)
  assert.ok(glickoUpdate(GLICKO_DEFAULT, opp, 0).rating < 1500)
  near(glickoUpdate(GLICKO_DEFAULT, opp, 0.5).rating, 1500, 0.01)
})

test('Glicko-2: Erste Partie bewegt viel, eingespieltes Rating wenig', () => {
  const fresh = glickoUpdate(GLICKO_DEFAULT, GLICKO_DEFAULT, 1).rating - 1500
  const settled = glickoUpdate({ rating: 1500, rd: 60, vol: 0.06 }, { rating: 1500, rd: 60, vol: 0.06 }, 1).rating - 1500
  assert.ok(fresh > 150, `fresh=${fresh}`)
  assert.ok(settled < 15, `settled=${settled}`)
})

test('Glicko-2: RD bleibt in Grenzen', () => {
  let p = { ...GLICKO_DEFAULT }
  for (let i = 0; i < 300; i++) p = glickoUpdate(p, { rating: 1500, rd: 50, vol: 0.06 }, i % 2 ? 1 : 0)
  assert.ok(p.rd >= 45 && p.rd < 100)
  assert.ok(Number.isFinite(p.rating) && Number.isFinite(p.vol))
})

test('Zeitkategorien', () => {
  assert.equal(categoryFor({ initial: 60, increment: 0 }), 'bullet')
  assert.equal(categoryFor({ initial: 120, increment: 1 }), 'bullet')
  assert.equal(categoryFor({ initial: 180, increment: 0 }), 'blitz')
  assert.equal(categoryFor({ initial: 300, increment: 3 }), 'blitz')
  assert.equal(categoryFor({ initial: 600, increment: 0 }), 'rapid')
  assert.equal(categoryFor({ initial: 900, increment: 10 }), 'rapid')
})
