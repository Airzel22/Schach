import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyPremoves, piecesFromFen, plyFromFen, premoveTargets, toMoveInput } from './premove.ts'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

test('FEN wird zur Figurenkarte', () => {
  const m = piecesFromFen(START)
  assert.equal(Object.keys(m).length, 32)
  assert.equal(m.e1, 'wK')
  assert.equal(m.d8, 'bQ')
})

test('Ziele nach Geometrie, durch Figuren hindurch, nie auf eigene Figuren', () => {
  const m = piecesFromFen(START)
  assert.deepEqual(premoveTargets(m, 'g1').sort(), ['f3', 'h3'])
  assert.deepEqual(premoveTargets(m, 'e2').sort(), ['d3', 'e3', 'e4', 'f3'])
  // Läufer c1: eigene Bauern blockieren nicht (könnten weg sein), landen aber nicht auf ihnen
  assert.ok(premoveTargets(m, 'c1').includes('h6'))
  assert.ok(!premoveTargets(m, 'c1').includes('d2'))
})

test('mehrere Premoves werden nacheinander angewendet, inkl. Rochade', () => {
  const m = applyPremoves(piecesFromFen(START), [
    { from: 'g1', to: 'f3' },
    { from: 'g2', to: 'g3' },
    { from: 'f1', to: 'g2' },
  ])
  assert.ok(premoveTargets(m, 'e1').includes('g1'))
  const c = applyPremoves(m, [{ from: 'e1', to: 'g1' }])
  assert.equal(c.g1, 'wK')
  assert.equal(c.f1, 'wR')
  assert.equal(c.h1, undefined)
})

test('Bauer auf letzter Reihe wird zur Dame', () => {
  const m = piecesFromFen('8/4P3/8/8/8/8/8/k6K w - - 0 1')
  assert.equal(applyPremoves(m, [{ from: 'e7', to: 'e8' }]).e8, 'wQ')
  assert.deepEqual(toMoveInput(m, { from: 'e7', to: 'e8' }), { from: 'e7', to: 'e8', promotion: 'q' })
  assert.deepEqual(toMoveInput(m, { from: 'h1', to: 'g1' }), { from: 'h1', to: 'g1' })
})

test('Halbzugzähler aus FEN', () => {
  assert.equal(plyFromFen(START), 0)
  assert.equal(plyFromFen('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'), 1)
  assert.equal(plyFromFen('r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3'), 4)
})
