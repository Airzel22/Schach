/** Lichess-Puzzle-Themen mit deutschen Namen und kurzer Erklärung. Schlüssel wie in der Lichess-Datenbank. */
export interface ThemeInfo {
  label: string
  text: string
  group: ThemeGroup
}

export type ThemeGroup = 'motiv' | 'matt' | 'phase' | 'laenge'

export const THEME_GROUPS: { id: ThemeGroup; label: string }[] = [
  { id: 'motiv', label: 'Taktische Motive' },
  { id: 'matt', label: 'Mattbilder' },
  { id: 'phase', label: 'Partiephase' },
  { id: 'laenge', label: 'Länge' },
]

export const THEMES: Record<string, ThemeInfo> = {
  fork: { label: 'Gabel', text: 'Eine Figur greift zwei Ziele gleichzeitig an.', group: 'motiv' },
  pin: { label: 'Fesselung', text: 'Eine Figur kann nicht ziehen, ohne eine wertvollere dahinter freizugeben.', group: 'motiv' },
  skewer: { label: 'Spieß', text: 'Wie eine Fesselung, nur steht die wertvollere Figur vorne und muss weichen.', group: 'motiv' },
  discoveredAttack: { label: 'Abzugsangriff', text: 'Eine Figur zieht weg und gibt den Angriff einer anderen frei.', group: 'motiv' },
  discoveredCheck: { label: 'Abzugsschach', text: 'Ein Abzug, der Schach gibt: die ziehende Figur kann fast alles tun.', group: 'motiv' },
  doubleCheck: { label: 'Doppelschach', text: 'Zwei Figuren geben gleichzeitig Schach, nur der König kann ziehen.', group: 'motiv' },
  hangingPiece: { label: 'Hängende Figur', text: 'Eine ungedeckte Figur einfach schlagen.', group: 'motiv' },
  trappedPiece: { label: 'Gefangene Figur', text: 'Eine Figur hat keine Fluchtfelder mehr und geht verloren.', group: 'motiv' },
  sacrifice: { label: 'Opfer', text: 'Material hergeben, um mehr zu gewinnen oder mattzusetzen.', group: 'motiv' },
  deflection: { label: 'Ablenkung', text: 'Einen Verteidiger von seiner Aufgabe weglocken.', group: 'motiv' },
  attraction: { label: 'Hinlenkung', text: 'Eine gegnerische Figur auf ein schlechtes Feld zwingen.', group: 'motiv' },
  clearance: { label: 'Räumung', text: 'Ein Feld oder eine Linie für eine andere Figur frei machen.', group: 'motiv' },
  interference: { label: 'Verstellung', text: 'Eine Figur zwischen zwei gegnerische Figuren stellen und deren Verbindung trennen.', group: 'motiv' },
  intermezzo: { label: 'Zwischenzug', text: 'Statt sofort zurückzuschlagen erst einen stärkeren Zug einschieben.', group: 'motiv' },
  xRayAttack: { label: 'Röntgenangriff', text: 'Eine Figur wirkt durch eine andere hindurch.', group: 'motiv' },
  capturingDefender: { label: 'Verteidiger schlagen', text: 'Den Deckungsspieler beseitigen.', group: 'motiv' },
  zugzwang: { label: 'Zugzwang', text: 'Der Gegner muss ziehen und verschlechtert dadurch seine Stellung.', group: 'motiv' },
  quietMove: { label: 'Stiller Zug', text: 'Kein Schach, kein Schlagen, aber eine unabwendbare Drohung.', group: 'motiv' },
  defensiveMove: { label: 'Verteidigung', text: 'Den einzigen Zug finden, der Material oder die Partie rettet.', group: 'motiv' },
  exposedKing: { label: 'Ungeschützter König', text: 'Den schwach gedeckten König angreifen.', group: 'motiv' },
  kingsideAttack: { label: 'Königsangriff', text: 'Angriff auf den kurz rochierten König.', group: 'motiv' },
  queensideAttack: { label: 'Damenflügelangriff', text: 'Angriff auf den lang rochierten König.', group: 'motiv' },
  attackingF2F7: { label: 'Angriff auf f2/f7', text: 'Der schwache Punkt neben dem König in der Eröffnung.', group: 'motiv' },
  advancedPawn: { label: 'Weit vorgerückter Bauer', text: 'Ein Bauer kurz vor der Umwandlung entscheidet.', group: 'motiv' },
  promotion: { label: 'Umwandlung', text: 'Einen Bauern in eine Dame verwandeln.', group: 'motiv' },
  underPromotion: { label: 'Unterverwandlung', text: 'Den Bauern nicht in eine Dame, sondern in Springer, Turm oder Läufer verwandeln.', group: 'motiv' },
  enPassant: { label: 'En passant', text: 'Den Sonderzug Schlagen im Vorbeigehen nutzen.', group: 'motiv' },
  castling: { label: 'Rochade', text: 'Die Rochade ist der Schlüsselzug.', group: 'motiv' },

  mate: { label: 'Matt (alle)', text: 'Setze den König matt.', group: 'matt' },
  mateIn1: { label: 'Matt in 1', text: 'Ein Zug, ein Matt.', group: 'matt' },
  mateIn2: { label: 'Matt in 2', text: 'Matt in zwei Zügen, egal was der Gegner tut.', group: 'matt' },
  mateIn3: { label: 'Matt in 3', text: 'Matt in drei Zügen.', group: 'matt' },
  mateIn4: { label: 'Matt in 4', text: 'Matt in vier Zügen.', group: 'matt' },
  backRankMate: { label: 'Grundreihenmatt', text: 'Der König ist von den eigenen Bauern eingesperrt.', group: 'matt' },
  smotheredMate: { label: 'Ersticktes Matt', text: 'Ein Springer setzt den von eigenen Figuren umringten König matt.', group: 'matt' },
  anastasiaMate: { label: 'Anastasias Matt', text: 'Springer und Turm (oder Dame) am Rand.', group: 'matt' },
  arabianMate: { label: 'Arabisches Matt', text: 'Turm und Springer in der Ecke.', group: 'matt' },
  bodenMate: { label: 'Bodens Matt', text: 'Zwei Läufer auf sich kreuzenden Diagonalen.', group: 'matt' },
  hookMate: { label: 'Hakenmatt', text: 'Turm, Springer und Bauer greifen ineinander.', group: 'matt' },
  doubleBishopMate: { label: 'Läuferpaar-Matt', text: 'Zwei Läufer auf benachbarten Diagonalen.', group: 'matt' },
  dovetailMate: { label: 'Schwalbenschwanz', text: 'Die Dame setzt matt, die eigenen Figuren blockieren die Flucht.', group: 'matt' },
  epauletteMate: { label: 'Epaulettenmatt', text: 'Beide Seitenfelder des Königs sind von eigenen Figuren besetzt.', group: 'matt' },
  operaMate: { label: 'Opernmatt', text: 'Turm und Läufer auf der Grundreihe.', group: 'matt' },
  pillsburysMate: { label: 'Pillsburys Matt', text: 'Turm und Läufer gegen den rochierten König.', group: 'matt' },

  opening: { label: 'Eröffnung', text: 'Taktik in den ersten Zügen.', group: 'phase' },
  middlegame: { label: 'Mittelspiel', text: 'Taktik im Mittelspiel.', group: 'phase' },
  endgame: { label: 'Endspiel', text: 'Taktik im Endspiel.', group: 'phase' },
  rookEndgame: { label: 'Turmendspiel', text: 'Nur Türme und Bauern.', group: 'phase' },
  pawnEndgame: { label: 'Bauernendspiel', text: 'Nur Könige und Bauern.', group: 'phase' },
  bishopEndgame: { label: 'Läuferendspiel', text: 'Nur Läufer und Bauern.', group: 'phase' },
  knightEndgame: { label: 'Springerendspiel', text: 'Nur Springer und Bauern.', group: 'phase' },
  queenEndgame: { label: 'Damenendspiel', text: 'Nur Damen und Bauern.', group: 'phase' },
  queenRookEndgame: { label: 'Dame-Turm-Endspiel', text: 'Damen, Türme und Bauern.', group: 'phase' },

  oneMove: { label: 'Ein Zug', text: 'Nur ein einziger Zug.', group: 'laenge' },
  short: { label: 'Kurz', text: 'Zwei Züge.', group: 'laenge' },
  long: { label: 'Lang', text: 'Drei Züge.', group: 'laenge' },
  veryLong: { label: 'Sehr lang', text: 'Vier Züge oder mehr.', group: 'laenge' },
}

/** Themen, die in Statistiken nicht als Stärke/Schwäche taugen (zu allgemein). */
const GENERIC = new Set(['short', 'long', 'veryLong', 'oneMove', 'middlegame', 'opening', 'endgame', 'mate', 'crushing', 'advantage'])
export const isSpecificTheme = (t: string) => t in THEMES && !GENERIC.has(t)

export const themeLabel = (t: string) => THEMES[t]?.label ?? t
