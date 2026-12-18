// Tests für firestore.rules. Ausführen: npm run test:rules (startet den Firestore-Emulator).
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { addDoc, collection, getDocs, doc, getDoc, serverTimestamp, setDoc, Timestamp, updateDoc, deleteDoc, writeBatch } from 'firebase/firestore'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, describe, test } from 'node:test'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
let env

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-schach-rules',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
after(() => env.cleanup())
beforeEach(() => env.clearFirestore())

const as = (uid) => env.authenticatedContext(uid).firestore()
const anon = () => env.unauthenticatedContext().firestore()

function newGame(overrides = {}) {
  return {
    mode: 'link', status: 'waiting', createdBy: 'alice', invited: null,
    white: 'alice', black: null, players: ['alice'], names: { w: 'Alice', b: null },
    rated: false, moves: [], fen: START, timeControl: { initial: 180, increment: 2 },
    clocks: { w: 180000, b: 180000 }, lastMoveAt: null, drawOffer: null, rematchOffer: null,
    rematchGameId: null, result: null, winner: null, reason: null,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(), endedAt: null,
    ...overrides,
  }
}

/** Legt eine laufende Partie direkt an (ohne Regeln). */
async function seedActive(data = {}) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'games/g1'), {
      ...newGame({ status: 'active', black: 'bob', players: ['alice', 'bob'], names: { w: 'Alice', b: 'Bob' } }),
      lastMoveAt: Timestamp.now(),
      ...data,
    })
  })
}

describe('Partien anlegen und beitreten', () => {
  test('eigene offene Partie anlegen', async () => {
    await assertSucceeds(setDoc(doc(as('alice'), 'games/g1'), newGame()))
  })
  test('gewertet nur mit Uhr und nicht als Gast', async () => {
    await assertFails(setDoc(doc(as('alice'), 'games/g1'), newGame({ rated: true, timeControl: { initial: 0, increment: 0 }, clocks: { w: 0, b: 0 } })))
    const guest = env.authenticatedContext('alice', { firebase: { sign_in_provider: 'anonymous' } }).firestore()
    await assertFails(setDoc(doc(guest, 'games/g1'), newGame({ rated: true })))
    await assertSucceeds(setDoc(doc(guest, 'games/g1'), newGame({ rated: false })))
    await assertSucceeds(setDoc(doc(as('alice'), 'games/g2'), newGame({ rated: true })))
  })
  test('nicht im Namen anderer anlegen', async () => {
    await assertFails(setDoc(doc(as('mallory'), 'games/g1'), newGame()))
  })
  test('Uhren müssen zur Bedenkzeit passen', async () => {
    await assertFails(setDoc(doc(as('alice'), 'games/g1'), newGame({ clocks: { w: 999999, b: 180000 } })))
  })
  test('ohne Login nicht anlegen, aber lesen', async () => {
    await assertFails(setDoc(doc(anon(), 'games/g1'), newGame()))
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'games/g1'), newGame()))
    await assertSucceeds(getDoc(doc(anon(), 'games/g1')))
  })
  test('Beitreten über den Link', async () => {
    await setDoc(doc(as('alice'), 'games/g1'), newGame())
    await assertSucceeds(updateDoc(doc(as('bob'), 'games/g1'), {
      black: 'bob', players: ['alice', 'bob'], 'names.b': 'Bob', status: 'active',
      lastMoveAt: serverTimestamp(), updatedAt: serverTimestamp(),
    }))
  })
  test('Beitreten nur auf den freien Platz', async () => {
    await setDoc(doc(as('alice'), 'games/g1'), newGame())
    await assertFails(updateDoc(doc(as('bob'), 'games/g1'), {
      white: 'bob', players: ['alice', 'bob'], status: 'active', lastMoveAt: serverTimestamp(),
    }))
  })
  test('Freundes-Einladung: nur der Eingeladene darf beitreten', async () => {
    await setDoc(doc(as('alice'), 'games/g1'), newGame({ mode: 'friend', invited: 'bob' }))
    const join = (uid) => updateDoc(doc(as(uid), 'games/g1'), {
      black: uid, players: ['alice', uid], status: 'active', lastMoveAt: serverTimestamp(),
    })
    await assertFails(join('carol'))
    await assertSucceeds(join('bob'))
  })
  test('Einladung ablehnen und offene Partie zurückziehen', async () => {
    await setDoc(doc(as('alice'), 'games/g1'), newGame({ mode: 'friend', invited: 'bob' }))
    await assertFails(deleteDoc(doc(as('carol'), 'games/g1')))
    await assertSucceeds(deleteDoc(doc(as('bob'), 'games/g1')))
  })
})

