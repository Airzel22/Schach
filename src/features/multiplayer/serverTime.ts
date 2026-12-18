import { doc, getDocFromServer, serverTimestamp, updateDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'

/**
 * Schätzt den Versatz zwischen lokaler Uhr und Firestore-Serverzeit, damit beide Spieler
 * dieselbe Restzeit sehen. Misst über einen Schreib-/Lesevorgang am eigenen Profil.
 */
let offsetMs = 0
let synced: Promise<number> | null = null

export const serverNow = () => Date.now() + offsetMs

export function syncServerTime(uid: string): Promise<number> {
  if (synced) return synced
  synced = (async () => {
    const ref = doc(db(), 'users', uid)
    const t0 = Date.now()
    // updateDoc statt setDoc: legt nie ein Profil ohne Ratings-Startwerte an
    await updateDoc(ref, { lastSeen: serverTimestamp() })
    const snap = await getDocFromServer(ref)
    const t1 = Date.now()
    const server = snap.data()?.lastSeen?.toMillis?.()
    if (typeof server === 'number') offsetMs = server - (t0 + (t1 - t0) / 2)
    return offsetMs
  })().catch((e) => {
    synced = null
    console.warn('Serverzeit-Abgleich fehlgeschlagen', e)
    return 0
  })
  return synced
}
