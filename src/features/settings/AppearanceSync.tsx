import { useEffect } from 'react'
import { useSettings, getSettings } from './store'
import { findBoardTheme } from './themes'
import './theme.css'

function apply(appTheme: string, boardTheme: string) {
  const root = document.documentElement
  const board = findBoardTheme(boardTheme)
  root.dataset.theme = appTheme
  root.style.setProperty('--sq-light', board.light)
  root.style.setProperty('--sq-dark', board.dark)
  root.style.colorScheme = appTheme === 'light' ? 'light' : 'dark'
}

// Sofort beim Laden anwenden, damit kein Farbflackern entsteht
if (typeof document !== 'undefined') {
  const s = getSettings()
  apply(s.appTheme, s.boardTheme)
}

/** Überträgt Theme und Brettfarben aus den Einstellungen auf die CSS-Variablen der Seite. */
export function AppearanceSync() {
  const appTheme = useSettings((s) => s.appTheme)
  const boardTheme = useSettings((s) => s.boardTheme)
  useEffect(() => {
    apply(appTheme, boardTheme)
  }, [appTheme, boardTheme])
  return null
}
