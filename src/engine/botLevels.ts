/** Bot-Stufen. `elo` ist eine grobe Schätzung und dient nur der Anzeige und dem Rating-Modul. */
export interface BotLevel {
  id: number
  name: string
  elo: number
  skill: number
  depth: number
  movetime: number
}

export const BOT_LEVELS: BotLevel[] = [
  { id: 1, name: 'Anfänger', elo: 400, skill: 0, depth: 1, movetime: 50 },
  { id: 2, name: 'Einsteiger', elo: 700, skill: 2, depth: 2, movetime: 100 },
  { id: 3, name: 'Gelegenheitsspieler', elo: 1000, skill: 5, depth: 4, movetime: 150 },
  { id: 4, name: 'Vereinsspieler', elo: 1300, skill: 8, depth: 6, movetime: 250 },
  { id: 5, name: 'Fortgeschritten', elo: 1600, skill: 11, depth: 8, movetime: 400 },
  { id: 6, name: 'Experte', elo: 1900, skill: 14, depth: 10, movetime: 600 },
  { id: 7, name: 'Meister', elo: 2300, skill: 17, depth: 14, movetime: 1000 },
  { id: 8, name: 'Großmeister', elo: 2800, skill: 20, depth: 18, movetime: 1500 },
]
