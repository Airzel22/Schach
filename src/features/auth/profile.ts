import type { User } from 'firebase/auth'
import { doc, getDocFromServer, onSnapshot, serverTimestamp, setDoc, updateDoc, type Timestamp } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { defaultRatings } from '../ratings/ratingService'

/**
 * Öffentliches Profil: users/{uid}.
 * `ratings` und `lastRatedGame` gehören dem Ratings-Modul (features/ratings) und werden hier nur beim Anlegen gesetzt.
 */
export interface UserProfile {
  uid: string
  displayName: string
  /** Kleingeschrieben, für die Freundessuche per Präfix. */
  usernameLower: string
  photoURL: string | null
  isGuest: boolean
  createdAt?: Timestamp
  lastSeen?: Timestamp
  [key: string]: unknown
}

export function nameOf(user: Pick<User, 'displayName' | 'uid'>): string {
  return user.displayName?.trim() || `Spieler-${user.uid.slice(0, 4).toUpperCase()}`
}

/** Legt das Profil an bzw. hält Name/Foto aktuell (merge, überschreibt keine fremden Felder). */
export async function ensureProfile(user: User, nameOverride?: string): Promise<void> {
  const ref = doc(db(), 'users', user.uid)
  // Vom Server lesen: ein lokaler Cache-Eintrag darf nicht als "Profil existiert" gelten
  const snap = await getDocFromServer(ref)
  const displayName = nameOverride ?? (snap.data()?.displayName as string | undefined) ?? nameOf(user)
  await setDoc(
    ref,
    {
      uid: user.uid,
      displayName,
      usernameLower: displayName.toLowerCase(),
      photoURL: user.photoURL ?? null,
      isGuest: user.isAnonymous,
      lastSeen: serverTimestamp(),
      // Neues Profil: Startwerte fürs Rating (verlangen die Firestore-Regeln)
      ...(snap.exists() ? {} : { createdAt: serverTimestamp(), ratings: defaultRatings() }),
    },
    { merge: true },
  )
}

export async function renameProfile(uid: string, displayName: string): Promise<void> {
  const name = displayName.trim().slice(0, 24)
  if (name.length < 2) throw new Error('Der Name muss mindestens 2 Zeichen haben.')
  await updateDoc(doc(db(), 'users', uid), { displayName: name, usernameLower: name.toLowerCase() })
}

export function watchProfile(uid: string, cb: (p: UserProfile | null) => void): () => void {
  return onSnapshot(
    doc(db(), 'users', uid),
    (s) => cb(s.exists() ? (s.data() as UserProfile) : null),
    (e) => console.error('Profil konnte nicht geladen werden', e),
  )
}
