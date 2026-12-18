import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../features/auth'

const NAV = [
  { to: '/', label: 'Start', icon: '🏠', end: true },
  { to: '/play/bot', label: 'Gegen Bot', icon: '🤖' },
  { to: '/play/online', label: 'Online', icon: '🌐' },
  { to: '/learn/openings', label: 'Eröffnungen', icon: '📖' },
  { to: '/learn/notation', label: 'Notation', icon: '🔤' },
  { to: '/train/puzzles', label: 'Taktik', icon: '🧩' },
  { to: '/train/mates', label: 'Mattübungen', icon: '♛' },
  { to: '/analysis', label: 'Analyse', icon: '🔍' },
  { to: '/stats', label: 'Statistik', icon: '📊' },
  { to: '/profile', label: 'Profil', icon: '📈' },
]

export function Layout() {
  const { user, enabled, signIn, logOut } = useAuth()
  return (
    <div className="shell">
      <nav className="sidebar">
        <NavLink to="/" className="brand">
          <span className="brand-mark">♞</span>
          <span className="brand-name">Zugzwang</span>
        </NavLink>
        <div className="nav-items">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className="nav-item">
              <span className="nav-icon">{n.icon}</span>
              <span className="nav-label">{n.label}</span>
            </NavLink>
          ))}
        </div>
        <div className="sidebar-footer">
          <NavLink to="/settings" className="nav-item">
            <span className="nav-icon">⚙️</span>
            <span className="nav-label">Einstellungen</span>
          </NavLink>
          {!enabled ? (
            <span className="muted small nav-label">Login folgt (Firebase)</span>
          ) : user ? (
            <button className="nav-item" onClick={logOut}>
              <span className="nav-icon">👤</span>
              <span className="nav-label">Abmelden</span>
            </button>
          ) : (
            <button className="nav-item" onClick={signIn}>
              <span className="nav-icon">🔑</span>
              <span className="nav-label">Anmelden</span>
            </button>
          )}
        </div>
      </nav>
      <main className="content">
        <Outlet />
      </main>
    </div>
  )
}
