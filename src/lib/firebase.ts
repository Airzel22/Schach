import { initializeApp, type FirebaseApp } from 'firebase/app'
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, updateProfile, type Auth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore'

/**
 * Firebase wird nur initialisiert, wenn die Konfiguration in .env gesetzt ist
 * (siehe .env.example). Ohne Konfiguration läuft die App trotzdem: Bot-Spiel und
 * Trainer brauchen kein Backend.
 *
 * Mit VITE_FIREBASE_EMULATORS=true verbindet sich die App mit der lokalen Firebase
 * Emulator Suite (`npm run emulators`); dann reicht eine Demo-Projekt-ID.
 */
const useEmulators = import.meta.env.VITE_FIREBASE_EMULATORS === 'true'

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || (useEmulators ? 'demo-key' : undefined),
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || (useEmulators ? 'demo-schach' : undefined),
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const isFirebaseConfigured = Boolean(config.apiKey && config.projectId)

let app: FirebaseApp | null = null
let auth: Auth | null = null
let firestore: Firestore | null = null

function getApp(): FirebaseApp {
  if (!isFirebaseConfigured) throw new Error('Firebase ist nicht konfiguriert (.env fehlt).')
  if (!app) app = initializeApp(config)
  return app
}

export const firebaseAuth = (): Auth => {
  if (!auth) {
    auth = getAuth(getApp())
    if (useEmulators) {
      connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
      // Nur im Emulator: Test-Login ohne Google-Popup (für automatische Tests mit mehreren Browsern)
      const a = auth
      Object.assign(window, {
        __testSignIn: async (email: string, name: string) => {
          const cred = await createUserWithEmailAndPassword(a, email, 'test1234')
          await updateProfile(cred.user, { displayName: name })
          await a.currentUser?.reload()
        },
      })
    }
  }
  return auth
}

export const db = (): Firestore => {
  if (!firestore) {
    firestore = getFirestore(getApp())
    if (useEmulators) connectFirestoreEmulator(firestore, '127.0.0.1', 8080)
  }
  return firestore
}
