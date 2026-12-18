import { Link } from 'react-router-dom'

const CARDS = [
  { to: '/play/bot', icon: '🤖', title: 'Gegen den Bot', text: 'Acht Stärken von Anfänger bis Großmeister. Mit Zurücknehmen und Hilfsmodus.', primary: true },
  { to: '/play/online', icon: '🌐', title: 'Online spielen', text: 'Freunde per Link herausfordern oder einen Gegner suchen.' },
  { to: '/learn/openings', icon: '📖', title: 'Eröffnungen lernen', text: 'Damengambit & Co. Schritt für Schritt lernen und gegen den Bot üben.' },
  { to: '/learn/notation', icon: '🔤', title: 'Notation lernen', text: 'Wo ist e6, was heißt Sc6? Felder und Züge spielerisch lesen lernen.' },
  { to: '/train/puzzles', icon: '🧩', title: 'Taktik-Puzzles', text: 'Über 8.000 Aufgaben mit eigenem Puzzle-Rating, Tagespuzzle und Themen.' },
  { to: '/train/mates', icon: '♛', title: 'Mattübungen', text: 'Matt in 1, 2, 3 und die Grundmatts gegen Stockfish.' },
  { to: '/analysis', icon: '🔍', title: 'Partieanalyse', text: 'Jeder Zug bewertet, der Coach erklärt deine Fehler. Ab jeder Stellung weiterspielen.' },
  { to: '/stats', icon: '📊', title: 'Statistiken', text: 'Wo du Punkte liegen lässt und warum, mit Trainingstipps.' },
  { to: '/profile', icon: '📈', title: 'Ratings', text: 'Deine Wertungen und Statistiken auf einen Blick.' },
]

export default function HomePage() {
  return (
    <div className="page home">
      <header className="hero">
        <h1>Schach spielen. Schach verstehen.</h1>
        <p className="muted">Spiel gegen Freunde oder den Bot und lerne Eröffnungen mit Erklärungen.</p>
      </header>
      <div className="home-grid">
        {CARDS.map((c) => (
          <Link key={c.to} to={c.to} className={`home-card card ${c.primary ? 'primary' : ''}`}>
            <span className="home-icon">{c.icon}</span>
            <h2>{c.title}</h2>
            <p className="muted">{c.text}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}
