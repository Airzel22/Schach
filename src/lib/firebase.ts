import { initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'
import { getFirestore, type Firestore } from 'firebase/firestore'

/**
 * Firebase wird nur initialisiert, wenn die Konfiguration in .env gesetzt ist
 * (siehe .env.example). Ohne Konfiguration läuft die App trotzdem: Bot-Spiel und
 * Trainer brauchen kein Backend.
 */
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const isFirebaseConfigured = Boolean(config.apiKey && config.projectId)

let app: FirebaseApp | null = null

function getApp(): FirebaseApp {
  if (!isFirebaseConfigured) throw new Error('Firebase ist nicht konfiguriert (.env fehlt).')
  if (!app) app = initializeApp(config)
  return app
}

export const firebaseAuth = (): Auth => getAuth(getApp())
export const db = (): Firestore => getFirestore(getApp())
