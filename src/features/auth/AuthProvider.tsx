import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth'
import { firebaseAuth, isFirebaseConfigured } from '../../lib/firebase'
import { ensureProfile, type UserProfile, watchProfile } from './profile'

interface AuthState {
  user: User | null
  /** Öffentliches Profil aus Firestore (users/{uid}); null bis geladen. */
  profile: UserProfile | null
  loading: boolean
  enabled: boolean
  signIn: () => Promise<void>
  /** Anonym als Gast spielen (Firebase Anonymous Auth). */
  signInAsGuest: (name?: string) => Promise<void>
  logOut: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(isFirebaseConfigured)

  useEffect(() => {
    if (!isFirebaseConfigured) return
    return onAuthStateChanged(firebaseAuth(), (u) => {
      setUser(u)
      setLoading(false)
      if (!u) setProfile(null)
    })
  }, [])

  // Profil anlegen/aktualisieren und live mitlesen
  useEffect(() => {
    if (!user) return
    // Gäste legen ihr Profil in signInAsGuest an (mit gewähltem Namen)
    if (!user.isAnonymous) ensureProfile(user).catch((e) => console.error('Profil konnte nicht angelegt werden', e))
    return watchProfile(user.uid, setProfile)
  }, [user])

  const value: AuthState = {
    user,
    profile,
    loading,
    enabled: isFirebaseConfigured,
    signIn: async () => {
      if (!isFirebaseConfigured) return
      await signInWithPopup(firebaseAuth(), new GoogleAuthProvider())
    },
    signInAsGuest: async (name) => {
      if (!isFirebaseConfigured) return
      const cred = await signInAnonymously(firebaseAuth())
      const displayName = name?.trim() || `Gast-${cred.user.uid.slice(0, 4).toUpperCase()}`
      await updateProfile(cred.user, { displayName })
      await ensureProfile(cred.user, displayName)
    },
    logOut: async () => {
      if (!isFirebaseConfigured) return
      await signOut(firebaseAuth())
    },
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth muss innerhalb von <AuthProvider> verwendet werden')
  return ctx
}
