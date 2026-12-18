import { Chess } from 'chess.js'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentSnapshot,
} from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { serverNow } from './serverTime'
import { tcKey } from './timeControls'
import type { Friendship, OnlineGame, QueueEntry, Side, TimeControl } from './types'

export const START_FEN = new Chess().fen()

const gamesCol = () => collection(db(), 'games')
const gameRef = (id: string) => doc(db(), 'games', id)
const queueRef = (uid: string) => doc(db(), 'queue', uid)

export const pairId = (a: string, b: string) => (a < b ? `${a}_${b}` : `${b}_${a}`)
export const opposite = (s: Side): Side => (s === 'w' ? 'b' : 'w')
export const colorOf = (g: Pick<OnlineGame, 'white' | 'black'>, uid: string | undefined): Side | null =>
  uid && g.white === uid ? 'w' : uid && g.black === uid ? 'b' : null
export const turnOf = (g: Pick<OnlineGame, 'moves'>): Side => (g.moves.length % 2 === 0 ? 'w' : 'b')

function toGame(s: DocumentSnapshot): OnlineGame | null {
  return s.exists() ? ({ id: s.id, ...s.data() } as OnlineGame) : null
}

export interface Me {
  uid: string
  name: string
}

// ---------------------------------------------------------------- Partien anlegen

export interface NewGameOptions {
  timeControl: TimeControl
  color: Side | 'random'
  rated: boolean
  /** Freund einladen (sonst offene Link-Partie). */
  invite?: string | null
}

/** Legt eine Partie an, der ein zweiter Spieler über den Link (oder als Eingeladener) beitritt. */
export async function createGame(me: Me, opts: NewGameOptions): Promise<string> {
  const color = opts.color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : opts.color
  const ref = doc(gamesCol())
  const ms = opts.timeControl.initial * 1000
  await setDoc(ref, {
    mode: opts.invite ? 'friend' : 'link',
    status: 'waiting',
    createdBy: me.uid,
    invited: opts.invite ?? null,
    white: color === 'w' ? me.uid : null,
    black: color === 'b' ? me.uid : null,
    players: [me.uid],
    names: { w: color === 'w' ? me.name : null, b: color === 'b' ? me.name : null },
    rated: opts.rated,
    moves: [],
    fen: START_FEN,
    timeControl: opts.timeControl,
    clocks: { w: ms, b: ms },
    lastMoveAt: null,
    drawOffer: null,
    rematchOffer: null,
    rematchGameId: null,
    result: null,
    winner: null,
    reason: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    endedAt: null,
  })
  return ref.id
}

