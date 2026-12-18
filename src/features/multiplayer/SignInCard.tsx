import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { useAuth } from '../auth'

/** Login-Hinweis für Online-Funktionen: Google oder schnell als Gast. */
export function SignInCard({ title = 'Online spielen', text }: { title?: string; text?: string }) {
  const { enabled, signIn, signInAsGuest } = useAuth()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!enabled) {
    return (
      <div className="card online-signin">
        <h1>{title}</h1>
        <p className="muted">
          Für Online-Partien braucht die Seite eine Firebase-Verbindung. Trage die Werte in <code>.env</code> ein (siehe
          README, Abschnitt „Firebase einrichten“).
        </p>
      </div>
    )
  }

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card online-signin">
      <h1>{title}</h1>
      <p className="muted">{text ?? 'Melde dich an, um gegen Freunde und andere Spieler zu spielen.'}</p>
      <Button variant="primary" className="btn-lg" disabled={busy} onClick={() => run(signIn)}>
        Mit Google anmelden
      </Button>
      <div className="or-line">
        <span>oder als Gast</span>
      </div>
      <form
        className="guest-row"
        onSubmit={(e) => {
          e.preventDefault()
          run(() => signInAsGuest(name))
        }}
      >
        <input className="input" placeholder="Dein Name" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} />
        <Button type="submit" disabled={busy}>
          Als Gast spielen
        </Button>
      </form>
      <p className="muted small">Gäste können nur ungewertet spielen. Mit Google behältst du Freunde und Rating.</p>
      {error && <p className="form-error">{error}</p>}
    </div>
  )
}
