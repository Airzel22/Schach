import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { Chess } from 'chess.js'
import { checkMove, parsePuzzle, pickDaily, pickPuzzle, type Puzzle } from './logic.ts'
import { BASIC_MATES, randomBasicMate, starsFor } from './basicMates.ts'

const dir = new URL('../../../public/puzzles/', import.meta.url)
const files = readdirSync(dir).filter((f) => f.startsWith('band-') || f === 'daily.json')
const all: Puzzle[] = files.flatMap((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Puzzle[])
const mates = JSON.parse(readFileSync(new URL('mates.json', dir), 'utf8')) as Record<string, Puzzle[]>

test('alle Puzzles sind spielbar (legale Züge)', () => {
  const list = [...all, ...Object.values(mates).flat()]
  assert.ok(list.length > 5000)
  for (const p of list) {
    const parsed = parsePuzzle(p)
    const chess = new Chess(p.f)
    chess.move({ from: parsed.setup.slice(0, 2), to: parsed.setup.slice(2, 4), promotion: parsed.setup[4] })
    assert.equal(chess.turn(), parsed.color, p.i)
    for (const uci of parsed.solution) {
      chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    }
  }
})

test('Unterverwandlungs-Puzzles sind dabei', () => {
  const under = all.filter((p) => p.m.split(' ').some((m) => m.length === 5 && m[4] !== 'q'))
  assert.ok(under.length >= 20, String(under.length))
})

test('Matt-in-N-Aufgaben enden mit Matt', () => {
  for (const [key, list] of Object.entries(mates)) {
    const n = Number(key.slice(-1))
    assert.ok(list.length >= 80, key)
    for (const p of list) {
      const parsed = parsePuzzle(p)
      assert.equal(Math.ceil(parsed.solution.length / 2), n, p.i)
      const chess = new Chess(p.f)
      for (const uci of [parsed.setup, ...parsed.solution]) chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
      assert.ok(chess.isCheckmate(), p.i)
    }
  }
})

test('checkMove akzeptiert die Lösung und alternative Mattzüge', () => {
  // Weiß: Dh5, Lc4; Schwarz Kf8? Einfaches Beispiel: zwei Mattzüge möglich
  const fen = '6k1/5ppp/8/8/8/8/8/R3R1K1 w - - 0 1'
  assert.equal(checkMove(fen, 'a1a8', 'a1a8'), 'correct')
  assert.equal(checkMove(fen, 'e1e8', 'a1a8'), 'correct') // auch Matt
  assert.equal(checkMove(fen, 'a1a7', 'a1a8'), 'wrong')
  assert.equal(checkMove('8/4P3/8/8/8/2k5/8/2K5 w - - 0 1', 'e7e8', 'e7e8q'), 'correct')
  // Unterverwandlung: Dame statt Springer ist falsch
  assert.equal(checkMove('8/4P3/8/8/8/2k5/8/2K5 w - - 0 1', 'e7e8q', 'e7e8n'), 'wrong')
})

test('pickPuzzle bevorzugt ungesehene Puzzles nahe am Rating und filtert Themen', () => {
  const pool: Puzzle[] = [
    { i: 'a', f: '', m: '', r: 1000, t: 'fork short' },
    { i: 'b', f: '', m: '', r: 1520, t: 'pin' },
    { i: 'c', f: '', m: '', r: 1480, t: 'fork' },
  ]
  assert.equal(pickPuzzle(pool, 1500, { seen: new Set(['b']), random: () => 0 })?.i, 'c')
  assert.equal(pickPuzzle(pool, 1500, { theme: 'pin', random: () => 0 })?.i, 'b')
  assert.equal(pickPuzzle(pool, 1500, { theme: 'fork', seen: new Set(['c']), random: () => 0 })?.i, 'a')
  assert.equal(pickPuzzle(pool, 1500, { theme: 'zugzwang' }), undefined)
})

test('Tagespuzzle ist pro Tag fest', () => {
  const list = [1, 2, 3, 4, 5]
  const d = new Date(2026, 11, 18, 9)
  assert.equal(pickDaily(list, d), pickDaily(list, new Date(2026, 11, 18, 23)))
  assert.notEqual(pickDaily(list, d), pickDaily(list, new Date(2026, 11, 19, 9)))
})

test('Grundmatt-Stellungen sind legal und Schwarz steht nicht im Schach', () => {
  let seed = 42
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
  for (const def of BASIC_MATES) {
    for (let i = 0; i < 200; i++) {
      const fen = randomBasicMate(def, rnd)
      const chess = new Chess(fen)
      assert.equal(chess.turn(), 'w')
      assert.ok(!chess.isGameOver(), fen)
      const black = new Chess(fen.replace(' w ', ' b '))
      assert.ok(!black.inCheck(), fen)
      const pieces = chess.board().flat().filter(Boolean)
      assert.equal(pieces.length, 2 + def.pieces.length, fen)
      if (def.id === 'kbb') {
        const bishops = pieces.filter((p) => p!.type === 'b').map((p) => (p!.square.charCodeAt(0) + Number(p!.square[1])) % 2)
        assert.notEqual(bishops[0], bishops[1], `gleichfarbige Läufer: ${fen}`)
      }
    }
  }
})

test('Sterne nach Zugzahl', () => {
  assert.equal(starsFor(9, 9, 10), 3)
  assert.equal(starsFor(12, 9, 10), 2)
  assert.equal(starsFor(30, 9, 10), 1)
  assert.equal(starsFor(16, null, 16), 3)
})