export async function joinGame(game: OnlineGame, me: Me): Promise<void> {
  const seat: Side = game.white === null ? 'w' : 'b'
  await updateDoc(gameRef(game.id), {
    [seat === 'w' ? 'white' : 'black']: me.uid,
    players: [...game.players, me.uid],
    [`names.${seat}`]: me.name,
    status: 'active',
    lastMoveAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

/** Offene Partie zurückziehen oder Einladung ablehnen. */
export const cancelGame = (gameId: string) => deleteDoc(gameRef(gameId))

// ---------------------------------------------------------------- Partie spielen

export function watchGame(id: string, cb: (g: OnlineGame | null) => void, onError?: (e: Error) => void) {
  return onSnapshot(gameRef(id), (s) => cb(toGame(s)), onError)
}

/** Verstrichene Zeit des Spielers am Zug, Stand jetzt (Serverzeit geschätzt). */
export function elapsedForTurn(g: OnlineGame): number {
  if (g.status !== 'active' || g.timeControl.initial === 0 || g.moves.length < 2 || !g.lastMoveAt) return 0
  return Math.max(0, serverNow() - g.lastMoveAt.toMillis())
}

/** Restzeiten, wie sie gerade angezeigt werden sollen. */
export function liveClocks(g: OnlineGame): { w: number; b: number } {
  const t = turnOf(g)
  const e = elapsedForTurn(g)
  return { ...g.clocks, [t]: g.clocks[t] - e }
}

function endState(chess: Chess): Partial<OnlineGame> | null {
  if (!chess.isGameOver()) return null
  if (chess.isCheckmate()) {
    const winner: Side = chess.turn() === 'w' ? 'b' : 'w'
    return { status: 'finished', winner, result: winner === 'w' ? '1-0' : '0-1', reason: 'Schachmatt' }
  }
  const reason = chess.isStalemate()
    ? 'Patt'
    : chess.isThreefoldRepetition()
      ? 'Dreifache Wiederholung'
      : chess.isInsufficientMaterial()
        ? 'Ungenügendes Material'
        : '50-Züge-Regel'
  return { status: 'finished', winner: null, result: '1/2-1/2', reason }
}

/**
 * Zug senden. Die Legalität prüft der Client mit chess.js; die Firestore-Regeln stellen sicher,
 * dass nur der Spieler am Zug genau einen Zug anhängt und die Uhr nicht manipuliert wird.
 */
export async function sendMove(g: OnlineGame, uid: string, san: string, offerDraw = false): Promise<void> {
  const me = colorOf(g, uid)
  if (!me || me !== turnOf(g) || g.status !== 'active') throw new Error('Du bist nicht am Zug.')
  const chess = new Chess()
  for (const m of g.moves) chess.move(m)
  chess.move(san)

  const clocks = { ...g.clocks }
  if (g.timeControl.initial > 0 && g.moves.length >= 2) {
    clocks[me] = Math.max(0, Math.round(g.clocks[me] - elapsedForTurn(g) + g.timeControl.increment * 1000))
  }
  const end = endState(chess)
  await updateDoc(gameRef(g.id), {
    moves: [...g.moves, san],
    fen: chess.fen(),
    clocks,
    lastMoveAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    // Ein eigener Zug lehnt ein offenes Remisangebot des Gegners ab
    drawOffer: offerDraw ? me : null,
    ...(end ? { ...end, endedAt: serverTimestamp() } : {}),
  })
}

export async function resign(g: OnlineGame, uid: string) {
  const me = colorOf(g, uid)!
  const winner = opposite(me)
  await updateDoc(gameRef(g.id), {
    status: 'finished',
    winner,
    result: winner === 'w' ? '1-0' : '0-1',
    reason: 'Aufgabe',
    drawOffer: null,
    endedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

export async function abort(g: OnlineGame) {
  await updateDoc(gameRef(g.id), {
    status: 'aborted',
    reason: 'Abgebrochen',
    drawOffer: null,
    endedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

export async function offerDraw(g: OnlineGame, uid: string) {
  await updateDoc(gameRef(g.id), { drawOffer: colorOf(g, uid), updatedAt: serverTimestamp() })
}

export async function declineDraw(g: OnlineGame) {
  await updateDoc(gameRef(g.id), { drawOffer: null, updatedAt: serverTimestamp() })
}

export async function acceptDraw(g: OnlineGame) {
  await updateDoc(gameRef(g.id), {
    status: 'finished',
    winner: null,
    result: '1/2-1/2',
    reason: 'Remis vereinbart',
    drawOffer: null,
    endedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

/** Zeitüberschreitung des Gegners melden. Remis, wenn man selbst nicht mehr mattsetzen kann. */
export async function claimTimeout(g: OnlineGame, uid: string) {
  const me = colorOf(g, uid)!
  const loser = opposite(me)
  const mine = new Chess(g.fen)
    .board()
    .flat()
    .filter((p) => p && p.color === me && p.type !== 'k')
  const draw = mine.length === 0 || (mine.length === 1 && (mine[0]!.type === 'n' || mine[0]!.type === 'b'))
  await updateDoc(gameRef(g.id), {
    status: 'finished',
    winner: draw ? null : me,
    result: draw ? '1/2-1/2' : me === 'w' ? '1-0' : '0-1',
    reason: draw ? 'Zeit (Remis, zu wenig Material)' : 'Zeit',
    clocks: { ...g.clocks, [loser]: 0 },
    drawOffer: null,
    endedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

export async function offerRematch(g: OnlineGame, uid: string) {
  await updateDoc(gameRef(g.id), { rematchOffer: colorOf(g, uid), updatedAt: serverTimestamp() })
}

/** Revanche annehmen: neue Partie mit getauschten Farben, der Gegner ist eingeladen. */
export async function acceptRematch(g: OnlineGame, me: Me): Promise<string> {
  const myColor = colorOf(g, me.uid)!
  const opponent = myColor === 'w' ? g.black! : g.white!
  const id = await createGame(me, { timeControl: g.timeControl, color: opposite(myColor), rated: g.rated, invite: opponent })
  await updateDoc(gameRef(g.id), { rematchGameId: id, rematchOffer: null, updatedAt: serverTimestamp() })
  return id
}

// ---------------------------------------------------------------- Listen

export function watchIncomingChallenges(uid: string, cb: (g: OnlineGame[]) => void) {
  const q = query(gamesCol(), where('invited', '==', uid), where('status', '==', 'waiting'))
  return onSnapshot(q, (s) => cb(s.docs.map((d) => toGame(d)!)), (e) => console.warn(e))
}

export function watchMyGames(uid: string, cb: (g: OnlineGame[]) => void) {
  const q = query(gamesCol(), where('players', 'array-contains', uid), orderBy('updatedAt', 'desc'), limit(20))
  return onSnapshot(q, (s) => cb(s.docs.map((d) => toGame(d)!)), (e) => console.warn(e))
}

// ---------------------------------------------------------------- Partiesuche

const HEARTBEAT_MS = 10_000
const STALE_MS = 35_000

export async function enterQueue(me: Me, tc: TimeControl, rated: boolean, rating: number) {
  await setDoc(queueRef(me.uid), {
    uid: me.uid,
    name: me.name,
    tcKey: tcKey(tc),
    timeControl: tc,
    rated,
    rating,
    gameId: null,
    createdAt: serverTimestamp(),
    heartbeat: serverTimestamp(),
  } satisfies Record<keyof QueueEntry, unknown>)
}

export const heartbeat = (uid: string) => updateDoc(queueRef(uid), { heartbeat: serverTimestamp() })
export const leaveQueue = (uid: string) => deleteDoc(queueRef(uid))
export const HEARTBEAT_INTERVAL = HEARTBEAT_MS

export function watchQueueEntry(uid: string, cb: (e: QueueEntry | null) => void) {
  return onSnapshot(queueRef(uid), (s) => cb(s.exists() ? (s.data() as QueueEntry) : null))
}

/**
 * Sucht einen wartenden Gegner mit gleicher Bedenkzeit und ähnlichem Rating und legt die Partie an.
 * Läuft als Transaktion, damit niemand doppelt gepaart wird. Gibt die neue gameId zurück oder null.
 */
export async function tryMatch(me: Me, entry: QueueEntry): Promise<string | null> {
  const q = query(
    collection(db(), 'queue'),
    where('tcKey', '==', entry.tcKey),
    where('gameId', '==', null),
    orderBy('createdAt'),
    limit(25),
  )
  const snap = await getDocs(q)
  const now = serverNow()
  const candidates = snap.docs
    .map((d) => d.data() as QueueEntry)
    .filter((c) => c.uid !== me.uid && c.rated === entry.rated)
    .filter((c) => c.heartbeat && now - c.heartbeat.toMillis() < STALE_MS)
    .sort((a, b) => Math.abs(a.rating - entry.rating) - Math.abs(b.rating - entry.rating))

  for (const c of candidates.slice(0, 3)) {
    const gameId = await runTransaction(db(), async (tx) => {
      const [theirs, mine] = await Promise.all([tx.get(queueRef(c.uid)), tx.get(queueRef(me.uid))])
      if (!theirs.exists() || theirs.data().gameId !== null) return null
      if (!mine.exists() || mine.data().gameId !== null) return null
      const ref = doc(gamesCol())
      const meWhite = Math.random() < 0.5
      const ms = entry.timeControl.initial * 1000
      tx.set(ref, {
        mode: 'matchmaking',
        status: 'active',
        createdBy: me.uid,
        invited: null,
        white: meWhite ? me.uid : c.uid,
        black: meWhite ? c.uid : me.uid,
        players: [me.uid, c.uid],
        names: { w: meWhite ? me.name : c.name, b: meWhite ? c.name : me.name },
        rated: entry.rated,
        moves: [],
        fen: START_FEN,
        timeControl: entry.timeControl,
        clocks: { w: ms, b: ms },
        lastMoveAt: serverTimestamp(),
        drawOffer: null,
        rematchOffer: null,
        rematchGameId: null,
        result: null,
        winner: null,
        reason: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        endedAt: null,
      })
      tx.update(queueRef(c.uid), { gameId: ref.id })
      tx.update(queueRef(me.uid), { gameId: ref.id })
      return ref.id
    }).catch((e) => {
      console.warn('Paarung fehlgeschlagen, nächster Kandidat', e)
      return null
    })
    if (gameId) return gameId
  }
  return null
}

// ---------------------------------------------------------------- Freunde

const friendshipRef = (a: string, b: string) => doc(db(), 'friendships', pairId(a, b))

export function watchFriendships(uid: string, cb: (f: Friendship[]) => void) {
  const q = query(collection(db(), 'friendships'), where('users', 'array-contains', uid))
  return onSnapshot(
    q,
    (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Friendship)),
    (e) => console.warn(e),
  )
}

/** Freundschaftsanfrage senden. Hat der andere schon angefragt, wird die Anfrage direkt angenommen. */
export async function sendFriendRequest(me: Me, other: { uid: string; name: string }) {
  if (other.uid === me.uid) throw new Error('Du kannst dich nicht selbst hinzufügen.')
  const ref = friendshipRef(me.uid, other.uid)
  const existing = await getDoc(ref)
  if (existing.exists()) {
    const f = existing.data() as Friendship
    if (f.status === 'pending' && f.to === me.uid) await acceptFriendRequest(ref.id, me)
    return
  }
  await setDoc(ref, {
    users: [me.uid, other.uid].sort(),
    from: me.uid,
    to: other.uid,
    status: 'pending',
    names: { [me.uid]: me.name, [other.uid]: other.name },
    createdAt: serverTimestamp(),
  })
}

export async function acceptFriendRequest(id: string, me: Me) {
  await updateDoc(doc(db(), 'friendships', id), {
    status: 'accepted',
    [`names.${me.uid}`]: me.name,
    acceptedAt: serverTimestamp(),
  })
}

export const removeFriendship = (id: string) => deleteDoc(doc(db(), 'friendships', id))

export async function searchUsers(text: string, excludeUid: string) {
  const t = text.trim().toLowerCase()
  if (t.length < 2) return []
  const q = query(
    collection(db(), 'users'),
    where('usernameLower', '>=', t),
    where('usernameLower', '<=', t + '\uf8ff'),
    limit(10),
  )
  const s = await getDocs(q)
  return s.docs
    .map((d) => d.data() as { uid: string; displayName: string; isGuest?: boolean })
    .filter((u) => u.uid !== excludeUid)
}

export async function getUserName(uid: string): Promise<string | null> {
  const s = await getDoc(doc(db(), 'users', uid))
  return s.exists() ? ((s.data().displayName as string) ?? null) : null
}
