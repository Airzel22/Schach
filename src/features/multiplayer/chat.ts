import { addDoc, collection, limit, onSnapshot, orderBy, query, serverTimestamp, type Timestamp } from 'firebase/firestore'
import { db } from '../../lib/firebase'

/** games/{gameId}/chat/{id}: nur die beiden Spieler lesen und schreiben (firestore.rules). */
export interface ChatMessage {
  id: string
  uid: string
  name: string
  text: string
  createdAt: Timestamp | null
}

export const CHAT_MAX = 300

/** Schnellnachrichten, wie man sie von Schachseiten kennt. */
export const QUICK_MESSAGES = ['Viel Glück! 🍀', 'Guter Zug! 👏', 'Ups 😅', 'Danke!', 'Gut gespielt! 🤝', 'Revanche?']

const chatCol = (gameId: string) => collection(db(), 'games', gameId, 'chat')

export function watchChat(gameId: string, cb: (msgs: ChatMessage[]) => void, onError?: (e: Error) => void) {
  const q = query(chatCol(gameId), orderBy('createdAt'), limit(200))
  return onSnapshot(
    q,
    // Eigene Nachrichten erscheinen sofort (createdAt ist lokal noch null, bis der Server bestätigt)
    { includeMetadataChanges: false },
    (s) => cb(s.docs.map((d) => ({ id: d.id, ...(d.data({ serverTimestamps: 'estimate' }) as Omit<ChatMessage, 'id'>) }))),
    onError,
  )
}

export async function sendChat(gameId: string, me: { uid: string; name: string }, text: string) {
  const t = text.trim().slice(0, CHAT_MAX)
  if (!t) return
  await addDoc(chatCol(gameId), { uid: me.uid, name: me.name.slice(0, 40), text: t, createdAt: serverTimestamp() })
}

const MUTE_KEY = 'zugzwang.chatMuted'
export const isChatMuted = () => localStorage.getItem(MUTE_KEY) === '1'
export const setChatMuted = (muted: boolean) => localStorage.setItem(MUTE_KEY, muted ? '1' : '0')
