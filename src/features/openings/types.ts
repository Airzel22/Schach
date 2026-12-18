/**
 * Datenmodell für den Eröffnungstrainer.
 * Eine Eröffnung besteht aus mehreren Varianten (Lines), jeweils als SAN-Zugfolge ab Grundstellung.
 * Für das Üben werden alle Varianten zu einem Zugbaum zusammengeführt (siehe tree.ts).
 */
export interface OpeningLine {
  id: string
  name: string
  /** Kurzbeschreibung, worum es in der Variante geht */
  summary?: string
  /** Züge in SAN ab Grundstellung, z. B. ["d4", "d5", "c4"] */
  moves: string[]
  /** Erklärungen pro Halbzug-Index (0 = erster Zug). Gilt für die Stellung NACH diesem Zug. */
  comments?: Record<number, string>
}

export type OpeningLevel = 'Einsteiger' | 'Fortgeschritten' | 'Experte'

export interface Opening {
  id: string
  name: string
  eco?: string
  /** Mit welcher Farbe man die Eröffnung lernt */
  side: 'w' | 'b'
  level: OpeningLevel
  /** Ein Satz für die Übersichtskarte */
  tagline: string
  description: string
  /** Die wichtigsten Pläne und Ideen als Stichpunkte */
  ideas: string[]
  /** Wie viele Halbzüge der Hauptvariante die Vorschau-Stellung zeigt */
  previewPly: number
  lines: OpeningLine[]
}