describe('Züge', () => {
  const move = (uid, moves, extra = {}) =>
    updateDoc(doc(as(uid), 'games/g1'), { moves, fen: 'x', lastMoveAt: serverTimestamp(), updatedAt: serverTimestamp(), ...extra })

  test('Weiß zieht, Schwarz nicht doppelt', async () => {
    await seedActive()
    await assertFails(move('bob', ['e4']))
    await assertSucceeds(move('alice', ['e4']))
    await assertFails(move('alice', ['e4', 'e5']))
    await assertSucceeds(move('bob', ['e4', 'e5']))
  })
  test('Zuschauer dürfen nicht ziehen', async () => {
    await seedActive()
    await assertFails(move('carol', ['e4']))
  })
  test('frühere Züge dürfen nicht verändert werden', async () => {
    await seedActive({ moves: ['e4', 'e5'] })
    await assertFails(move('alice', ['d4', 'e5', 'Nf3']))
  })
  test('nicht zwei Züge auf einmal', async () => {
    await seedActive()
    await assertFails(move('alice', ['e4', 'e5']))
  })
  test('Uhr: keine Zeit dazuschummeln', async () => {
    await seedActive({ moves: ['e4', 'e5'] })
    await assertFails(move('alice', ['e4', 'e5', 'Nf3'], { clocks: { w: 190000, b: 180000 } }))
    await assertSucceeds(move('alice', ['e4', 'e5', 'Nf3'], { clocks: { w: 181500, b: 180000 } }))
  })
  test('Uhr: gegnerische Uhr bleibt unverändert', async () => {
    await seedActive({ moves: ['e4', 'e5'] })
    await assertFails(move('alice', ['e4', 'e5', 'Nf3'], { clocks: { w: 180000, b: 1000 } }))
  })
  test('Uhr: abgelaufene Zeit, kein Zug mehr', async () => {
    await seedActive({ moves: ['e4', 'e5'], clocks: { w: 5000, b: 180000 }, lastMoveAt: Timestamp.fromMillis(Date.now() - 60000) })
    await assertFails(move('alice', ['e4', 'e5', 'Nf3'], { clocks: { w: 0, b: 180000 } }))
  })
  test('Matt beendet die Partie mit dem Zug', async () => {
    await seedActive({ moves: ['f3', 'e5', 'g4'] })
    await assertSucceeds(move('bob', ['f3', 'e5', 'g4', 'Qh4#'], {
      status: 'finished', winner: 'b', result: '0-1', reason: 'Schachmatt', endedAt: serverTimestamp(),
    }))
  })
})

describe('Partie-Ende', () => {
  const end = (uid, data) => updateDoc(doc(as(uid), 'games/g1'), { endedAt: serverTimestamp(), ...data })
  test('Aufgeben nur zugunsten des Gegners', async () => {
    await seedActive({ moves: ['e4', 'e5'] })
    await assertFails(end('alice', { status: 'finished', winner: 'w', result: '1-0', reason: 'Aufgabe' }))
    await assertSucceeds(end('alice', { status: 'finished', winner: 'b', result: '0-1', reason: 'Aufgabe' }))
  })
  test('Remis nur nach Angebot des Gegners', async () => {
    await seedActive({ moves: ['e4', 'e5'] })
    const draw = { status: 'finished', winner: null, result: '1/2-1/2', reason: 'Remis vereinbart', drawOffer: null }
    await assertFails(end('bob', draw))
    await assertSucceeds(updateDoc(doc(as('alice'), 'games/g1'), { drawOffer: 'w' }))
    await assertFails(end('alice', draw))
    await assertSucceeds(end('bob', draw))
  })
  test('Abbrechen nur vor dem zweiten Zug', async () => {
    await seedActive({ moves: ['e4'] })
    await assertSucceeds(end('bob', { status: 'aborted', reason: 'Abgebrochen' }))
    await seedActive({ moves: ['e4', 'e5'] })
    await assertFails(end('bob', { status: 'aborted', reason: 'Abgebrochen' }))
  })
  test('Zeitüberschreitung nur, wenn die Zeit wirklich abgelaufen ist', async () => {
    const win = { status: 'finished', winner: 'w', result: '1-0', reason: 'Zeit', clocks: { w: 180000, b: 0 } }
    await seedActive({ moves: ['e4', 'e5', 'Nf3'], clocks: { w: 180000, b: 30000 } })
    await assertFails(end('alice', win))
    await seedActive({ moves: ['e4', 'e5', 'Nf3'], clocks: { w: 180000, b: 30000 }, lastMoveAt: Timestamp.fromMillis(Date.now() - 31000) })
    await assertFails(end('bob', { ...win, winner: 'b', result: '0-1' }))
    await assertSucceeds(end('alice', win))
  })
  test('Revanche anbieten nach Partieende', async () => {
    await seedActive({ moves: ['e4', 'e5'] })
    await assertFails(updateDoc(doc(as('alice'), 'games/g1'), { rematchOffer: 'w' }))
    await seedActive({ moves: ['e4', 'e5'], status: 'finished' })
    await assertSucceeds(updateDoc(doc(as('alice'), 'games/g1'), { rematchOffer: 'w' }))
  })
})

