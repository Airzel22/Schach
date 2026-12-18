import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AppTheme } from './themes'
import type { SoundSetId } from './sounds'

export interface Settings {
  appTheme: AppTheme
  boardTheme: string
  pieceSet: string
  soundSet: SoundSetId
  /** 0–1 */
  volume: number
  /** Koordinaten (a–h, 1–8) am Brettrand anzeigen. */
  showCoordinates: boolean
  /** Figuren gleiten statt springen. */
  animations: boolean
  /** Züge schon während des gegnerischen Zugs vormerken (Bot- und Online-Partien). */
  premoves: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  appTheme: 'dark',
  boardTheme: 'salbei',
  pieceSet: 'standard',
  soundSet: 'holz',
  volume: 0.7,
  showCoordinates: true,
  animations: true,
  premoves: true,
}

interface SettingsState extends Settings {
  set: (patch: Partial<Settings>) => void
  resetAll: () => void
}

/** Einstellungen, lokal im Browser gespeichert (localStorage "zugzwang-settings"). */
export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (patch) => set(patch),
      resetAll: () => set(DEFAULT_SETTINGS),
    }),
    { name: 'zugzwang-settings', version: 1 },
  ),
)

/** Lesen außerhalb von React (z. B. im Sound-Modul). */
export const getSettings = () => useSettings.getState()
