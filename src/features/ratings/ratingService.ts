import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore'
import type { User } from 'firebase/auth'
import { db } from '../../lib/firebase'
import { GLICKO_DEFAULT, glickoUpdate, type Glicko, type Score } from './glicko2'
import { categoryFor, type RatingCategory } from './categories'
import type { CategoryRating, RatingHistoryEntry, Ratings, UserProfile } from './types'

const freshCategory = (): CategoryRating => ({ ...GLICKO_DEFAULT, games: 0, wins: 0, losses: 0, draws: 0 })
export const defaultRatings = (): Ratings => ({
  bullet: freshCategory(),
  blitz: freshCategory(),
  rapid: freshCategory(),
})

const glickoOf = (c: CategoryRating): Glicko => ({ rating: c.rating, rd: c.rd, vol: c.vol })

function toProfile(uid: string, data: Record<string, unknown> | undefined): UserProfile | null {
  if (!data) return null
  const ratings = { ...defaultRatings(), ...(data.ratings as Partial<Ratings> | undefined) }
  return {
    uid,
    displayName: (data.displayName as string) || 'Unbekannt',
    photoURL: (data.photoURL as string) ?? null,
    ratings,
    lastRatedGame: data.lastRatedGame as string | undefined,
  }
}

/**
 * Legt das Profil an, falls es fehlt (Startwerte 1500 / RD 350), und hält Name und Bild aktuell.
 * Nach dem Login aufrufen; mehrfaches Aufrufen ist unkritisch.
 */
export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const ref = doc(db(), 'users', user.uid)
  const snap = await getDoc(ref)
  const base = { displayName: user.displayName ?? 'Spieler', photoURL: user.photoURL ?? null }
  if (!snap.exists()) {
    await setDoc(ref, { ...base, ratings: defaultRatings(), createdAt: serverTimestamp() })
  } else if (snap.data().photoURL !== base.photoURL) {
    // Den Namen nicht überschreiben: er kann in der Online-Lobby geändert werden
    await setDoc(ref, { photoURL: base.photoURL }, { merge: true })
  }
  return toProfile(user.uid, { ratings: defaultRatings(), ...base, ...snap.data(), photoURL: base.photoURL })!
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const snap = await getDoc(doc(db(), 'users', uid))
  return toProfile(uid, snap.data())
}

/** Gewertete Partien eines Spielers, älteste zuerst (für den Verlaufsgraphen). */
export async function getRatingHistory(uid: string, max = 500): Promise<RatingHistoryEntry[]> {
  const q = query(collection(db(), 'users', uid, 'ratingHistory'), orderBy('playedAt', 'desc'), limit(max))
  const snap = await getDocs(q)
  return snap.docs.map((d) => d.data() as RatingHistoryEntry).reverse()
}

/** Rangliste einer Kategorie. Spieler ohne gewertete Partie werden ausgeblendet. */
export async function getLeaderboard(category: RatingCategory, max = 50): Promise<UserProfile[]> {
  const q = query(collection(db(), 'users'), orderBy(`ratings.${category}.rating`, 'desc'), limit(max * 2))
  const snap = await getDocs(q)
  return snap.docs
    .map((d) => toProfile(d.id, d.data())!)
    .filter((p) => p.ratings[category].games > 0)
    .slice(0, max)
}

const scoreFor = (result: string, color: 'w' | 'b'): Score | null => {
  if (result === '1/2-1/2') return 0.5
  if (result === '1-0') return color === 'w' ? 1 : 0
  if (result === '0-1') return color === 'b' ? 1 : 0
  return null
}

export interface RecordResult {
  category: RatingCategory
  before: number
  after: number
  delta: number
  /** true, wenn die Partie schon vorher gewertet war (Aufruf ist idempotent) */
  alreadyRecorded: boolean
}

/**
 * EINSTIEGSPUNKT FÜR DAS MULTIPLAYER-MODUL.
 *
 * Bei Partieende von JEDEM der beiden Spieler mit der eigenen uid aufrufen, sobald
 * `games/{gameId}` `status: 'finished'` und `result` hat. Jeder Spieler aktualisiert nur sein
 * eigenes Profil (Firestore-Regeln erlauben nichts anderes). Mehrfaches Aufrufen schadet nicht.
 *
 * Für die Berechnung wird das Rating des Gegners VOR der Partie verwendet: Hat der Gegner die
 * Partie schon gewertet, kommt sein Vorher-Wert aus seinem Verlaufseintrag, sonst aus seinem Profil.
 * Partien mit `rated: false` werden übersprungen (Rückgabe null).
 */
export async function recordGameResult(gameId: string, uid: string): Promise<RecordResult | null> {
  const fs = db()
  return runTransaction(fs, async (tx) => {
    const gameSnap = await tx.get(doc(fs, 'games', gameId))
    const game = gameSnap.data()
    if (!game) throw new Error(`Partie ${gameId} nicht gefunden`)
    if (game.rated === false) return null
    if (game.status !== 'finished' || !game.result) throw new Error('Partie ist noch nicht beendet')

    const color: 'w' | 'b' | null = game.white === uid ? 'w' : game.black === uid ? 'b' : null
    if (!color) throw new Error('Du hast diese Partie nicht gespielt')
    const opponentUid: string | null = color === 'w' ? game.black : game.white
    if (!opponentUid) return null
    const score = scoreFor(game.result, color)
    if (score === null) return null
    const category = categoryFor(game.timeControl)

    const myHistRef = doc(fs, 'users', uid, 'ratingHistory', gameId)
    const [myHist, meSnap, oppSnap, oppHist] = await Promise.all([
      tx.get(myHistRef),
      tx.get(doc(fs, 'users', uid)),
      tx.get(doc(fs, 'users', opponentUid)),
      tx.get(doc(fs, 'users', opponentUid, 'ratingHistory', gameId)),
    ])

    if (myHist.exists()) {
      const h = myHist.data() as RatingHistoryEntry
      const before = Math.round(h.before.rating)
      const after = Math.round(h.after.rating)
      return { category, before, after, delta: after - before, alreadyRecorded: true }
    }

    const me = toProfile(uid, meSnap.data())
    if (!me) throw new Error('Profil fehlt: vorher ensureUserProfile(user) aufrufen')
    const opp = toProfile(opponentUid, oppSnap.data())
    const mine = me.ratings[category]
    const oppBefore: Glicko = oppHist.exists()
      ? (oppHist.data() as RatingHistoryEntry).before
      : opp
        ? glickoOf(opp.ratings[category])
        : GLICKO_DEFAULT

    const before = glickoOf(mine)
    const after = glickoUpdate(before, oppBefore, score)

    const entry: RatingHistoryEntry = {
      gameId,
      category,
      color,
      score,
      before,
      after,
      opponent: opponentUid,
      opponentName: opp?.displayName ?? 'Unbekannt',
      opponentRating: Math.round(oppBefore.rating),
      playedAt: Date.now(),
    }
    const updated: CategoryRating = {
      ...after,
      games: mine.games + 1,
      wins: mine.wins + (score === 1 ? 1 : 0),
      losses: mine.losses + (score === 0 ? 1 : 0),
      draws: mine.draws + (score === 0.5 ? 1 : 0),
    }

    tx.set(myHistRef, entry)
    tx.update(doc(fs, 'users', uid), { [`ratings.${category}`]: updated, lastRatedGame: gameId })

    const b = Math.round(before.rating)
    const a = Math.round(after.rating)
    return { category, before: b, after: a, delta: a - b, alreadyRecorded: false }
  })
}
