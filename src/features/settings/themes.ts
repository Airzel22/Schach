/** Brettfarben, Figurensets und App-Themes. Neues Design = neuer Eintrag hier. */

export interface BoardTheme {
  id: string
  name: string
  light: string
  dark: string
}

export const BOARD_THEMES: BoardTheme[] = [
  { id: 'salbei', name: 'Salbei', light: '#e6e2d3', dark: '#7d9b84' },
  { id: 'holz', name: 'Holz', light: '#f0d9b5', dark: '#b58863' },
  { id: 'wiese', name: 'Wiese', light: '#eeeed2', dark: '#769656' },
  { id: 'eis', name: 'Eis', light: '#dee3e6', dark: '#8ca2ad' },
  { id: 'ozean', name: 'Ozean', light: '#d6e4ef', dark: '#4f7ca3' },
  { id: 'lavendel', name: 'Lavendel', light: '#ebe3f2', dark: '#9479b0' },
  { id: 'koralle', name: 'Koralle', light: '#f4e4d7', dark: '#d0866a' },
  { id: 'marmor', name: 'Marmor', light: '#e2e2e2', dark: '#8f8f8f' },
  { id: 'nacht', name: 'Nacht', light: '#a5afbd', dark: '#4c5869' },
  { id: 'kirsche', name: 'Kirsche', light: '#f1dcc8', dark: '#9c4a3c' },
]

export interface PieceSet {
  id: string
  name: string
  /** Kurzer Lizenzhinweis für die Einstellungsseite (Details in public/pieces/LICENSES.md). */
  credit: string
}

export const PIECE_SETS: PieceSet[] = [
  { id: 'standard', name: 'Standard', credit: 'react-chessboard, MIT' },
  { id: 'chessnut', name: 'Chessnut', credit: 'Alexis Luengas, Apache 2.0' },
  { id: 'spatial', name: 'Räumlich', credit: 'Maurizio Monge, MIT' },
  { id: 'fantasy', name: 'Fantasy', credit: 'Maurizio Monge, MIT' },
  { id: 'celtic', name: 'Keltisch', credit: 'Maurizio Monge, MIT' },
  { id: 'rhosgfx', name: 'Comic', credit: 'RhosGFX, CC0' },
]

export type AppTheme = 'dark' | 'light'

export const APP_THEMES: { id: AppTheme; name: string }[] = [
  { id: 'dark', name: 'Dunkel' },
  { id: 'light', name: 'Hell' },
]

export const findBoardTheme = (id: string) => BOARD_THEMES.find((t) => t.id === id) ?? BOARD_THEMES[0]
