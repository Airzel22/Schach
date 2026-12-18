import type { DrillMode } from './progress'

/** Die vier Übungsspiele mit Titel und Kurzbeschreibung. */
export const DRILLS: Record<DrillMode, { title: string; icon: string; short: string; how: string }> = {
  find: { title: 'Feld finden', icon: '🎯', short: 'Ein Feldname erscheint – klick das Feld auf dem Brett.', how: 'Klick auf das gesuchte Feld.' },
  name: { title: 'Feld benennen', icon: '🔤', short: 'Ein Feld leuchtet auf – wie heißt es?', how: 'Tippe den Namen (z. B. e6) oder nutze die Tasten.' },
  read: { title: 'Zug lesen', icon: '👀', short: 'Ein Zug wird gezeigt – welche Notation ist richtig?', how: 'Wähle die passende Notation (Tasten 1–4).' },
  play: { title: 'Zug ausführen', icon: '♞', short: 'Eine Notation wie Sc6 steht da – spiel den Zug auf dem Brett.', how: 'Zieh die Figur oder klick erst Figur, dann Zielfeld.' },
}
