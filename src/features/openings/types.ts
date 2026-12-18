/**
 * Datenmodell für den Eröffnungstrainer (eigener Thread).
 * Eine Eröffnung besteht aus einer Hauptvariante und Nebenvarianten, jeweils als SAN-Zugfolge.
 */
export interface OpeningLine {
  id: string
  name: string
  /** Züge in SAN ab Grundstellung, z. B. ["d4", "d5", "c4"] */
  moves: string[]
  /** Erklärungen pro Halbzug-Index */
  comments?: Record<number, string>
}

export interface Opening {
  id: string
  name: string
  eco?: string
  /** Mit welcher Farbe man die Eröffnung lernt */
  side: 'w' | 'b'
  description: string
  lines: OpeningLine[]
}