describe('Partiesuche', () => {
  const entry = (uid) => ({ uid, name: uid, tcKey: '3+2', timeControl: { initial: 180, increment: 2 }, rated: true, rating: 1200, gameId: null, createdAt: serverTimestamp(), heartbeat: serverTimestamp() })

  test('eigener Eintrag ja, fremder nein', async () => {
    await assertSucceeds(setDoc(doc(as('alice'), 'queue/alice'), entry('alice')))
    await assertFails(setDoc(doc(as('alice'), 'queue/bob'), entry('bob')))
  })
  test('Paarung legt Partie an und markiert beide Einträge', async () => {
    await setDoc(doc(as('alice'), 'queue/alice'), entry('alice'))
    await setDoc(doc(as('bob'), 'queue/bob'), entry('bob'))
    const db = as('bob')
    const b = writeBatch(db)
    b.set(doc(db, 'games/m1'), newGame({
      mode: 'matchmaking', status: 'active', createdBy: 'bob', white: 'alice', black: 'bob',
      players: ['bob', 'alice'], rated: true, lastMoveAt: serverTimestamp(),
    }))
    b.update(doc(db, 'queue/alice'), { gameId: 'm1' })
    b.update(doc(db, 'queue/bob'), { gameId: 'm1' })
    await assertSucceeds(b.commit())
  })
  test('keine Partie mit jemandem, der nicht sucht', async () => {
    await setDoc(doc(as('bob'), 'queue/bob'), entry('bob'))
    await assertFails(setDoc(doc(as('bob'), 'games/m1'), newGame({
      mode: 'matchmaking', status: 'active', createdBy: 'bob', white: 'alice', black: 'bob',
      players: ['bob', 'alice'], lastMoveAt: serverTimestamp(),
    })))
  })
  test('fremden Eintrag nicht beliebig ändern', async () => {
    await setDoc(doc(as('alice'), 'queue/alice'), entry('alice'))
    await assertFails(updateDoc(doc(as('bob'), 'queue/alice'), { gameId: 'nope' }))
    await assertFails(updateDoc(doc(as('bob'), 'queue/alice'), { rating: 3000 }))
  })
})

describe('Freunde', () => {
  const req = (from, to) => ({ users: [from, to].sort(), from, to, status: 'pending', names: {}, createdAt: serverTimestamp() })
  test('Anfrage senden und annehmen', async () => {
    await assertSucceeds(setDoc(doc(as('alice'), 'friendships/alice_bob'), req('alice', 'bob')))
    await assertFails(updateDoc(doc(as('alice'), 'friendships/alice_bob'), { status: 'accepted' }))
    await assertSucceeds(updateDoc(doc(as('bob'), 'friendships/alice_bob'), { status: 'accepted' }))
  })
  test('Dokument-ID muss zum Paar passen', async () => {
    await assertFails(setDoc(doc(as('alice'), 'friendships/bob_alice'), req('alice', 'bob')))
    await assertFails(setDoc(doc(as('alice'), 'friendships/bob_carol'), req('bob', 'carol')))
  })
  test('Fremde können Freundschaften nicht lesen', async () => {
    await setDoc(doc(as('alice'), 'friendships/alice_bob'), req('alice', 'bob'))
    await assertFails(getDoc(doc(as('carol'), 'friendships/alice_bob')))
    await assertSucceeds(getDoc(doc(as('carol'), 'friendships/alice_carol')))
  })
  test('beide dürfen entfernen', async () => {
    await setDoc(doc(as('alice'), 'friendships/alice_bob'), req('alice', 'bob'))
    await assertFails(deleteDoc(doc(as('carol'), 'friendships/alice_bob')))
    await assertSucceeds(deleteDoc(doc(as('bob'), 'friendships/alice_bob')))
  })
})

describe('Chat', () => {
  const msg = (uid, text = 'Viel Glück!') => ({ uid, name: uid, text, createdAt: serverTimestamp() })
  const chat = (uid) => collection(as(uid), 'games/g1/chat')
  test('Spieler schreiben und lesen', async () => {
    await seedActive()
    await assertSucceeds(addDoc(chat('alice'), msg('alice')))
    await assertSucceeds(addDoc(chat('bob'), msg('bob', 'Danke, dir auch')))
    await assertSucceeds(getDocs(chat('bob')))
  })
  test('Zuschauer weder lesen noch schreiben', async () => {
    await seedActive()
    await assertFails(addDoc(chat('carol'), msg('carol')))
    await assertFails(getDocs(chat('carol')))
  })
  test('nicht im Namen des Gegners, nicht leer, nicht zu lang', async () => {
    await seedActive()
    await assertFails(addDoc(chat('alice'), msg('bob')))
    await assertFails(addDoc(chat('alice'), msg('alice', '')))
    await assertFails(addDoc(chat('alice'), msg('alice', 'x'.repeat(301))))
    await assertFails(addDoc(chat('alice'), { ...msg('alice'), extra: 1 }))
  })
  test('Nachrichten nicht änderbar', async () => {
    await seedActive()
    const ref = await addDoc(chat('alice'), msg('alice'))
    await assertFails(updateDoc(doc(as('alice'), ref.path), { text: 'anders' }))
    await assertFails(deleteDoc(doc(as('alice'), ref.path)))
  })
})
